import { ErrorAplicacion } from '../../../shared/errores';
import { registrar } from '../../../shared/registro';
import { EnvioRechazado, type CorreoPort, type MensajeCorreo } from '../dominio/correo.port';

export const RESEND_API_URL = 'https://api.resend.com/emails';

/**
 * Resend por su API REST con `fetch` (ADR-096). La llave es un secreto de Workers (`RESEND_API_KEY`); el remitente debe
 * pertenecer a un dominio verificado en Resend. No registra destinatarios ni contenido.
 */
export class ResendCorreo implements CorreoPort {
  constructor(
    private readonly cfg: { apiKey: string; remitente: string },
    private readonly http: typeof fetch = (u, i) => fetch(u, i),
  ) {}

  async enviar(m: MensajeCorreo) {
    let estado: number;
    try {
      const r = await this.http(RESEND_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.cfg.apiKey}`,
          'Content-Type': 'application/json',
          ...(m.claveIdempotencia ? { 'Idempotency-Key': m.claveIdempotencia } : {}),
        },
        body: JSON.stringify({ from: this.cfg.remitente, to: [m.para], subject: m.asunto, text: m.texto, html: m.html }),
        signal: AbortSignal.timeout(10_000),
      });
      estado = r.status;
      await r.body?.cancel();
    } catch (e) {
      registrar('warn', 'correo.resend.sin_respuesta', { tipo: e instanceof Error ? e.name : typeof e });
      throw new ErrorAplicacion('SERVICIO_NO_DISPONIBLE', 'No pudimos enviar el correo. Inténtalo de nuevo en unos minutos.');
    }
    registrar(estado >= 200 && estado < 300 ? 'info' : 'warn', 'correo.resend.envio', { estado });
    if (estado >= 200 && estado < 300) return;
    // 408, 409 (envío idempotente aún en curso), 429 (límite o cupo diario) y 5xx: transitorios, se reintentan.
    if (estado >= 400 && estado < 500 && ![408, 409, 429].includes(estado)) throw new EnvioRechazado(`RESEND_${estado}`);
    throw new ErrorAplicacion('SERVICIO_NO_DISPONIBLE', 'No pudimos enviar el correo. Inténtalo de nuevo en unos minutos.');
  }
}

/**
 * Solo `desarrollo` y `ci`: escribe el mensaje en la consola local para que quien desarrolla abra el enlace. No se
 * puede elegir en staging ni en producción (ver `configCorreo`).
 */
export class CorreoConsolaDesarrollo implements CorreoPort {
  readonly enviados: MensajeCorreo[] = [];
  async enviar(m: MensajeCorreo) {
    this.enviados.push(m);
    console.info(`[correo de desarrollo] ${m.asunto}\n${m.texto}`);
  }
}

/**
 * Sin proveedor configurado: el envío se rechaza de forma definitiva (reintentar no lo arregla). El aviso queda FALLIDO,
 * la persona lo ve y la cuenta sigue sin verificar.
 */
export class CorreoNoConfigurado implements CorreoPort {
  async enviar(): Promise<void> {
    throw new EnvioRechazado('CORREO_NO_CONFIGURADO');
  }
}

/**
 * Elige el adaptador (ADR-096). Con `RESEND_API_KEY` y remitente: Resend. Sin ellos: consola solo en desarrollo y CI;
 * en staging y producción, `CorreoNoConfigurado` (el aviso queda FALLIDO y el correo sigue sin verificar).
 */
export function crearCorreo(c: { entorno: 'desarrollo' | 'ci' | 'staging' | 'produccion'; apiKey?: string | undefined; remitente?: string | undefined }): CorreoPort {
  if (c.apiKey && c.remitente) return new ResendCorreo({ apiKey: c.apiKey, remitente: c.remitente });
  if (c.entorno === 'desarrollo' || c.entorno === 'ci') return new CorreoConsolaDesarrollo();
  registrar('warn', 'correo.sin_proveedor', { resultado: 'verificacion_no_disponible' });
  return new CorreoNoConfigurado();
}
