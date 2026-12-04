// API pública de M1. Sin repositorios ni adaptadores concretos.
export { crearModuloUsuariosAdmin } from './usuarios-admin.module';
export type { ConfigAuth } from './infraestructura/better-auth.adapter';
export { crearCorreo } from './infraestructura/correo.adapters';
export type { CorreoPort, MensajeCorreo } from './dominio/correo.port';
