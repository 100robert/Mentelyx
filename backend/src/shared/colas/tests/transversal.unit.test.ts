import { describe, expect, it, vi } from 'vitest';
import { ErrorAplicacion } from '../../errores';
import { consumirLote, crearPublicadorCola, esperaReintento, type EventoFuenteRegistrada } from '../transversal';

const evento = (): EventoFuenteRegistrada => ({ id: crypto.randomUUID(), tipo: 'FuenteRegistrada', payload: {
  contentId: crypto.randomUUID(), version: 1, propietarioId: crypto.randomUUID(), espacioId: crypto.randomUUID(), titulo: 'Fotosíntesis', formato: 'TXT',
} });
const mensaje = (body: unknown = evento(), attempts = 1) => ({ body, attempts, ack: vi.fn(), retry: vi.fn() });
const dlq = () => ({ send: vi.fn(async () => undefined) });

describe('Queues · productor, ACK por mensaje, reintentos y DLQ', () => {
  it('envía JSON con el id durable y propaga un fallo de publicación al Outbox', async () => {
    const cola = dlq();
    const publicar = crearPublicadorCola(cola);
    const e = evento();
    await publicar(e);
    expect(cola.send).toHaveBeenCalledWith(e, { contentType: 'json' });
    cola.send.mockRejectedValueOnce(new Error('fallo'));
    await expect(publicar(e)).rejects.toThrow('fallo');
  });

  it('no publica cuerpos fuera de contrato', async () => {
    const cola = dlq();
    await expect(crearPublicadorCola(cola)({ ...evento(), tipo: 'AvisoSolicitado' })).rejects.toThrow();
    expect(cola.send).not.toHaveBeenCalled();
  });

  it('conserva la serialización histórica del payload para no invalidar hashes del Inbox', async () => {
    const e = evento();
    e.payload = { titulo: e.payload.titulo, formato: e.payload.formato, espacioId: e.payload.espacioId, propietarioId: e.payload.propietarioId, version: e.payload.version, contentId: e.payload.contentId };
    const publicado = vi.fn(async (body: unknown) => {
      const m = mensaje(JSON.parse(JSON.stringify(body)));
      await consumirLote([m], async (recibido) => { expect(JSON.stringify(recibido.payload)).toBe(JSON.stringify(e.payload)); return 'DUPLICADO'; }, dlq());
    });
    await crearPublicadorCola({ send: publicado })(e);
    expect(publicado).toHaveBeenCalledOnce();
  });

  it('espera el efecto antes de ACK y confirma también DUPLICADO', async () => {
    const a = mensaje();
    await consumirLote([a], async () => { expect(a.ack).not.toHaveBeenCalled(); return 'PROCESADO'; }, dlq());
    const b = mensaje();
    await consumirLote([b], async () => 'DUPLICADO', dlq());
    expect(a.ack).toHaveBeenCalledOnce();
    expect(b.ack).toHaveBeenCalledOnce();
    expect(a.retry).not.toHaveBeenCalled();
  });

  it('un fallo no reentrega los otros mensajes exitosos del lote', async () => {
    const a = mensaje(); const b = mensaje(); const c = mensaje();
    const consumir = vi.fn().mockResolvedValueOnce('PROCESADO').mockRejectedValueOnce(new Error('fallo privado')).mockResolvedValueOnce('PROCESADO');
    await consumirLote([a, b, c], consumir, dlq(), () => 0);
    expect(a.ack).toHaveBeenCalledOnce(); expect(c.ack).toHaveBeenCalledOnce();
    expect(b.ack).not.toHaveBeenCalled(); expect(b.retry).toHaveBeenCalledWith({ delaySeconds: 5 });
  });

  it.each([[1, 5], [2, 30], [3, 120], [4, 120]])('intento %i solicita %i s; nunca republica ni confirma al agotar reintentos', async (attempt, delay) => {
    const m = mensaje(evento(), attempt); const fallidos = dlq();
    await consumirLote([m], async () => { throw new Error('transitorio'); }, fallidos, () => 0);
    expect(m.retry).toHaveBeenCalledWith({ delaySeconds: delay });
    expect(m.ack).not.toHaveBeenCalled(); expect(fallidos.send).not.toHaveBeenCalled();
  });

  it('aplica jitter y respeta Retry-After con el límite de la plataforma', () => {
    expect(esperaReintento(2, null, () => 0.99)).toBe(35);
    expect(esperaReintento(1, new ErrorAplicacion('PROVEEDOR_NO_DISPONIBLE', '', { retryAfter: 80 }), () => 0)).toBe(80);
    expect(esperaReintento(1, new ErrorAplicacion('PROVEEDOR_NO_DISPONIBLE', '', { retryAfter: 999999 }), () => 0)).toBe(43200);
  });

  it('aparca contratos inválidos en DLQ sin copiar contenido privado ni ejecutarlos', async () => {
    const e = evento(); const m = mensaje({ ...e, secreto: 'no-copiar' }); const fallidos = dlq(); const consumir = vi.fn();
    await consumirLote([m], consumir, fallidos);
    expect(consumir).not.toHaveBeenCalled();
    expect(fallidos.send).toHaveBeenCalledWith({ version: 1, codigo: 'CONTRATO_INVALIDO', eventId: e.id }, { contentType: 'json' });
    expect(m.ack).toHaveBeenCalledOnce();
  });

  it('el mismo id con otro payload es definitivo y conserva la referencia para revisión', async () => {
    const e = evento(); const m = mensaje(e); const fallidos = dlq();
    await consumirLote([m], async () => { throw new ErrorAplicacion('CLAVE_IDEMPOTENCIA_REUTILIZADA', 'privado'); }, fallidos);
    expect(fallidos.send).toHaveBeenCalledWith({ version: 1, codigo: 'CLAVE_IDEMPOTENCIA_REUTILIZADA', eventId: e.id, evento: e }, { contentType: 'json' });
    expect(m.retry).not.toHaveBeenCalled(); expect(m.ack).toHaveBeenCalledOnce();
  });

  it('si falla la escritura en DLQ conserva el original sin ACK', async () => {
    const m = mensaje({ secreto: 'no-copiar' }); const fallidos = dlq(); fallidos.send.mockRejectedValueOnce(new Error('caída'));
    await consumirLote([m], vi.fn(), fallidos, () => 0);
    expect(m.ack).not.toHaveBeenCalled(); expect(m.retry).toHaveBeenCalledWith({ delaySeconds: 5 });
  });

  it('un permiso denegado es definitivo y no vuelve a ejecutar el caso de uso', async () => {
    const m = mensaje(); const fallidos = dlq();
    await consumirLote([m], async () => { throw new ErrorAplicacion('NO_AUTORIZADO', 'Acceso denegado'); }, fallidos);
    expect(fallidos.send).toHaveBeenCalledOnce(); expect(m.ack).toHaveBeenCalledOnce(); expect(m.retry).not.toHaveBeenCalled();
  });

  it('IGNORADO no equivale a un procesamiento exitoso', async () => {
    const m = mensaje();
    await consumirLote([m], async () => 'IGNORADO', dlq(), () => 0);
    expect(m.ack).not.toHaveBeenCalled(); expect(m.retry).toHaveBeenCalled();
  });
});
