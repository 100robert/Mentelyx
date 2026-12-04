/**
 * Correo transaccional (ADR-096: Resend). M1 solo lo usa para verificar el correo; la recuperación de contraseña llega
 * con la misma pieza. Ningún adaptador marca un correo como verificado: solo envía el enlace.
 */
export type MensajeCorreo = {
  para: string;
  asunto: string;
  texto: string;
  html: string;
  /** Evita un segundo correo si el proveedor recibe dos veces el mismo envío (reintento tras un corte de red). */
  claveIdempotencia?: string;
};
export interface CorreoPort {
  /**
   * Lanza `EnvioRechazado` si el proveedor rechaza el mensaje de forma definitiva (reintentar no sirve), y
   * ErrorAplicacion SERVICIO_NO_DISPONIBLE si no está configurado o falla de forma transitoria (se reintenta).
   */
  enviar(m: MensajeCorreo): Promise<void>;
}

/** Rechazo definitivo del proveedor (dirección inválida, dominio o llave no autorizados): no se reintenta. */
export class EnvioRechazado extends Error {
  constructor(readonly codigo: string) {
    super(`Envío rechazado por el proveedor: ${codigo}`);
    this.name = 'EnvioRechazado';
  }
}
