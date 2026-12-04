import { FORMATO_DOCUMENTO, MAX_BYTES_ARCHIVO_HABILITACION, type TIPOS_ARCHIVO_HABILITACION, type Comprobacion, type EsperaAutorizacion, type EstadoSolicitud, type TipoDocumentoIdentidad } from '@mentelyx/contratos';

/**
 * Reglas de habilitación (ADR-099; actores, secciones 3–6). Funciones puras: no leen la base de datos ni el reloj.
 *
 * Principio: una comprobación automática solo afirma lo que puede comprobar. El formato de un número o la coincidencia
 * de un nombre no acreditan que el documento sea auténtico; sin una fuente oficial conectada, la autenticidad del
 * documento queda `NO_VERIFICABLE` y la solicitud pasa a revisión humana. La autorización para enseñar sí se decide
 * de forma automática cuando todas sus condiciones son verificables (identidad aprobada, correo verificado, mayoría
 * de edad declarada y sin atención a menores).
 */
export const VERSION_REGLAS = 'habilitacion-reglas-2026-12-04';
export const DIAS_CONSERVACION_DOCUMENTOS = 90;

export type TipoArchivo = (typeof TIPOS_ARCHIVO_HABILITACION)[number];

/** Tipo real por la firma del archivo (no por la extensión ni por lo que declara el navegador). */
export function detectarTipoArchivo(bytes: Uint8Array): TipoArchivo | null {
  const empieza = (...firma: number[]) => firma.every((b, i) => bytes[i] === b);
  if (empieza(0x25, 0x50, 0x44, 0x46, 0x2d)) return 'application/pdf';
  if (empieza(0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (empieza(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  return null;
}

export type ArchivoRecibido = { bytes: Uint8Array; tipoDeclarado: string; sha256: string };

/** Rechazo inmediato (no es una comprobación): el archivo no es aceptable. */
export type RechazoArchivo = { codigo: 'TIPO_ARCHIVO_NO_PERMITIDO' | 'ARCHIVO_DEMASIADO_GRANDE'; mensaje: string };
export function validarArchivo(a: Pick<ArchivoRecibido, 'bytes'>): { tipo: TipoArchivo } | RechazoArchivo {
  if (a.bytes.byteLength === 0) return { codigo: 'TIPO_ARCHIVO_NO_PERMITIDO', mensaje: 'El archivo está vacío.' };
  if (a.bytes.byteLength > MAX_BYTES_ARCHIVO_HABILITACION) return { codigo: 'ARCHIVO_DEMASIADO_GRANDE', mensaje: 'Cada archivo puede pesar hasta 10 MB.' };
  const tipo = detectarTipoArchivo(a.bytes);
  if (!tipo) return { codigo: 'TIPO_ARCHIVO_NO_PERMITIDO', mensaje: 'Sube el documento en PDF, JPG o PNG.' };
  return { tipo };
}

/** Normaliza un nombre para compararlo: sin tildes, mayúsculas, solo palabras de 2+ letras. */
export function palabrasDelNombre(nombre: string): string[] {
  return nombre
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter((p) => p.length >= 2);
}

/** El nombre de la cuenta y el escrito del documento comparten al menos dos palabras (o todas, si la cuenta tiene una). */
export function nombresCoinciden(nombreCuenta: string, nombreDocumento: string): boolean {
  const cuenta = new Set(palabrasDelNombre(nombreCuenta));
  const documento = new Set(palabrasDelNombre(nombreDocumento));
  if (cuenta.size === 0 || documento.size === 0) return false;
  const comunes = [...cuenta].filter((p) => documento.has(p)).length;
  return comunes >= Math.min(2, cuenta.size);
}

export type EntradaIdentidad = {
  tipoDocumento: TipoDocumentoIdentidad;
  numeroDocumento: string;
  nombreEnDocumento: string;
  nombreCuenta: string;
  correoVerificado: boolean;
  /** El mismo documento (por su HMAC) ya figura en otra cuenta. */
  documentoEnOtraCuenta: boolean;
  /** Alguno de los archivos (por su SHA-256) ya se subió desde otra cuenta. */
  archivoEnOtraCuenta: boolean;
  /** Solicitudes de identidad rechazadas antes en esta cuenta. */
  rechazosPrevios: number;
};

export type ResultadoComprobaciones = { comprobaciones: Comprobacion[]; prioridad: 'NORMAL' | 'ALTA' };

const c = (codigo: string, resultado: Comprobacion['resultado'], detalle: string): Comprobacion => ({ codigo, resultado, detalle });
const prioridadDe = (cs: Comprobacion[]) => (cs.some((x) => x.resultado === 'ALERTA') ? 'ALTA' : 'NORMAL');

/** Comprobaciones previas de la identidad. Siempre termina en revisión humana (no hay fuente oficial conectada). */
export function comprobarIdentidad(e: EntradaIdentidad): ResultadoComprobaciones {
  const cs = [
    c('ARCHIVO_VALIDO', 'CORRECTO', 'El archivo es un PDF, JPG o PNG legible por su firma y no supera 10 MB.'),
    FORMATO_DOCUMENTO[e.tipoDocumento].test(e.numeroDocumento)
      ? c('FORMATO_NUMERO', 'CORRECTO', 'El número tiene el formato del tipo de documento.')
      : c('FORMATO_NUMERO', 'ALERTA', 'El número no tiene el formato esperado para este tipo de documento.'),
    nombresCoinciden(e.nombreCuenta, e.nombreEnDocumento)
      ? c('NOMBRE_COINCIDE', 'CORRECTO', 'El nombre declarado coincide con el de la cuenta.')
      : c('NOMBRE_COINCIDE', 'ALERTA', 'El nombre declarado no coincide con el de la cuenta.'),
    e.documentoEnOtraCuenta
      ? c('DOCUMENTO_UNICO', 'ALERTA', 'Este documento ya se presentó desde otra cuenta.')
      : c('DOCUMENTO_UNICO', 'CORRECTO', 'El documento no figura en otra cuenta.'),
    e.archivoEnOtraCuenta
      ? c('ARCHIVO_UNICO', 'ALERTA', 'Un archivo idéntico se subió desde otra cuenta.')
      : c('ARCHIVO_UNICO', 'CORRECTO', 'El archivo no se subió desde otra cuenta.'),
    e.rechazosPrevios >= 2
      ? c('INTENTOS_PREVIOS', 'ALERTA', `La cuenta tiene ${e.rechazosPrevios} solicitudes de identidad rechazadas.`)
      : c('INTENTOS_PREVIOS', 'CORRECTO', 'Sin rechazos repetidos.'),
    e.correoVerificado ? c('CORREO_VERIFICADO', 'CORRECTO', 'El correo de la cuenta está verificado.') : c('CORREO_VERIFICADO', 'PENDIENTE', 'El correo de la cuenta aún no está verificado.'),
    c('AUTENTICIDAD_DOCUMENTO', 'NO_VERIFICABLE', 'No hay una fuente oficial conectada para confirmar el documento: lo revisa una persona.'),
  ];
  return { comprobaciones: cs, prioridad: prioridadDe(cs) };
}

/** Comprobaciones previas de una credencial académica. La credencial siempre la confirma una persona. */
export function comprobarCredencial(e: { archivoEnOtraCuenta: boolean; identidad: EstadoSolicitud }): ResultadoComprobaciones {
  const cs = [
    c('ARCHIVO_VALIDO', 'CORRECTO', 'El archivo es un PDF, JPG o PNG legible por su firma y no supera 10 MB.'),
    e.archivoEnOtraCuenta ? c('ARCHIVO_UNICO', 'ALERTA', 'Un archivo idéntico se subió desde otra cuenta.') : c('ARCHIVO_UNICO', 'CORRECTO', 'El archivo no se subió desde otra cuenta.'),
    e.identidad === 'APROBADA' ? c('IDENTIDAD', 'CORRECTO', 'La identidad del solicitante está verificada.') : c('IDENTIDAD', 'PENDIENTE', 'La identidad del solicitante aún no está verificada.'),
    c('AUTENTICIDAD_CREDENCIAL', 'NO_VERIFICABLE', 'No hay un registro oficial de grados conectado: lo revisa una persona.'),
  ];
  return { comprobaciones: cs, prioridad: prioridadDe(cs) };
}

export type EntradaAutorizacion = { identidad: EstadoSolicitud; correoVerificado: boolean; adulto: boolean; atenderaMenores: boolean; terminosAceptados: boolean };

/**
 * Evalúa la autorización para enseñar. Resultado:
 * - `APROBADA`: el sistema la aprueba (todas las condiciones verificables se cumplen y no atenderá a menores);
 * - `PENDIENTE` + `esperando` CORREO o IDENTIDAD: falta un requisito de la propia cuenta (no entra a la cola);
 * - `PENDIENTE` + `esperando` REVISION: atenderá a menores y, mientras no exista un mecanismo confiable para verificar
 *   esos controles, decide una persona.
 * - `RECHAZADA`: incumple un requisito que no se puede subsanar desde la cuenta (mayoría de edad, condiciones).
 */
export function evaluarAutorizacion(e: EntradaAutorizacion): { estado: 'APROBADA' | 'PENDIENTE' | 'RECHAZADA'; esperando: EsperaAutorizacion | null; comprobaciones: Comprobacion[]; motivo: string | null } {
  const cs = [
    e.adulto ? c('MAYORIA_EDAD', 'CORRECTO', 'La cuenta declaró ser mayor de edad.') : c('MAYORIA_EDAD', 'ALERTA', 'La cuenta no es de una persona mayor de edad.'),
    e.terminosAceptados ? c('CONDICIONES', 'CORRECTO', 'Aceptó las condiciones vigentes.') : c('CONDICIONES', 'ALERTA', 'No aceptó las condiciones vigentes.'),
    e.correoVerificado ? c('CORREO_VERIFICADO', 'CORRECTO', 'El correo está verificado.') : c('CORREO_VERIFICADO', 'PENDIENTE', 'Falta verificar el correo.'),
    e.identidad === 'APROBADA' ? c('IDENTIDAD', 'CORRECTO', 'La identidad está verificada.') : c('IDENTIDAD', 'PENDIENTE', 'Falta la verificación de identidad aprobada.'),
    e.atenderaMenores
      ? c('MENORES', 'NO_VERIFICABLE', 'Atenderá a menores de edad: una persona revisa los controles adicionales.')
      : c('MENORES', 'CORRECTO', 'No atenderá a menores de edad.'),
  ];
  if (!e.adulto) return { estado: 'RECHAZADA', esperando: null, comprobaciones: cs, motivo: 'Solo una persona mayor de edad puede enseñar en Mentelyx.' };
  if (!e.terminosAceptados) return { estado: 'RECHAZADA', esperando: null, comprobaciones: cs, motivo: 'Debes aceptar las condiciones vigentes.' };
  if (!e.correoVerificado) return { estado: 'PENDIENTE', esperando: 'CORREO', comprobaciones: cs, motivo: null };
  if (e.identidad !== 'APROBADA') return { estado: 'PENDIENTE', esperando: 'IDENTIDAD', comprobaciones: cs, motivo: null };
  if (e.atenderaMenores) return { estado: 'PENDIENTE', esperando: 'REVISION', comprobaciones: cs, motivo: null };
  return { estado: 'APROBADA', esperando: null, comprobaciones: cs, motivo: 'Aprobada automáticamente: identidad verificada, correo verificado, mayoría de edad y sin atención a menores.' };
}

/** Transiciones permitidas por una decisión del administrador. */
export type Decision = 'APROBAR' | 'RECHAZAR' | 'SOLICITAR_SUBSANACION';
export const ESTADO_POR_DECISION: Readonly<Record<Decision, 'APROBADA' | 'RECHAZADA' | 'SUBSANACION'>> = { APROBAR: 'APROBADA', RECHAZAR: 'RECHAZADA', SOLICITAR_SUBSANACION: 'SUBSANACION' };
export const decidible = (estado: string) => estado === 'PENDIENTE';
export const revocable = (estado: string) => estado === 'APROBADA';
/** Una decisión final abre el plazo de eliminación de los documentos (API 4.5: 90 días después de la decisión final). */
export const esFinal = (estado: string) => estado === 'APROBADA' || estado === 'RECHAZADA' || estado === 'REVOCADA';
export const eliminarDocumentosDesde = (decididaEn: Date) => new Date(decididaEn.getTime() + DIAS_CONSERVACION_DOCUMENTOS * 86_400_000);
