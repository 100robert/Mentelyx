import { z } from './zod';

// Subconjunto del catálogo de errores (API, sección 7) que usa I-0. Se amplía por incremento, sin renombrar códigos.
export const ESTADO_HTTP = {
  ENTRADA_INVALIDA: 400,
  CLAVE_IDEMPOTENCIA_REQUERIDA: 400,
  /** Registro con un tipo de cuenta que no es público (API 4.2). */
  TIPO_CUENTA_NO_PERMITIDO: 400,
  NO_AUTENTICADO: 401,
  NO_AUTORIZADO: 403,
  /** Función bloqueada por la condición de edad (R-PRIV-3, MEN-01): por ejemplo, el Tutor por una ruta sin ZDR. */
  FUNCION_NO_DISPONIBLE_PARA_CUENTA: 403,
  /** Administración: la sesión debe haber pasado el segundo factor (ADR-099, nota 5). */
  MFA_REQUERIDA: 403,
  RECURSO_NO_ENCONTRADO: 404,
  OPERACION_EN_CURSO: 409,
  /** V1 (26/11/2026): nombre repetido entre carpetas hermanas (API 12.1). */
  NOMBRE_DUPLICADO: 409,
  /** V1: el intento ya se entregó o su plazo del servidor terminó (API 12.9). */
  INTENTO_CERRADO: 409,
  /** Credenciales académicas solo en la modalidad NIVEL_ACADEMICO (RF-59; API 2.4). */
  MODALIDAD_NO_ADMITE_CREDENCIALES: 409,
  /** Ya hay una solicitud abierta del mismo tipo, o el estado actual no admite la acción. */
  SOLICITUD_EN_CURSO: 409,
  /** `If-Match` no coincide con la versión guardada (API, sección 7; 12.5). */
  CONFLICTO_VERSION: 412,
  CLAVE_IDEMPOTENCIA_REUTILIZADA: 422,
  /** Una cuenta docente exige mayoría de edad (API 4.2). */
  ARCHIVO_DEMASIADO_GRANDE: 413,
  TIPO_ARCHIVO_NO_PERMITIDO: 415,
  EDAD_INSUFICIENTE_DOCENTE: 422,
  CUOTA_AGOTADA: 429,
  PRESUPUESTO_OPERACION_EXCEDIDO: 429,
  LIMITE_TASA: 429,
  ERROR_INTERNO: 500,
  SERVICIO_NO_DISPONIBLE: 503,
  PROVEEDOR_NO_DISPONIBLE: 503,
} as const;

export const CodigoError = z.enum(Object.keys(ESTADO_HTTP) as [keyof typeof ESTADO_HTTP, ...(keyof typeof ESTADO_HTTP)[]]);
export type CodigoError = z.infer<typeof CodigoError>;

/** Errores que el cliente puede reintentar con seguridad (API, sección 7, columna «Recuperable»). */
export const RECUPERABLE: Readonly<Record<CodigoError, boolean>> = {
  ENTRADA_INVALIDA: false,
  CLAVE_IDEMPOTENCIA_REQUERIDA: false,
  TIPO_CUENTA_NO_PERMITIDO: false,
  NO_AUTENTICADO: false,
  NO_AUTORIZADO: false,
  FUNCION_NO_DISPONIBLE_PARA_CUENTA: false,
  MFA_REQUERIDA: false,
  RECURSO_NO_ENCONTRADO: false,
  OPERACION_EN_CURSO: true,
  NOMBRE_DUPLICADO: false,
  INTENTO_CERRADO: false,
  MODALIDAD_NO_ADMITE_CREDENCIALES: false,
  SOLICITUD_EN_CURSO: false,
  CONFLICTO_VERSION: false,
  CLAVE_IDEMPOTENCIA_REUTILIZADA: false,
  ARCHIVO_DEMASIADO_GRANDE: false,
  TIPO_ARCHIVO_NO_PERMITIDO: false,
  EDAD_INSUFICIENTE_DOCENTE: false,
  CUOTA_AGOTADA: false,
  PRESUPUESTO_OPERACION_EXCEDIDO: false,
  LIMITE_TASA: true,
  ERROR_INTERNO: true,
  SERVICIO_NO_DISPONIBLE: true,
  PROVEEDOR_NO_DISPONIBLE: true,
};
