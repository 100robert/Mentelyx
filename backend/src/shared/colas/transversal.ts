import { CorreoVerificacionSolicitado, FuenteRegistrada, z } from '@mentelyx/contratos';
import type { Entregador, EventoPublicado } from '../bd/relay';
import { ErrorAplicacion } from '../errores';
import { registrar } from '../registro';

/**
 * Eventos de la cola transversal: M2 → M6 (`FuenteRegistrada`, contrato ya publicado) y M1 → M1
 * (`CorreoVerificacionSolicitado`, ADR-096). El id SQL del outbox no cambia entre publicaciones.
 */
export const EventoCola = z.discriminatedUnion('tipo', [
  z.strictObject({ id: z.uuid(), tipo: z.literal('FuenteRegistrada'), payload: FuenteRegistrada }),
  z.strictObject({ id: z.uuid(), tipo: z.literal('CorreoVerificacionSolicitado'), payload: CorreoVerificacionSolicitado }),
]);
/** Módulo que atiende cada tipo (para los registros; el enrutamiento lo hace `worker.ts`). */
const MODULO_DE: Record<EventoCola['tipo'], string> = { FuenteRegistrada: 'M6', CorreoVerificacionSolicitado: 'M1' };
export type EventoCola = z.infer<typeof EventoCola>;
export type EventoFuenteRegistrada = Extract<EventoCola, { tipo: 'FuenteRegistrada' }>;
export type ProductorCola = { send(body: unknown, options: { contentType: 'json' }): Promise<unknown> };
export type MensajeCola = { body: unknown; attempts: number; ack(): void; retry(options: { delaySeconds: number }): void };
export type ConsumidorEvento = (evento: EventoPublicado) => Promise<'PROCESADO' | 'DUPLICADO' | 'IGNORADO'>;

export function crearPublicadorCola(cola: ProductorCola): Entregador {
  return async (evento) => {
    // No marcar PUBLISHED hasta que Queues confirme send(); el relay conserva la fila SQL.
    EventoCola.parse(evento);
    // Conservar también el orden JSON del payload histórico: su hash en el Inbox existente es sensible al orden.
    await cola.send(evento, { contentType: 'json' });
  };
}

/** Tres reintentos: 5/30/120 s + hasta 20 % de jitter; attempts empieza en 1. */
export function esperaReintento(attempts: number, error: unknown, azar = Math.random): number {
  const base = [5, 30, 120][Math.min(2, Math.max(0, attempts - 1))]!;
  const retryAfter = error instanceof ErrorAplicacion ? Number(error.details?.retryAfter) : 0;
  return Math.min(43_200, Math.max(base + Math.floor(base * 0.2 * azar()), Number.isFinite(retryAfter) ? Math.ceil(retryAfter) : 0));
}

/** Errores definitivos: se aparcan sin volver a ejecutar el caso de uso. */
function codigoDefinitivo(error: unknown): string | undefined {
  if (error instanceof z.ZodError) return 'CONTRATO_INVALIDO';
  if (error instanceof ErrorAplicacion && ['CLAVE_IDEMPOTENCIA_REUTILIZADA', 'NO_AUTORIZADO', 'RECURSO_NO_ENCONTRADO'].includes(error.code)) return error.code;
  return undefined;
}

export async function consumirLote(
  mensajes: readonly MensajeCola[],
  consumir: ConsumidorEvento,
  dlq: ProductorCola,
  azar = Math.random,
): Promise<void> {
  // Secuencial por lote: cada invocación tiene su pool y no llena sus conexiones con locks de inbox.
  for (const mensaje of mensajes) {
    const validado = EventoCola.safeParse(mensaje.body);
    try {
      if (!validado.success) throw validado.error;
      const resultado = await consumir(mensaje.body as EventoCola);
      if (resultado === 'IGNORADO') throw new Error('CONSUMIDOR_SIN_RUTA');
      mensaje.ack(); // Solo después del COMMIT del inbox + índice, incluido el caso DUPLICADO.
      registrar('info', 'colas.procesado', { modulo: MODULO_DE[validado.data.tipo], operacion: validado.data.id, resultado });
    } catch (error) {
      const codigo = codigoDefinitivo(error);
      if (codigo) {
        try {
          // No copiar cuerpos arbitrarios ni mensajes de excepción: podrían contener texto privado o secretos.
          const referencia = z.object({ id: z.uuid() }).safeParse(mensaje.body);
          await dlq.send({ version: 1, codigo, eventId: referencia.success ? referencia.data.id : null, ...(validado.success ? { evento: mensaje.body } : {}) }, { contentType: 'json' });
          mensaje.ack();
          registrar('error', 'colas.dlq', { modulo: validado.success ? MODULO_DE[validado.data.tipo] : undefined, codigo, resultado: 'DEFINITIVO' });
          continue;
        } catch {
          // DLQ inaccesible: no ACK; Queues conserva el original y aplica su límite de reintentos.
          registrar('error', 'colas.dlq_no_disponible', { codigo: 'DLQ_ENVIO_FALLIDO' });
        }
      }
      mensaje.retry({ delaySeconds: esperaReintento(mensaje.attempts, error, azar) });
      registrar(mensaje.attempts >= 4 ? 'error' : 'warn', 'colas.reintento', {
        modulo: validado.success ? MODULO_DE[validado.data.tipo] : undefined, operacion: validado.success ? validado.data.id : undefined,
        codigo: codigo ?? 'PROCESAMIENTO_FALLIDO', resultado: mensaje.attempts >= 4 ? 'DLQ' : 'REINTENTO',
      });
      // max_retries=3 mueve el original a la DLQ al fallar la cuarta entrega. Nunca republicar desde aquí.
    }
  }
}
