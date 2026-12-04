import { CorreoVerificacionSolicitado } from '@mentelyx/contratos';
import { ErrorAplicacion } from '../../../shared/errores';
import type { CorreoPort } from '../dominio/correo.port';
import { FORMATO_TOKEN, hashToken, type EstadoVerificacion, type ResultadoEnlace, type VerificacionCorreoRepositorio } from '../dominio/verificacion-correo';

/** Enlace del correo: siempre el origen público (`AUTH_URL`) y la ruta de M1, nunca la ruta interna de la biblioteca. */
export const enlaceVerificacion = (baseURL: string, token: string) => `${new URL(baseURL).origin}/api/v1/auth/correo/verificar?token=${encodeURIComponent(token)}`;

const seguro = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function mensajeVerificacion(nombre: string, enlace: string) {
  const texto = `Hola, ${nombre}:

Confirma que este correo es tuyo para usar Mentelyx:
${enlace}

El enlace sirve una sola vez y vence en 24 horas. Si pides otro, este deja de funcionar. Si no creaste una cuenta en Mentelyx, ignora este mensaje.`;
  const html = `<p>Hola, ${seguro(nombre)}:</p><p>Confirma que este correo es tuyo para usar Mentelyx.</p><p><a href="${seguro(enlace)}">Verificar mi correo</a></p><p>El enlace sirve una sola vez y vence en 24 horas. Si pides otro, este deja de funcionar. Si no creaste una cuenta en Mentelyx, ignora este mensaje.</p>`;
  return { asunto: 'Verifica tu correo en Mentelyx', texto, html };
}

export type DepsVerificacion = { avisos: VerificacionCorreoRepositorio; correo: CorreoPort; baseURL: string; ahora: () => Date };

/**
 * POST /auth/correo/verificacion: registra el aviso (outbox) y responde enseguida; el correo lo entrega la cola.
 * Con el correo ya verificado no hace nada. Demasiado pronto o demasiadas veces: 429 con `Retry-After`.
 */
export const crearSolicitarVerificacion = (d: DepsVerificacion) => async (usuarioId: string) => {
  const r = await d.avisos.solicitar(usuarioId, d.ahora());
  if (r.estado === 'ESPERAR') {
    throw new ErrorAplicacion('LIMITE_TASA', 'Ya te enviamos un enlace hace poco. Espera antes de pedir otro.', { reintentarEnSeg: r.reintentarEnSegundos });
  }
  return r;
};

/** Consumidor de la cola (M1): entrega el correo del aviso; ignora otros tipos de evento. */
export const crearEntregarVerificacion =
  (d: DepsVerificacion) =>
  async (evento: { id: string; tipo: string; payload: unknown }): Promise<'PROCESADO' | 'DUPLICADO' | 'IGNORADO'> => {
    if (evento.tipo !== 'CorreoVerificacionSolicitado') return 'IGNORADO';
    const { avisoId } = CorreoVerificacionSolicitado.parse(evento.payload);
    return d.avisos.entregar({ id: evento.id, avisoId }, d.ahora(), async (a) => {
      await d.correo.enviar({
        para: a.para,
        ...mensajeVerificacion(a.nombre, enlaceVerificacion(d.baseURL, a.token)),
        // Por aviso y token: el reintento del mismo envío no duplica el correo; un token nuevo es otro envío.
        claveIdempotencia: `verificacion-correo/${a.avisoId}/${a.tokenHash.slice(0, 16)}`,
      });
    });
  };

/** GET /auth/correo/verificar: un token con otro formato ni siquiera se busca. */
export const crearConfirmarVerificacion =
  (d: DepsVerificacion) =>
  async (token: string): Promise<ResultadoEnlace> =>
    FORMATO_TOKEN.test(token) ? d.avisos.confirmar(await hashToken(token), d.ahora()) : 'enlace-invalido';

export const crearEstadoVerificacion =
  (d: DepsVerificacion) =>
  (usuarioId: string): Promise<EstadoVerificacion> =>
    d.avisos.estado(usuarioId, d.ahora());
