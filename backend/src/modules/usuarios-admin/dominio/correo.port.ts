/**
 * Correo transaccional (ADR-096: Resend). M1 solo lo usa para verificar el correo; la recuperación de contraseña llega
 * con la misma pieza. Ningún adaptador marca un correo como verificado: solo envía el enlace.
 */
export type MensajeCorreo = { para: string; asunto: string; texto: string; html: string };
export interface CorreoPort {
  /** Lanza ErrorAplicacion SERVICIO_NO_DISPONIBLE si el proveedor no está configurado o rechaza el envío. */
  enviar(m: MensajeCorreo): Promise<void>;
}
