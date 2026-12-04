/// <reference types="@cloudflare/vitest-plugin/types" />
import { env } from 'cloudflare:workers';
import { createExecutionContext, createScheduledController, waitOnExecutionContext } from 'cloudflare:test';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventoPublicado } from '../src/shared/bd/relay';
import type { EventoCola, MensajeCola, ConsumidorEvento, ProductorCola } from '../src/shared/colas/transversal';
import type * as Transversal from '../src/shared/colas/transversal';
import worker from '../src/worker';

// Queues y la DLQ son REALES en Miniflare; las dependencias de negocio/BD se prueban en colas.integration.
const estado = vi.hoisted(() => ({
  evento: null as EventoCola | null,
  consumir: vi.fn(async (_evento: EventoPublicado): Promise<'PROCESADO' | 'DUPLICADO'> => 'PROCESADO'),
  intentos: [] as number[],
}));
vi.mock('../src/shared/bd/conexion', () => ({ crearConexionBd: () => ({ db: {}, pool: {}, cerrar: async () => undefined }) }));
vi.mock('../src/app', () => ({
  EntornoApp: { parse: () => ({ MONGODB_URL: 'mongodb://localhost', MONGODB_DB: 'colas_pruebas' }) },
  crearApp: (_entorno: unknown, _conexion: unknown, infra: { entregarEventos: (e: EventoPublicado) => Promise<void> }) => ({
    app: {},
    m1: { publicarEventos: async () => ({ publicados: 0, fallidos: 0 }), consumirEvento: estado.consumir },
    m4: { purgarDocumentos: async () => 0 },
    m2: { publicarEventos: async () => { await infra.entregarEventos(estado.evento!); return { publicados: 1, fallidos: 0 }; } },
    m6: { consumirEvento: estado.consumir },
  }),
}));
vi.mock('../src/shared/colas/transversal', async (importOriginal) => {
  const original = await importOriginal<typeof Transversal>();
  return { ...original, consumirLote: (mensajes: readonly MensajeCola[], consumir: ConsumidorEvento, dlq: ProductorCola) => {
    // Acelera solo las esperas: la unidad comprueba 5/30/120 s; Miniflare aplica el límite nativo max_retries=3.
    estado.intentos.push(...mensajes.map((m) => m.attempts));
    return original.consumirLote(mensajes.map((m) => ({ body: m.body, attempts: m.attempts, ack: () => m.ack(), retry: () => m.retry({ delaySeconds: 0 }) })), consumir, dlq);
  } };
});

const bindings = env as Env;
const observador = (env as unknown as { DLQ_OBSERVADOR: Fetcher }).DLQ_OBSERVADOR;
const fallidos = async (): Promise<unknown[]> => (await observador.fetch('http://dlq/')).json();
const evento = (): EventoCola => ({ id: crypto.randomUUID(), tipo: 'FuenteRegistrada', payload: {
  contentId: crypto.randomUUID(), version: 1, propietarioId: crypto.randomUUID(), espacioId: crypto.randomUUID(), titulo: 'Fuente sintética', formato: 'TXT',
} });
beforeEach(() => { estado.consumir.mockReset().mockResolvedValue('PROCESADO'); estado.intentos.length = 0; });

describe('Queues · cron, entrega y DLQ nativos en workerd/Miniflare', () => {
  it('scheduled publica por el binding y dispara queue() con el id SQL', async () => {
    estado.evento = evento();
    const ctx = createExecutionContext();
    await worker.scheduled(createScheduledController({ cron: '*/5 * * * *' }), bindings, ctx);
    await waitOnExecutionContext(ctx);
    await expect.poll(() => estado.consumir.mock.calls.length, { timeout: 15000 }).toBe(1);
    expect(estado.consumir).toHaveBeenCalledWith(estado.evento);
    expect(estado.intentos).toEqual([1]);
  });

  it('una entrega más tres reintentos acaban en la DLQ nativa sin republicar', async () => {
    const antes = (await fallidos()).length;
    const e = evento();
    estado.consumir.mockRejectedValue(new Error('fallo transitorio sintético'));
    await bindings.COLA_TRANSVERSAL.send(e, { contentType: 'json' });
    await expect.poll(async () => (await fallidos()).length, { timeout: 30000 }).toBe(antes + 1);
    expect((await fallidos())[antes]).toEqual(e);
    expect(estado.consumir).toHaveBeenCalledTimes(4);
    expect(estado.intentos).toEqual([1, 2, 3, 4]);
  });

  it('un contrato inválido va directamente al binding DLQ sin ejecutar M6', async () => {
    const antes = (await fallidos()).length;
    const id = crypto.randomUUID();
    await bindings.COLA_TRANSVERSAL.send({ id, tipo: 'AvisoSolicitado' }, { contentType: 'json' });
    await expect.poll(async () => (await fallidos()).length, { timeout: 15000 }).toBe(antes + 1);
    expect((await fallidos())[antes]).toEqual({ version: 1, codigo: 'CONTRATO_INVALIDO', eventId: id });
    expect(estado.consumir).not.toHaveBeenCalled();
    expect(estado.intentos).toEqual([1]);
  });
});
