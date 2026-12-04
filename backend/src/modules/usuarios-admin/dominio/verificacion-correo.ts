/**
 * Verificación del correo (RF-02; seguridad, sección 3.3; ADR-096). Reglas puras, sin E/S.
 * - El token es aleatorio (256 bits), está ligado a la cuenta y al correo que se verifica, y se usa una sola vez.
 * - Vence a las 24 h de enviarse (vencimiento de diseño de la sección 3.3).
 * - Pedir otro enlace invalida los anteriores; un enlace de un correo que ya no es el de la cuenta no sirve.
 * - Reenvíos: uno por minuto y como máximo cinco en 24 h por cuenta (además del límite por IP de M1).
 */
export const VIGENCIA_ENLACE_MS = 24 * 60 * 60 * 1000;
export const ESPERA_ENTRE_ENVIOS_MS = 60 * 1000;
export const MAX_ENVIOS_POR_DIA = 5;
const DIA_MS = 24 * 60 * 60 * 1000;

export const ESTADOS_AVISO = ['PENDIENTE', 'ENVIADO', 'USADO', 'INVALIDADO', 'FALLIDO'] as const;
export type EstadoAviso = (typeof ESTADOS_AVISO)[number];

/**
 * ¿Se puede pedir otro enlace? `solicitudes` son las fechas de las solicitudes previas de la cuenta. Devuelve los
 * segundos que faltan cuando no se puede (para `Retry-After`).
 */
export function reenvioPermitido(solicitudes: readonly Date[], ahora: Date): { permitido: true } | { permitido: false; reintentarEnSegundos: number } {
  const t = ahora.getTime();
  const recientes = solicitudes.map((d) => d.getTime()).filter((x) => x > t - DIA_MS && x <= t).sort((a, b) => a - b);
  const ultima = recientes.at(-1);
  if (ultima !== undefined && t - ultima < ESPERA_ENTRE_ENVIOS_MS) {
    return { permitido: false, reintentarEnSegundos: Math.ceil((ESPERA_ENTRE_ENVIOS_MS - (t - ultima)) / 1000) };
  }
  if (recientes.length >= MAX_ENVIOS_POR_DIA) {
    // Se libera un cupo cuando la más antigua de las cinco sale de la ventana de 24 h.
    const liberacion = recientes[recientes.length - MAX_ENVIOS_POR_DIA]! + DIA_MS;
    return { permitido: false, reintentarEnSegundos: Math.max(1, Math.ceil((liberacion - t) / 1000)) };
  }
  return { permitido: true };
}

export type ResultadoEnlace = 'verificado' | 'enlace-invalido' | 'enlace-vencido';

/** Resultado de abrir un enlace, según el aviso que corresponde a su hash (o `null` si no existe). */
export function evaluarEnlace(
  aviso: { estado: EstadoAviso; venceEn: Date | null; correo: string } | null,
  cuenta: { correo: string; verificado: boolean } | null,
  ahora: Date,
): ResultadoEnlace {
  if (!aviso || !cuenta || aviso.estado !== 'ENVIADO' || !aviso.venceEn) return 'enlace-invalido';
  if (aviso.correo.toLowerCase() !== cuenta.correo.toLowerCase()) return 'enlace-invalido';
  if (aviso.venceEn.getTime() <= ahora.getTime()) return 'enlace-vencido';
  return 'verificado';
}

/** Token del enlace: 32 bytes aleatorios en base64url (sin relleno). */
export function generarToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const FORMATO_TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** Solo se guarda el SHA-256 del token: una copia de la base no permite verificar cuentas. */
export async function hashToken(token: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Aviso listo para entregarse: lo que el consumidor necesita para escribir el correo. */
export type AvisoPorEntregar = { avisoId: string; para: string; nombre: string; token: string; tokenHash: string };

export type ResultadoSolicitud =
  | { estado: 'SOLICITADO'; avisoId: string }
  | { estado: 'YA_VERIFICADO' }
  | { estado: 'ESPERAR'; reintentarEnSegundos: number };

export type EstadoVerificacion = {
  verificado: boolean;
  ultimoAviso: { estado: EstadoAviso; creadoEn: string; enviadoEn: string | null; venceEn: string | null } | null;
  reenvio: { permitido: true } | { permitido: false; reintentarEnSegundos: number };
};

/** Persistencia de los avisos (M1). Cada método es una transacción. */
export interface VerificacionCorreoRepositorio {
  /** Registra el aviso y su evento de outbox en la misma transacción; invalida los avisos abiertos anteriores. */
  solicitar(usuarioId: string, ahora: Date): Promise<ResultadoSolicitud>;
  /**
   * Entrega idempotente (inbox de M1): crea el token, guarda su hash y llama a `enviar` antes de confirmar. Si `enviar`
   * lanza un error transitorio, nada se confirma y la cola reintenta; un `EnvioRechazado` deja el aviso FALLIDO.
   */
  entregar(evento: { id: string; avisoId: string }, ahora: Date, enviar: (a: AvisoPorEntregar) => Promise<void>): Promise<'PROCESADO' | 'DUPLICADO'>;
  /** Consume el token una sola vez y marca la cuenta como verificada. */
  confirmar(tokenHash: string, ahora: Date): Promise<ResultadoEnlace>;
  estado(usuarioId: string, ahora: Date): Promise<EstadoVerificacion>;
}
