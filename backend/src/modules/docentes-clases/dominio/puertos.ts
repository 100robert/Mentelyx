import type { CondicionEdad, Comprobacion, DatosPerfilDocente, EstadoSolicitud, ModalidadDocente, NivelEducativo, TipoCuenta, TipoSolicitud } from '@mentelyx/contratos';

/** Sesión que M4 necesita (la resuelve M1; M4 no importa M1). */
export type SesionM4 = { usuarioId: string; tipoCuenta: TipoCuenta; mfa: boolean; correoVerificado: boolean };
export type CuentaM4 = { usuarioId: string; nombre: string; correo: string; correoVerificado: boolean; tipoCuenta: TipoCuenta; nivelEducativo: NivelEducativo | null; condicionEdad: CondicionEdad | null };
export type CuentasM4 = { sesion: (cabeceras: Headers) => Promise<SesionM4 | null>; datos: (usuarioId: string) => Promise<CuentaM4 | null> };

export type Solicitud = {
  id: string;
  usuarioId: string;
  tipo: TipoSolicitud;
  estado: Exclude<EstadoSolicitud, 'NO_SOLICITADA'>;
  requiereRevision: boolean;
  prioridad: 'NORMAL' | 'ALTA';
  comprobaciones: Comprobacion[];
  detalles: Record<string, unknown>;
  refIdentidad: string | null;
  controlesMenores: 'NO_APLICA' | 'PENDIENTE' | 'APROBADO';
  versionCondiciones: string | null;
  decididaPor: 'SISTEMA' | 'ADMINISTRADOR' | null;
  revisorId: string | null;
  motivo: string | null;
  decididaEn: Date | null;
  vigenteHasta: Date | null;
  version: number;
  creadaEn: Date;
  actualizadaEn: Date;
};

export type DocumentoHabilitacion = {
  id: string;
  solicitudId: string;
  usuarioId: string;
  clave: string;
  tipoDocumento: 'IDENTIDAD' | 'CREDENCIAL';
  tipoContenido: string;
  bytes: number;
  sha256: string;
  estado: 'ACTIVO' | 'ELIMINADO';
  eliminarDesde: Date | null;
  creadoEn: Date;
};

export type NuevoDocumento = Omit<DocumentoHabilitacion, 'id' | 'solicitudId' | 'estado' | 'eliminarDesde' | 'creadoEn'>;
export type NuevaSolicitud = Pick<Solicitud, 'usuarioId' | 'tipo' | 'estado' | 'requiereRevision' | 'prioridad' | 'comprobaciones' | 'detalles' | 'refIdentidad' | 'controlesMenores' | 'versionCondiciones' | 'decididaPor' | 'motivo' | 'decididaEn'>;
export type CambiosSolicitud = Partial<Pick<Solicitud, 'estado' | 'requiereRevision' | 'prioridad' | 'comprobaciones' | 'detalles' | 'refIdentidad' | 'controlesMenores' | 'versionCondiciones' | 'decididaPor' | 'revisorId' | 'motivo' | 'decididaEn'>>;
/** Registro INSERT-only de cada transición (bitácora de decisiones de M4). */
export type NuevaDecision = { decididaPor: 'SISTEMA' | 'ADMINISTRADOR'; revisorId: string | null; estadoAnterior: string | null; estadoNuevo: string; motivo: string; comprobaciones: Comprobacion[] };

export type PerfilDocenteGuardado = { modalidad: ModalidadDocente; perfil: DatosPerfilDocente | null; actualizadoEn: Date };

export interface HabilitacionRepositorio {
  perfil(usuarioId: string): Promise<PerfilDocenteGuardado | null>;
  /** Idempotente: si el perfil ya existe no cambia la modalidad. */
  crearPerfil(usuarioId: string, modalidad: ModalidadDocente, ahora: Date): Promise<void>;
  guardarPerfil(usuarioId: string, datos: DatosPerfilDocente, ahora: Date): Promise<PerfilDocenteGuardado>;

  solicitudesDe(usuarioId: string): Promise<Solicitud[]>;
  solicitud(id: string): Promise<Solicitud | null>;
  /** El HMAC de un documento de identidad figura en solicitudes de otra cuenta. */
  identidadEnOtraCuenta(refIdentidad: string, usuarioId: string): Promise<boolean>;
  /** Algún SHA-256 figura en documentos de otra cuenta. */
  archivoEnOtraCuenta(sha256: string[], usuarioId: string): Promise<boolean>;
  /** Inserta solicitud, documentos y decisión en una transacción. Lanza `SolicitudAbierta` si ya hay una abierta del tipo. */
  crear(s: NuevaSolicitud, documentos: NuevoDocumento[], decision: NuevaDecision | null, ahora: Date): Promise<Solicitud>;
  /** Control optimista por `version`. `null` si otra operación la cambió antes. */
  actualizar(id: string, version: number, cambios: CambiosSolicitud, documentos: NuevoDocumento[], decision: NuevaDecision | null, ahora: Date, eliminarDocumentosDesde?: Date): Promise<Solicitud | null>;
  documentos(solicitudIds: string[]): Promise<DocumentoHabilitacion[]>;
  documento(id: string): Promise<DocumentoHabilitacion | null>;
  /** Cola de revisión de un tipo. `PENDIENTE` solo incluye las que requieren a una persona. Más antiguas primero. */
  cola(tipo: TipoSolicitud, estado: Exclude<EstadoSolicitud, 'NO_SOLICITADA'>, limite: number): Promise<Solicitud[]>;
  /** Documentos con plazo de conservación vencido (para eliminarlos de R2). */
  documentosVencidos(ahora: Date, limite: number): Promise<DocumentoHabilitacion[]>;
  marcarDocumentoEliminado(id: string): Promise<void>;
}

export class SolicitudAbierta extends Error {
  constructor() {
    super('Ya hay una solicitud en curso.');
    this.name = 'SolicitudAbierta';
  }
}

/** Almacenamiento privado de documentos D3 (R2). Nunca devuelve URL públicas. */
export interface DocumentosPort {
  guardar(clave: string, bytes: Uint8Array, tipoContenido: string): Promise<void>;
  leer(clave: string): Promise<{ cuerpo: ReadableStream<Uint8Array> | Uint8Array; tipoContenido: string } | null>;
  eliminar(clave: string): Promise<void>;
}
