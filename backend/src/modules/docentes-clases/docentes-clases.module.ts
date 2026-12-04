import { OpenAPIHono } from '@hono/zod-openapi';
import type { ModalidadDocente } from '@mentelyx/contratos';
import type { BdDrizzle } from '../../shared/bd/conexion';
import { ganchoValidacion, type VariablesBase } from '../../shared/http';
import { ServicioHabilitacion } from './aplicacion/habilitacion.use-cases';
import type { CuentasM4, DocumentosPort } from './dominio/puertos';
import { PostgresHabilitacion } from './infraestructura/postgres-habilitacion.repository';
import { crearRutasHabilitacion } from './presentacion/habilitacion.controller';

export type DepsM4 = {
  db: BdDrizzle;
  /** Sesión y datos de cuenta desde la API pública de M1 (la composición los conecta; M4 no importa M1). */
  cuentas: CuentasM4;
  documentos: DocumentosPort;
  /** Secreto para el HMAC del número de documento (derivado del secreto de autenticación). */
  secreto: string;
  ahora?: () => Date;
};

/** Raíz de composición de M4 — Docentes y Clases: cuenta docente y habilitación (ADR-099). Las clases en vivo llegan después. */
export function crearModuloDocentesClases(deps: DepsM4) {
  const servicio = new ServicioHabilitacion(new PostgresHabilitacion(deps.db), deps.cuentas, deps.documentos, deps.secreto, deps.ahora);
  const rutas = new OpenAPIHono<{ Variables: VariablesBase }>({ defaultHook: ganchoValidacion });
  rutas.route('/', crearRutasHabilitacion(servicio, deps.cuentas));
  return {
    nombre: 'M4 — Docentes y Clases',
    rutas,
    /** API pública para M1: crea el perfil docente al registrarse una cuenta Docente. */
    crearPerfilDocente: (usuarioId: string, modalidad: ModalidadDocente) => servicio.crearPerfilDocente(usuarioId, modalidad),
    /** Cron del Worker: elimina de R2 los documentos cuyo plazo de conservación venció (API 4.5: 90 días). */
    purgarDocumentos: () => servicio.purgarDocumentos(),
  };
}
export type ModuloDocentesClases = ReturnType<typeof crearModuloDocentesClases>;
