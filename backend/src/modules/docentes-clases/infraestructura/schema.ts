import { sql } from 'drizzle-orm';
import { bigint, boolean, check, char, index, integer, jsonb, pgSchema, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { crearTablasMensajeria } from '../../../shared/bd/mensajeria';

/**
 * Esquema propietario de M4 (persistencia, sección 7.4; SC-09; ADR-099). `user_id` es una referencia lógica a M1 (sin FK
 * entre esquemas). Tres procesos con estados separados: comprobación de identidad, credenciales académicas y
 * autorización para enseñar. La suscripción docente vive en M5 y no altera ninguno de ellos.
 */
export const m4Classes = pgSchema('m4_classes');
const ahora = (nombre: string) => timestamp(nombre, { withTimezone: true }).notNull().defaultNow();

/** 0..1 perfil por cuenta Docente. La modalidad no cambia por edición directa (actores, 3.2). */
export const teacherProfiles = m4Classes.table(
  'teacher_profiles',
  {
    userId: uuid('user_id').primaryKey(),
    modality: text('modality').notNull(),
    declaredProfile: jsonb('declared_profile'),
    rowVersion: bigint('row_version', { mode: 'number' }).notNull().default(0),
    createdAt: ahora('created_at'),
    updatedAt: ahora('updated_at'),
  },
  (t) => [check('teacher_profiles_modality_ck', sql`${t.modality} in ('LIBRE', 'NIVEL_ACADEMICO')`)],
);

/**
 * Solicitudes (expedientes). `requires_human` las pone en la cola del superadministrador; `checks` guarda el resultado de
 * cada comprobación automática con la versión de las reglas. `identity_ref_hash` es un HMAC del documento de identidad
 * para detectar su uso en otra cuenta sin guardar el número en claro.
 */
export const teachingAccreditations = m4Classes.table(
  'teaching_accreditations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull(),
    requestType: text('request_type').notNull(),
    reviewStatus: text('review_status').notNull(),
    requiresHuman: boolean('requires_human').notNull().default(false),
    reviewPriority: text('review_priority').notNull().default('NORMAL'),
    checks: jsonb('checks').notNull().default(sql`'[]'::jsonb`),
    rulesVersion: text('rules_version').notNull(),
    details: jsonb('details').notNull().default(sql`'{}'::jsonb`),
    identityRefHash: char('identity_ref_hash', { length: 64 }),
    minorControlsStatus: text('minor_controls_status').notNull().default('NO_APLICA'),
    termsVersion: text('terms_version'),
    decidedBy: text('decided_by'),
    reviewerId: uuid('reviewer_id'),
    decisionReason: text('decision_reason'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    validUntil: timestamp('valid_until', { withTimezone: true }),
    rowVersion: bigint('row_version', { mode: 'number' }).notNull().default(0),
    createdAt: ahora('created_at'),
    updatedAt: ahora('updated_at'),
  },
  (t) => [
    check('teaching_accreditations_type_ck', sql`${t.requestType} in ('VERIFICACION_DOCUMENTAL', 'CREDENCIAL_ACADEMICA', 'HABILITACION_TUTORIA')`),
    check('teaching_accreditations_status_ck', sql`${t.reviewStatus} in ('PENDIENTE', 'SUBSANACION', 'APROBADA', 'RECHAZADA', 'VENCIDA', 'REVOCADA')`),
    check('teaching_accreditations_priority_ck', sql`${t.reviewPriority} in ('NORMAL', 'ALTA')`),
    check('teaching_accreditations_minors_ck', sql`${t.minorControlsStatus} in ('NO_APLICA', 'PENDIENTE', 'APROBADO')`),
    check('teaching_accreditations_decided_by_ck', sql`${t.decidedBy} is null or ${t.decidedBy} in ('SISTEMA', 'ADMINISTRADOR')`),
    // Una decisión de persona siempre identifica a quien decidió; una del sistema nunca.
    check('teaching_accreditations_reviewer_ck', sql`(${t.decidedBy} = 'ADMINISTRADOR') = (${t.reviewerId} is not null)`),
    index('teaching_accreditations_usuario_idx').on(t.userId, t.requestType, t.reviewStatus),
    index('teaching_accreditations_cola_idx').on(t.requestType, t.requiresHuman, t.reviewStatus, t.createdAt),
    index('teaching_accreditations_identidad_idx').on(t.identityRefHash),
    // Una sola solicitud abierta de identidad o de autorización por cuenta (las credenciales pueden ser varias).
    uniqueIndex('teaching_accreditations_abierta_uq')
      .on(t.userId, t.requestType)
      .where(sql`${t.reviewStatus} in ('PENDIENTE', 'SUBSANACION') and ${t.requestType} <> 'CREDENCIAL_ACADEMICA'`),
  ],
);

/** Documentos D3 en R2 privado (prefijo `privado/habilitacion/`). Nunca se indexan ni se envían a la IA. */
export const accreditationDocuments = m4Classes.table(
  'accreditation_documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    requestId: uuid('request_id')
      .notNull()
      .references(() => teachingAccreditations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull(),
    storageKey: text('storage_key').notNull(),
    documentType: text('document_type').notNull(),
    contentType: text('content_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    sha256: char('sha256', { length: 64 }).notNull(),
    status: text('status').notNull().default('ACTIVO'),
    deleteAfter: timestamp('delete_after', { withTimezone: true }),
    createdAt: ahora('created_at'),
  },
  (t) => [
    uniqueIndex('accreditation_documents_clave_uq').on(t.storageKey),
    index('accreditation_documents_sha_idx').on(t.sha256),
    index('accreditation_documents_solicitud_idx').on(t.requestId),
    check('accreditation_documents_type_ck', sql`${t.documentType} in ('IDENTIDAD', 'CREDENCIAL')`),
    check('accreditation_documents_content_ck', sql`${t.contentType} in ('application/pdf', 'image/jpeg', 'image/png')`),
    check('accreditation_documents_size_ck', sql`${t.sizeBytes} > 0 and ${t.sizeBytes} <= 10000000`),
    check('accreditation_documents_status_ck', sql`${t.status} in ('ACTIVO', 'ELIMINADO')`),
  ],
);

/** Bitácora INSERT-only de decisiones (sistema o administrador), sin copia de documentos personales. */
export const accreditationDecisions = m4Classes.table(
  'accreditation_decisions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    requestId: uuid('request_id')
      .notNull()
      .references(() => teachingAccreditations.id, { onDelete: 'cascade' }),
    decidedBy: text('decided_by').notNull(),
    reviewerId: uuid('reviewer_id'),
    previousStatus: text('previous_status'),
    newStatus: text('new_status').notNull(),
    reason: text('reason').notNull(),
    policyVersion: text('policy_version').notNull(),
    checks: jsonb('checks').notNull().default(sql`'[]'::jsonb`),
    createdAt: ahora('created_at'),
  },
  (t) => [
    index('accreditation_decisions_solicitud_idx').on(t.requestId, t.createdAt),
    check('accreditation_decisions_by_ck', sql`${t.decidedBy} in ('SISTEMA', 'ADMINISTRADOR')`),
    check('accreditation_decisions_reviewer_ck', sql`(${t.decidedBy} = 'ADMINISTRADOR') = (${t.reviewerId} is not null)`),
  ],
);

export const { outboxEvents, inboxEvents } = crearTablasMensajeria(m4Classes);
