import { and, asc, eq, inArray, isNotNull, lte, ne, sql } from 'drizzle-orm';
import { DatosPerfilDocente, type Comprobacion, type EstadoSolicitud, type ModalidadDocente, type TipoSolicitud } from '@mentelyx/contratos';
import type { BdDrizzle } from '../../../shared/bd/conexion';
import { SolicitudAbierta, type CambiosSolicitud, type DocumentoHabilitacion, type HabilitacionRepositorio, type NuevaDecision, type NuevaSolicitud, type NuevoDocumento, type PerfilDocenteGuardado, type Solicitud } from '../dominio/puertos';
import { VERSION_REGLAS } from '../dominio/habilitacion';
import { accreditationDecisions, accreditationDocuments, teacherProfiles, teachingAccreditations as ta } from './schema';

type FilaSolicitud = typeof ta.$inferSelect;
type FilaDocumento = typeof accreditationDocuments.$inferSelect;

/** SQLSTATE del error (Drizzle lo envuelve en `cause`). */
function codigoPg(e: unknown): string | undefined {
  for (let x = e as { code?: string; cause?: unknown } | undefined, n = 0; x && n < 4; x = x.cause as typeof x, n++) if (typeof x.code === 'string') return x.code;
  return undefined;
}

const aSolicitud = (f: FilaSolicitud): Solicitud => ({
  id: f.id,
  usuarioId: f.userId,
  tipo: f.requestType as TipoSolicitud,
  estado: f.reviewStatus as Solicitud['estado'],
  requiereRevision: f.requiresHuman,
  prioridad: f.reviewPriority as Solicitud['prioridad'],
  comprobaciones: f.checks as Comprobacion[],
  detalles: f.details as Record<string, unknown>,
  refIdentidad: f.identityRefHash,
  controlesMenores: f.minorControlsStatus as Solicitud['controlesMenores'],
  versionCondiciones: f.termsVersion,
  decididaPor: f.decidedBy as Solicitud['decididaPor'],
  revisorId: f.reviewerId,
  motivo: f.decisionReason,
  decididaEn: f.decidedAt,
  vigenteHasta: f.validUntil,
  version: f.rowVersion,
  creadaEn: f.createdAt,
  actualizadaEn: f.updatedAt,
});

const aDocumento = (f: FilaDocumento): DocumentoHabilitacion => ({
  id: f.id,
  solicitudId: f.requestId,
  usuarioId: f.userId,
  clave: f.storageKey,
  tipoDocumento: f.documentType as DocumentoHabilitacion['tipoDocumento'],
  tipoContenido: f.contentType,
  bytes: f.sizeBytes,
  sha256: f.sha256,
  estado: f.status as DocumentoHabilitacion['estado'],
  eliminarDesde: f.deleteAfter,
  creadoEn: f.createdAt,
});

/** Persistencia de M4 (persistencia, sección 7.4; SC-09). Solo toca el esquema `m4_classes`. */
export class PostgresHabilitacion implements HabilitacionRepositorio {
  constructor(private readonly db: BdDrizzle) {}

  async perfil(usuarioId: string): Promise<PerfilDocenteGuardado | null> {
    const [f] = await this.db.select().from(teacherProfiles).where(eq(teacherProfiles.userId, usuarioId)).limit(1);
    if (!f) return null;
    const perfil = f.declaredProfile ? DatosPerfilDocente.safeParse(f.declaredProfile) : null;
    return { modalidad: f.modality as ModalidadDocente, perfil: perfil?.success ? perfil.data : null, actualizadoEn: f.updatedAt };
  }

  async crearPerfil(usuarioId: string, modalidad: ModalidadDocente, ahora: Date) {
    await this.db.insert(teacherProfiles).values({ userId: usuarioId, modality: modalidad, createdAt: ahora, updatedAt: ahora }).onConflictDoNothing();
  }

  async guardarPerfil(usuarioId: string, datos: DatosPerfilDocente, ahora: Date) {
    const [f] = await this.db
      .update(teacherProfiles)
      .set({ declaredProfile: datos, rowVersion: sql`${teacherProfiles.rowVersion} + 1`, updatedAt: ahora })
      .where(and(eq(teacherProfiles.userId, usuarioId), eq(teacherProfiles.modality, datos.modalidad)))
      .returning();
    if (!f) throw new Error('perfil_docente_inexistente');
    return { modalidad: f.modality as ModalidadDocente, perfil: datos, actualizadoEn: f.updatedAt };
  }

  async solicitudesDe(usuarioId: string) {
    const filas = await this.db.select().from(ta).where(eq(ta.userId, usuarioId)).orderBy(asc(ta.createdAt));
    return filas.map(aSolicitud);
  }

  async solicitud(id: string) {
    const [f] = await this.db.select().from(ta).where(eq(ta.id, id)).limit(1);
    return f ? aSolicitud(f) : null;
  }

  async identidadEnOtraCuenta(refIdentidad: string, usuarioId: string) {
    const [f] = await this.db
      .select({ id: ta.id })
      .from(ta)
      .where(and(eq(ta.identityRefHash, refIdentidad), ne(ta.userId, usuarioId)))
      .limit(1);
    return Boolean(f);
  }

  async archivoEnOtraCuenta(sha256: string[], usuarioId: string) {
    if (sha256.length === 0) return false;
    const [f] = await this.db
      .select({ id: accreditationDocuments.id })
      .from(accreditationDocuments)
      .where(and(inArray(accreditationDocuments.sha256, sha256), ne(accreditationDocuments.userId, usuarioId)))
      .limit(1);
    return Boolean(f);
  }

  async crear(s: NuevaSolicitud, documentos: NuevoDocumento[], decision: NuevaDecision | null, ahora: Date) {
    try {
      return await this.db.transaction(async (tx) => {
        const [f] = await tx
          .insert(ta)
          .values({
            userId: s.usuarioId,
            requestType: s.tipo,
            reviewStatus: s.estado,
            requiresHuman: s.requiereRevision,
            reviewPriority: s.prioridad,
            checks: s.comprobaciones,
            rulesVersion: VERSION_REGLAS,
            details: s.detalles,
            identityRefHash: s.refIdentidad,
            minorControlsStatus: s.controlesMenores,
            termsVersion: s.versionCondiciones,
            decidedBy: s.decididaPor,
            decisionReason: s.motivo,
            decidedAt: s.decididaEn,
            createdAt: ahora,
            updatedAt: ahora,
          })
          .returning();
        const solicitud = aSolicitud(f!);
        if (documentos.length > 0) await tx.insert(accreditationDocuments).values(documentos.map((d) => this.filaDocumento(solicitud.id, d, ahora)));
        if (decision) await tx.insert(accreditationDecisions).values(this.filaDecision(solicitud.id, decision, ahora));
        return solicitud;
      });
    } catch (e) {
      if (codigoPg(e) === '23505') throw new SolicitudAbierta();
      throw e;
    }
  }

  async actualizar(id: string, version: number, cambios: CambiosSolicitud, documentos: NuevoDocumento[], decision: NuevaDecision | null, ahora: Date, eliminarDocumentosDesde?: Date) {
    return this.db.transaction(async (tx) => {
      const [f] = await tx
        .update(ta)
        .set({
          ...(cambios.estado !== undefined ? { reviewStatus: cambios.estado } : {}),
          ...(cambios.requiereRevision !== undefined ? { requiresHuman: cambios.requiereRevision } : {}),
          ...(cambios.prioridad !== undefined ? { reviewPriority: cambios.prioridad } : {}),
          ...(cambios.comprobaciones !== undefined ? { checks: cambios.comprobaciones, rulesVersion: VERSION_REGLAS } : {}),
          ...(cambios.detalles !== undefined ? { details: cambios.detalles } : {}),
          ...(cambios.refIdentidad !== undefined ? { identityRefHash: cambios.refIdentidad } : {}),
          ...(cambios.controlesMenores !== undefined ? { minorControlsStatus: cambios.controlesMenores } : {}),
          ...(cambios.versionCondiciones !== undefined ? { termsVersion: cambios.versionCondiciones } : {}),
          ...(cambios.decididaPor !== undefined ? { decidedBy: cambios.decididaPor } : {}),
          ...(cambios.revisorId !== undefined ? { reviewerId: cambios.revisorId } : {}),
          ...(cambios.motivo !== undefined ? { decisionReason: cambios.motivo } : {}),
          ...(cambios.decididaEn !== undefined ? { decidedAt: cambios.decididaEn } : {}),
          rowVersion: sql`${ta.rowVersion} + 1`,
          updatedAt: ahora,
        })
        .where(and(eq(ta.id, id), eq(ta.rowVersion, version)))
        .returning();
      if (!f) return null;
      if (documentos.length > 0) await tx.insert(accreditationDocuments).values(documentos.map((d) => this.filaDocumento(id, d, ahora)));
      if (decision) await tx.insert(accreditationDecisions).values(this.filaDecision(id, decision, ahora));
      if (eliminarDocumentosDesde) {
        await tx
          .update(accreditationDocuments)
          .set({ deleteAfter: eliminarDocumentosDesde })
          .where(and(eq(accreditationDocuments.requestId, id), eq(accreditationDocuments.status, 'ACTIVO')));
      }
      return aSolicitud(f);
    });
  }

  async documentos(solicitudIds: string[]) {
    if (solicitudIds.length === 0) return [];
    const filas = await this.db.select().from(accreditationDocuments).where(inArray(accreditationDocuments.requestId, solicitudIds)).orderBy(asc(accreditationDocuments.createdAt));
    return filas.map(aDocumento);
  }

  async documento(id: string) {
    const [f] = await this.db.select().from(accreditationDocuments).where(eq(accreditationDocuments.id, id)).limit(1);
    return f ? aDocumento(f) : null;
  }

  async cola(tipo: TipoSolicitud, estado: Exclude<EstadoSolicitud, 'NO_SOLICITADA'>, limite: number) {
    const filas = await this.db
      .select()
      .from(ta)
      .where(and(eq(ta.requestType, tipo), eq(ta.reviewStatus, estado), ...(estado === 'PENDIENTE' ? [eq(ta.requiresHuman, true)] : [])))
      .orderBy(sql`case when ${ta.reviewPriority} = 'ALTA' then 0 else 1 end`, asc(ta.createdAt))
      .limit(limite);
    return filas.map(aSolicitud);
  }

  async documentosVencidos(ahora: Date, limite: number) {
    const filas = await this.db
      .select()
      .from(accreditationDocuments)
      .where(and(eq(accreditationDocuments.status, 'ACTIVO'), isNotNull(accreditationDocuments.deleteAfter), lte(accreditationDocuments.deleteAfter, ahora)))
      .limit(limite);
    return filas.map(aDocumento);
  }

  async marcarDocumentoEliminado(id: string) {
    await this.db.update(accreditationDocuments).set({ status: 'ELIMINADO' }).where(eq(accreditationDocuments.id, id));
  }

  private filaDocumento(solicitudId: string, d: NuevoDocumento, ahora: Date) {
    return { requestId: solicitudId, userId: d.usuarioId, storageKey: d.clave, documentType: d.tipoDocumento, contentType: d.tipoContenido, sizeBytes: d.bytes, sha256: d.sha256, createdAt: ahora };
  }

  private filaDecision(solicitudId: string, d: NuevaDecision, ahora: Date) {
    return { requestId: solicitudId, decidedBy: d.decididaPor, reviewerId: d.revisorId, previousStatus: d.estadoAnterior, newStatus: d.estadoNuevo, reason: d.motivo, policyVersion: VERSION_REGLAS, checks: d.comprobaciones, createdAt: ahora };
  }
}
