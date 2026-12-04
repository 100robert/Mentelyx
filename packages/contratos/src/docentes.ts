import { z } from './zod';
import { NivelEducativo } from './perfil-academico';

/**
 * Cuenta docente y habilitación (ADR-099; actores, secciones 3–6; API, secciones 2.4 y 4.5). Cuatro conceptos
 * separados que nunca se infieren uno de otro: comprobación de identidad, credenciales académicas, autorización para
 * enseñar y suscripción docente (M5). Pagar no verifica ni habilita.
 */

/** Tipos de cuenta del registro público. `SUPERADMIN` solo existe por aprovisionamiento interno. */
export const TipoCuentaPublica = z.enum(['ESTUDIANTE', 'DOCENTE']);
export type TipoCuentaPublica = z.infer<typeof TipoCuentaPublica>;
export const TipoCuenta = z.enum(['ESTUDIANTE', 'DOCENTE', 'SUPERADMIN']);
export type TipoCuenta = z.infer<typeof TipoCuenta>;

export const ModalidadDocente = z.enum(['LIBRE', 'NIVEL_ACADEMICO']);
export type ModalidadDocente = z.infer<typeof ModalidadDocente>;
export const NOMBRE_MODALIDAD: Readonly<Record<ModalidadDocente, string>> = { LIBRE: 'Docente independiente', NIVEL_ACADEMICO: 'Docente por nivel académico' };

const texto = (max: number) => z.string().trim().min(2).max(max);
const lista = (max: number) => z.array(texto(80)).min(1).max(max);

/** Perfil declarado. La modalidad LIBRE no admite títulos ni grados (actores, 3.2); NIVEL_ACADEMICO sí, como declaración. */
export const PerfilDocenteLibre = z.strictObject({ modalidad: z.literal('LIBRE'), temas: lista(10), experiencia: z.string().trim().max(1000) });
export const PerfilDocenteNivel = z.strictObject({
  modalidad: z.literal('NIVEL_ACADEMICO'),
  niveles: z.array(NivelEducativo).min(1).max(4),
  asignaturas: lista(10),
  formacionDeclarada: z.string().trim().max(1000),
});
export const DatosPerfilDocente = z.discriminatedUnion('modalidad', [PerfilDocenteLibre, PerfilDocenteNivel]);
export type DatosPerfilDocente = z.infer<typeof DatosPerfilDocente>;
export const PerfilDocente = z.object({ modalidad: ModalidadDocente, perfil: DatosPerfilDocente.nullable(), actualizadoEn: z.string() });
export type PerfilDocente = z.infer<typeof PerfilDocente>;

export const EstadoSolicitud = z.enum(['NO_SOLICITADA', 'PENDIENTE', 'SUBSANACION', 'APROBADA', 'RECHAZADA', 'VENCIDA', 'REVOCADA']);
export type EstadoSolicitud = z.infer<typeof EstadoSolicitud>;
export const TipoSolicitud = z.enum(['VERIFICACION_DOCUMENTAL', 'CREDENCIAL_ACADEMICA', 'HABILITACION_TUTORIA']);
export type TipoSolicitud = z.infer<typeof TipoSolicitud>;

/** Resultado de una comprobación automática. `NO_VERIFICABLE`: no hay fuente confiable para decidir sin una persona. */
export const ResultadoComprobacion = z.enum(['CORRECTO', 'ALERTA', 'NO_VERIFICABLE', 'PENDIENTE']);
export const Comprobacion = z.object({ codigo: z.string(), resultado: ResultadoComprobacion, detalle: z.string() });
export type Comprobacion = z.infer<typeof Comprobacion>;

export const TipoDocumentoIdentidad = z.enum(['DNI', 'CARNE_EXTRANJERIA', 'PASAPORTE']);
export type TipoDocumentoIdentidad = z.infer<typeof TipoDocumentoIdentidad>;
export const NOMBRE_DOCUMENTO: Readonly<Record<TipoDocumentoIdentidad, string>> = { DNI: 'DNI', CARNE_EXTRANJERIA: 'Carné de extranjería', PASAPORTE: 'Pasaporte' };
/** Formato por tipo (no acredita autenticidad: solo descarta números imposibles). */
export const FORMATO_DOCUMENTO: Readonly<Record<TipoDocumentoIdentidad, RegExp>> = { DNI: /^\d{8}$/, CARNE_EXTRANJERIA: /^[A-Z0-9]{9,12}$/, PASAPORTE: /^[A-Z0-9]{6,12}$/ };

/** Archivos de habilitación: datos D3, solo en R2 privado; nunca se envían a proveedores de IA (API 4.5). */
export const TIPOS_ARCHIVO_HABILITACION = ['application/pdf', 'image/jpeg', 'image/png'] as const;
export const MAX_BYTES_ARCHIVO_HABILITACION = 10_000_000;

/** Campos de texto del formulario multipart de verificación de identidad (el archivo va en `archivo`). */
export const SolicitudVerificacionIdentidad = z.strictObject({
  tipoDocumento: TipoDocumentoIdentidad,
  numeroDocumento: z.string().trim().toUpperCase().min(6).max(12),
  nombreEnDocumento: texto(160),
  declaracionVeracidad: z.literal('true'),
});
export type SolicitudVerificacionIdentidad = z.infer<typeof SolicitudVerificacionIdentidad>;

export const GradoAcademico = z.enum(['BACHILLER', 'LICENCIATURA', 'MAESTRIA', 'DOCTORADO', 'OTRO']);
export const NOMBRE_GRADO: Readonly<Record<z.infer<typeof GradoAcademico>, string>> = { BACHILLER: 'Bachiller', LICENCIATURA: 'Licenciatura o título profesional', MAESTRIA: 'Maestría', DOCTORADO: 'Doctorado', OTRO: 'Otro' };
export const SolicitudCredencialAcademica = z.strictObject({
  grado: GradoAcademico,
  denominacion: texto(160),
  institucion: texto(160),
  pais: texto(60),
  anio: z.coerce.number().int().min(1950).max(2100),
  /** Solo para responder a una subsanación: la solicitud que se corrige. */
  solicitudId: z.uuid().optional(),
});
export type SolicitudCredencialAcademica = z.infer<typeof SolicitudCredencialAcademica>;

/** Versión de las condiciones de la autorización para enseñar (actores, secciones 4–6; IM 15). */
export const CONDICIONES_TUTORIA_VERSION = 'habilitacion-2026-12-04';
export const SolicitudAutorizacionEnsenar = z.strictObject({
  temas: z.array(z.strictObject({ area: texto(80), tema: texto(120), nivel: NivelEducativo })).min(1).max(10),
  experienciaDeclarada: z.string().trim().min(20).max(1000),
  atenderaMenores: z.boolean(),
  aceptaCondiciones: z.strictObject({ version: z.literal(CONDICIONES_TUTORIA_VERSION) }),
});
export type SolicitudAutorizacionEnsenar = z.infer<typeof SolicitudAutorizacionEnsenar>;

/** Qué impide hoy la autorización para enseñar (si está pendiente). */
export const EsperaAutorizacion = z.enum(['CORREO', 'IDENTIDAD', 'REVISION']);
export type EsperaAutorizacion = z.infer<typeof EsperaAutorizacion>;
export const ControlesMenores = z.enum(['NO_APLICA', 'PENDIENTE', 'APROBADO']);

/**
 * API 4.5, `EstadosHabilitacion`: tres estados independientes. Puede solicitarla una cuenta Docente o un Estudiante
 * universitario mayor de edad (API 2.4); `elegible` lo indica sin revelar otros datos de la cuenta.
 */
export const EstadosHabilitacion = z.object({
  elegible: z.boolean(),
  tipoCuenta: TipoCuenta,
  modalidad: ModalidadDocente.nullable(),
  correoVerificado: z.boolean(),
  verificacionDocumental: z.object({ estado: EstadoSolicitud, actualizadoEn: z.string().nullable(), motivo: z.string().nullable() }),
  credencialesAcademicas: z.array(
    z.object({ id: z.uuid(), grado: GradoAcademico, denominacion: z.string(), institucion: z.string(), estado: EstadoSolicitud, motivo: z.string().nullable(), actualizadoEn: z.string() }),
  ),
  habilitacionTutoria: z.object({
    estado: EstadoSolicitud,
    temas: z.array(z.string()),
    vigenteHasta: z.string().nullable(),
    controlesMenores: ControlesMenores,
    esperando: EsperaAutorizacion.nullable(),
    motivo: z.string().nullable(),
    actualizadoEn: z.string().nullable(),
  }),
});
export type EstadosHabilitacion = z.infer<typeof EstadosHabilitacion>;

// --- Administración (superadministrador con MFA; ADR-099, nota 5; API 2.4) ---
export const ColaRevision = z.enum(['verificaciones-documentales', 'credenciales-academicas', 'solicitudes-tutoria']);
export type ColaRevision = z.infer<typeof ColaRevision>;
export const COLA_A_TIPO: Readonly<Record<ColaRevision, TipoSolicitud>> = {
  'verificaciones-documentales': 'VERIFICACION_DOCUMENTAL',
  'credenciales-academicas': 'CREDENCIAL_ACADEMICA',
  'solicitudes-tutoria': 'HABILITACION_TUTORIA',
};
export const NOMBRE_COLA: Readonly<Record<ColaRevision, string>> = {
  'verificaciones-documentales': 'Identidad',
  'credenciales-academicas': 'Credenciales académicas',
  'solicitudes-tutoria': 'Autorización para enseñar',
};

export const SolicitudEnRevision = z.object({
  id: z.uuid(),
  tipo: TipoSolicitud,
  estado: EstadoSolicitud,
  requiereRevision: z.boolean(),
  prioridad: z.enum(['NORMAL', 'ALTA']),
  solicitante: z.object({ id: z.uuid(), nombre: z.string(), correo: z.string(), correoVerificado: z.boolean(), tipoCuenta: TipoCuenta.nullable(), modalidad: ModalidadDocente.nullable() }),
  comprobaciones: z.array(Comprobacion),
  detalles: z.record(z.string(), z.unknown()),
  documentos: z.array(z.object({ id: z.uuid(), tipoContenido: z.string(), bytes: z.number().int(), disponible: z.boolean() })),
  creadaEn: z.string(),
  actualizadaEn: z.string(),
  decididaEn: z.string().nullable(),
  decididaPor: z.enum(['SISTEMA', 'ADMINISTRADOR']).nullable(),
  motivo: z.string().nullable(),
});
export type SolicitudEnRevision = z.infer<typeof SolicitudEnRevision>;

export const DecisionRevision = z.strictObject({ decision: z.enum(['APROBAR', 'RECHAZAR', 'SOLICITAR_SUBSANACION']), motivo: z.string().trim().min(5).max(500) });
export type DecisionRevision = z.infer<typeof DecisionRevision>;
export const Revocacion = z.strictObject({ motivo: z.string().trim().min(5).max(500) });
export type Revocacion = z.infer<typeof Revocacion>;
