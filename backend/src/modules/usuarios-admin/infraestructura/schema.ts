import { sql } from 'drizzle-orm';
import { bigint, boolean, char, check, index, integer, jsonb, pgSchema, text, timestamp, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { crearTablasMensajeria } from '../../../shared/bd/mensajeria';

/**
 * Esquema propietario de M1 (persistencia, sección 7.1). Las claves TypeScript siguen los campos de Better Auth
 * (su adaptador Drizzle las usa) y los nombres de columna siguen el diseño físico. Los campos de perfil, edad,
 * tipo de cuenta, roles y MFA se añaden en I-1 mediante migraciones expand-contract.
 */
export const m1Users = pgSchema('m1_users');
const ahora = (nombre: string) => timestamp(nombre, { withTimezone: true }).notNull().defaultNow();

export const users = m1Users.table(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('display_name').notNull(),
    email: text('email').notNull(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),
    status: text('status').notNull().default('ACTIVE'),
    /** ADR-099: ESTUDIANTE o DOCENTE por registro público; SUPERADMIN solo por aprovisionamiento interno. */
    accountType: text('account_type').notNull().default('ESTUDIANTE'),
    /** Segundo factor TOTP de Better Auth; obligatorio para administrar (ADR-099, nota 5). */
    twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
    authzVersion: bigint('authz_version', { mode: 'number' }).notNull().default(0),
    createdAt: ahora('created_at'),
    updatedAt: ahora('updated_at'),
  },
  (t) => [
    unique('users_email_uq').on(t.email),
    check('users_status_ck', sql`${t.status} in ('ACTIVE', 'SUSPENDED', 'DELETE_PENDING')`),
    check('users_account_type_ck', sql`${t.accountType} in ('ESTUDIANTE', 'DOCENTE', 'SUPERADMIN')`),
  ],
);

export const userSessions = m1Users.table(
  'user_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    token: text('session_token').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: ahora('created_at'),
    updatedAt: ahora('updated_at'),
  },
  (t) => [unique('user_sessions_token_uq').on(t.token), index('user_sessions_usuario_expira_idx').on(t.userId, t.expiresAt)],
);

export const authAccounts = m1Users.table(
  'auth_accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    accountId: text('provider_account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password_hash'),
    createdAt: ahora('created_at'),
    updatedAt: ahora('updated_at'),
  },
  (t) => [unique('auth_accounts_proveedor_uq').on(t.providerId, t.accountId), index('auth_accounts_usuario_idx').on(t.userId)],
);

export const authVerifications = m1Users.table(
  'auth_verifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: ahora('created_at'),
    updatedAt: ahora('updated_at'),
  },
  (t) => [index('auth_verifications_identificador_idx').on(t.identifier, t.expiresAt)],
);

/** Secreto TOTP y códigos de respaldo (cifrados por Better Auth con AUTH_SECRET). Una fila por cuenta. */
export const userTwoFactors = m1Users.table(
  'user_two_factors',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    secret: text('secret').notNull(),
    backupCodes: text('backup_codes').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    verified: boolean('verified').notNull().default(true),
    failedVerificationCount: integer('failed_verification_count').notNull().default(0),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
  },
  (t) => [unique('user_two_factors_usuario_uq').on(t.userId), index('user_two_factors_secreto_idx').on(t.secret)],
);

/** Persistencia, sección 7.8: límites de Better Auth en base de datos (no en memoria, inútil entre isolates). */
export const authRateLimits = m1Users.table(
  'auth_rate_limits',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    key: text('key').notNull(),
    count: integer('count').notNull(),
    lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
  },
  (t) => [unique('auth_rate_limits_key_uq').on(t.key)],
);

/**
 * Preferencias de aprendizaje (API, 12.10; V1, ADR-093): valores por omisión que se proponen al empezar un tema o una
 * preparación y que la persona cambia en cada uno. `depth` nulo = «elegir cada vez» (nunca un nivel fijo impuesto).
 */
export const learningPreferences = m1Users.table(
  'learning_preferences',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    depth: text('depth'),
    visualTools: jsonb('visual_tools').notNull().default(sql`'[]'::jsonb`),
    language: text('language').notNull().default('es'),
    updatedAt: ahora('updated_at'),
  },
  (t) => [
    check('learning_preferences_depth_ck', sql`${t.depth} is null or ${t.depth} in ('inicial', 'intermedio', 'avanzado')`),
    check('learning_preferences_language_ck', sql`${t.language} = 'es'`),
    check('learning_preferences_tools_ck', sql`jsonb_typeof(${t.visualTools}) = 'array' and jsonb_array_length(${t.visualTools}) <= 14`),
  ],
);

/**
 * Perfil académico (RF-100; ADR-089 modificada por ADR-095, 02/12/2026): nivel educativo y condición de edad declarada
 * («¿Eres mayor de edad?»). Sin fecha de nacimiento ni edad exacta (minimización). `verification_source` admite las
 * fuentes futuras del diseño; V1 solo escribe DECLARACION. Un cambio de condición incrementa `users.authz_version`.
 */
export const userAcademicProfiles = m1Users.table(
  'user_academic_profiles',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Nulo solo en cuentas DOCENTE (ADR-099): declaran la mayoría de edad, no un nivel de estudiante. */
    educationLevel: text('education_level'),
    ageCondition: text('age_condition').notNull(),
    verificationSource: text('verification_source').notNull().default('DECLARACION'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: ahora('created_at'),
    updatedAt: ahora('updated_at'),
  },
  (t) => [
    check('user_academic_profiles_level_ck', sql`${t.educationLevel} is null or ${t.educationLevel} in ('PRIMARIA', 'SECUNDARIA', 'PREUNIVERSITARIO', 'UNIVERSITARIO')`),
    // Sin nivel educativo solo puede declararse mayoría de edad (cuenta docente).
    check('user_academic_profiles_sin_nivel_ck', sql`${t.educationLevel} is not null or ${t.ageCondition} = 'ADULTO'`),
    check('user_academic_profiles_age_ck', sql`${t.ageCondition} in ('MENOR', 'ADULTO')`),
    check('user_academic_profiles_source_ck', sql`${t.verificationSource} in ('DECLARACION', 'CONSENTIMIENTO_PARENTAL', 'DOCUMENTO_VERIFICADO')`),
    check('user_academic_profiles_verified_ck', sql`(${t.verificationSource} = 'DECLARACION') = (${t.verifiedAt} is null)`),
  ],
);

/**
 * Avisos de verificación del correo (RF-02; seguridad, sección 3.3; ADR-096). Cada solicitud es un aviso: la cola solo
 * transporta su id. El token aleatorio se crea al entregar el correo y aquí solo queda su SHA-256; se consume una vez
 * (USADO), vence a las 24 h y queda INVALIDADO al pedir otro o si el correo de la cuenta cambia.
 */
export const emailVerificationRequests = m1Users.table(
  'email_verification_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    status: text('status').notNull().default('PENDIENTE'),
    tokenHash: char('token_hash', { length: 64 }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    failureCode: text('failure_code'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: ahora('created_at'),
  },
  (t) => [
    uniqueIndex('evr_token_hash_uq').on(t.tokenHash),
    index('evr_usuario_creado_idx').on(t.userId, t.createdAt),
    check('evr_status_ck', sql`${t.status} in ('PENDIENTE', 'ENVIADO', 'USADO', 'INVALIDADO', 'FALLIDO')`),
    check('evr_token_ck', sql`${t.status} not in ('ENVIADO', 'USADO') or (${t.tokenHash} is not null and ${t.expiresAt} is not null)`),
    check('evr_uso_ck', sql`(${t.status} = 'USADO') = (${t.usedAt} is not null)`),
  ],
);

export const { outboxEvents, inboxEvents } = crearTablasMensajeria(m1Users);
