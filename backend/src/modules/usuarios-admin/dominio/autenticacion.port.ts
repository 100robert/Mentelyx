import type { CondicionEdad, DatosPerfilAcademico, NivelEducativo, PerfilAcademico, TipoCuenta } from '@mentelyx/contratos';

/** Puerto de autenticación de M1: aísla la biblioteca concreta (diseño interno, sección 3.1: `session.port.ts`). */
/** `mfa`: la cuenta tiene el segundo factor activo (toda sesión suya se abrió con TOTP; ver BetterAuthAdapter). */
export type SesionVigente = { usuarioId: string; expiraEn: string; nombre: string; correo: string; correoVerificado: boolean; tipoCuenta: TipoCuenta; mfa: boolean };

/** Datos de la cuenta que ve su titular (API 12.3 y 12.10). ADR-099: Estudiante o Docente (y Superadministrador interno). */
export type Cuenta = { usuarioId: string; nombre: string; correo: string; correoVerificado: boolean; tipoCuenta: TipoCuenta; mfa: boolean; creadaEn: string };
export type SesionActiva = { id: string; creadaEn: string; expiraEn: string; actual: boolean; dispositivo: string | null };

export class CredencialesInvalidas extends Error {
  constructor() {
    super('Credenciales inválidas.');
    this.name = 'CredencialesInvalidas';
  }
}

export class RegistroRechazado extends Error {
  constructor() {
    super('No se pudo completar el registro.');
    this.name = 'RegistroRechazado';
  }
}

export interface AutenticacionPort {
  /** Devuelve las cabeceras Set-Cookie de la sesión creada; nunca devuelve la contraseña ni el token en el cuerpo. */
  registrar(datos: { nombre: string; correo: string; contrasena: string }, entrada: Headers): Promise<{ usuarioId: string; cabeceras: Headers }>;
  /** Con el segundo factor activo devuelve `segundoFactor` y una cookie temporal; la sesión llega con `verificarSegundoFactor`. */
  iniciarSesion(datos: { correo: string; contrasena: string }, entrada: Headers): Promise<{ usuarioId: string; cabeceras: Headers } | { segundoFactor: true; cabeceras: Headers }>;
  verificarSegundoFactor(codigo: string, entrada: Headers): Promise<{ usuarioId: string; cabeceras: Headers }>;
  /** Exige la contraseña; devuelve la URI otpauth y los códigos de respaldo. No activa nada hasta confirmar un código. */
  iniciarActivacionSegundoFactor(entrada: Headers, contrasena: string): Promise<{ uriTotp: string; codigosRespaldo: string[] }>;
  confirmarSegundoFactor(entrada: Headers, codigo: string): Promise<{ cabeceras: Headers }>;
  cerrarSesion(entrada: Headers): Promise<{ cabeceras: Headers }>;
  /** Consulta autoritativa en SQL en cada petición (seguridad, sección 3: sin cookieCache ni secondaryStorage). */
  obtenerSesion(entrada: Headers): Promise<SesionVigente | null>;
  cuenta(entrada: Headers): Promise<Cuenta | null>;
  cambiarNombre(entrada: Headers, nombre: string): Promise<void>;
  /** Exige la contraseña actual y revoca las demás sesiones (API 12.10). Lanza CredencialesInvalidas si no coincide. */
  cambiarContrasena(entrada: Headers, actual: string, nueva: string): Promise<{ cabeceras: Headers }>;
  sesiones(entrada: Headers): Promise<SesionActiva[]>;
  /** Revoca una sesión propia por su id (nunca expone ni recibe tokens). `false` si no es de la cuenta. */
  revocarSesion(entrada: Headers, sesionId: string): Promise<boolean>;
  /** Envía el enlace de verificación al correo de la sesión (Better Auth + CorreoPort). */
  enviarVerificacionCorreo(entrada: Headers): Promise<void>;
  /** Consume el token del enlace. `false` si es inválido o venció. */
  verificarCorreo(token: string): Promise<boolean>;
}

/** Tipo de cuenta y datos que necesitan otros módulos (M4, M5) sin acceder a las tablas de M1. */
export type DatosCuenta = { usuarioId: string; nombre: string; correo: string; correoVerificado: boolean; tipoCuenta: TipoCuenta; nivelEducativo: NivelEducativo | null; condicionEdad: CondicionEdad | null };
export interface CuentasRepositorio {
  datos(usuarioId: string): Promise<DatosCuenta | null>;
  /** Marca la cuenta como DOCENTE y guarda la mayoría de edad declarada (sin nivel de estudiante), en una transacción. */
  convertirEnDocente(usuarioId: string, ahora: Date): Promise<void>;
}

/** Perfil académico (RF-100, ADR-095): nivel educativo y condición de edad declarada. `null` si la cuenta no lo tiene. */
export interface PerfilAcademicoRepositorio {
  obtener(usuarioId: string): Promise<PerfilAcademico | null>;
  /** Crea o reemplaza el perfil; si la condición de edad cambia, incrementa `authz_version` en la misma transacción. */
  guardar(usuarioId: string, datos: DatosPerfilAcademico, ahora: Date): Promise<PerfilAcademico>;
}

/** Preferencias de aprendizaje (API 12.10): valores por omisión, nunca un nivel fijo. */
export type Preferencias = { profundidad: 'inicial' | 'intermedio' | 'avanzado' | null; herramientasVisuales: string[]; idioma: 'es'; actualizadasEn: string | null };
export interface PreferenciasRepositorio {
  obtener(usuarioId: string): Promise<Preferencias>;
  guardar(usuarioId: string, p: Omit<Preferencias, 'actualizadasEn'>, ahora: Date): Promise<Preferencias>;
}
