CREATE TABLE "m4_classes"."accreditation_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"decided_by" text NOT NULL,
	"reviewer_id" uuid,
	"previous_status" text,
	"new_status" text NOT NULL,
	"reason" text NOT NULL,
	"policy_version" text NOT NULL,
	"checks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accreditation_decisions_by_ck" CHECK ("m4_classes"."accreditation_decisions"."decided_by" in ('SISTEMA', 'ADMINISTRADOR')),
	CONSTRAINT "accreditation_decisions_reviewer_ck" CHECK (("m4_classes"."accreditation_decisions"."decided_by" = 'ADMINISTRADOR') = ("m4_classes"."accreditation_decisions"."reviewer_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "m4_classes"."accreditation_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"storage_key" text NOT NULL,
	"document_type" text NOT NULL,
	"content_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"sha256" char(64) NOT NULL,
	"status" text DEFAULT 'ACTIVO' NOT NULL,
	"delete_after" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accreditation_documents_type_ck" CHECK ("m4_classes"."accreditation_documents"."document_type" in ('IDENTIDAD', 'CREDENCIAL')),
	CONSTRAINT "accreditation_documents_content_ck" CHECK ("m4_classes"."accreditation_documents"."content_type" in ('application/pdf', 'image/jpeg', 'image/png')),
	CONSTRAINT "accreditation_documents_size_ck" CHECK ("m4_classes"."accreditation_documents"."size_bytes" > 0 and "m4_classes"."accreditation_documents"."size_bytes" <= 10000000),
	CONSTRAINT "accreditation_documents_status_ck" CHECK ("m4_classes"."accreditation_documents"."status" in ('ACTIVO', 'ELIMINADO'))
);
--> statement-breakpoint
CREATE TABLE "m4_classes"."teacher_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"modality" text NOT NULL,
	"declared_profile" jsonb,
	"row_version" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "teacher_profiles_modality_ck" CHECK ("m4_classes"."teacher_profiles"."modality" in ('LIBRE', 'NIVEL_ACADEMICO'))
);
--> statement-breakpoint
CREATE TABLE "m4_classes"."teaching_accreditations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"request_type" text NOT NULL,
	"review_status" text NOT NULL,
	"requires_human" boolean DEFAULT false NOT NULL,
	"review_priority" text DEFAULT 'NORMAL' NOT NULL,
	"checks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"rules_version" text NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"identity_ref_hash" char(64),
	"minor_controls_status" text DEFAULT 'NO_APLICA' NOT NULL,
	"terms_version" text,
	"decided_by" text,
	"reviewer_id" uuid,
	"decision_reason" text,
	"decided_at" timestamp with time zone,
	"valid_until" timestamp with time zone,
	"row_version" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "teaching_accreditations_type_ck" CHECK ("m4_classes"."teaching_accreditations"."request_type" in ('VERIFICACION_DOCUMENTAL', 'CREDENCIAL_ACADEMICA', 'HABILITACION_TUTORIA')),
	CONSTRAINT "teaching_accreditations_status_ck" CHECK ("m4_classes"."teaching_accreditations"."review_status" in ('PENDIENTE', 'SUBSANACION', 'APROBADA', 'RECHAZADA', 'VENCIDA', 'REVOCADA')),
	CONSTRAINT "teaching_accreditations_priority_ck" CHECK ("m4_classes"."teaching_accreditations"."review_priority" in ('NORMAL', 'ALTA')),
	CONSTRAINT "teaching_accreditations_minors_ck" CHECK ("m4_classes"."teaching_accreditations"."minor_controls_status" in ('NO_APLICA', 'PENDIENTE', 'APROBADO')),
	CONSTRAINT "teaching_accreditations_decided_by_ck" CHECK ("m4_classes"."teaching_accreditations"."decided_by" is null or "m4_classes"."teaching_accreditations"."decided_by" in ('SISTEMA', 'ADMINISTRADOR')),
	CONSTRAINT "teaching_accreditations_reviewer_ck" CHECK (("m4_classes"."teaching_accreditations"."decided_by" = 'ADMINISTRADOR') = ("m4_classes"."teaching_accreditations"."reviewer_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "m1_users"."user_two_factors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"secret" text NOT NULL,
	"backup_codes" text NOT NULL,
	"user_id" uuid NOT NULL,
	"verified" boolean DEFAULT true NOT NULL,
	"failed_verification_count" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	CONSTRAINT "user_two_factors_usuario_uq" UNIQUE("user_id")
);
--> statement-breakpoint
ALTER TABLE "m1_users"."user_academic_profiles" DROP CONSTRAINT "user_academic_profiles_level_ck";--> statement-breakpoint
ALTER TABLE "m1_users"."user_academic_profiles" ALTER COLUMN "education_level" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "m1_users"."users" ADD COLUMN "account_type" text DEFAULT 'ESTUDIANTE' NOT NULL;--> statement-breakpoint
ALTER TABLE "m1_users"."users" ADD COLUMN "two_factor_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "m4_classes"."accreditation_decisions" ADD CONSTRAINT "accreditation_decisions_request_id_teaching_accreditations_id_fk" FOREIGN KEY ("request_id") REFERENCES "m4_classes"."teaching_accreditations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "m4_classes"."accreditation_documents" ADD CONSTRAINT "accreditation_documents_request_id_teaching_accreditations_id_fk" FOREIGN KEY ("request_id") REFERENCES "m4_classes"."teaching_accreditations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "m1_users"."user_two_factors" ADD CONSTRAINT "user_two_factors_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "m1_users"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accreditation_decisions_solicitud_idx" ON "m4_classes"."accreditation_decisions" USING btree ("request_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "accreditation_documents_clave_uq" ON "m4_classes"."accreditation_documents" USING btree ("storage_key");--> statement-breakpoint
CREATE INDEX "accreditation_documents_sha_idx" ON "m4_classes"."accreditation_documents" USING btree ("sha256");--> statement-breakpoint
CREATE INDEX "accreditation_documents_solicitud_idx" ON "m4_classes"."accreditation_documents" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "teaching_accreditations_usuario_idx" ON "m4_classes"."teaching_accreditations" USING btree ("user_id","request_type","review_status");--> statement-breakpoint
CREATE INDEX "teaching_accreditations_cola_idx" ON "m4_classes"."teaching_accreditations" USING btree ("request_type","requires_human","review_status","created_at");--> statement-breakpoint
CREATE INDEX "teaching_accreditations_identidad_idx" ON "m4_classes"."teaching_accreditations" USING btree ("identity_ref_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "teaching_accreditations_abierta_uq" ON "m4_classes"."teaching_accreditations" USING btree ("user_id","request_type") WHERE "m4_classes"."teaching_accreditations"."review_status" in ('PENDIENTE', 'SUBSANACION') and "m4_classes"."teaching_accreditations"."request_type" <> 'CREDENCIAL_ACADEMICA';--> statement-breakpoint
CREATE INDEX "user_two_factors_secreto_idx" ON "m1_users"."user_two_factors" USING btree ("secret");--> statement-breakpoint
ALTER TABLE "m1_users"."user_academic_profiles" ADD CONSTRAINT "user_academic_profiles_sin_nivel_ck" CHECK ("m1_users"."user_academic_profiles"."education_level" is not null or "m1_users"."user_academic_profiles"."age_condition" = 'ADULTO');--> statement-breakpoint
ALTER TABLE "m1_users"."user_academic_profiles" ADD CONSTRAINT "user_academic_profiles_level_ck" CHECK ("m1_users"."user_academic_profiles"."education_level" is null or "m1_users"."user_academic_profiles"."education_level" in ('PRIMARIA', 'SECUNDARIA', 'PREUNIVERSITARIO', 'UNIVERSITARIO'));--> statement-breakpoint
ALTER TABLE "m1_users"."users" ADD CONSTRAINT "users_account_type_ck" CHECK ("m1_users"."users"."account_type" in ('ESTUDIANTE', 'DOCENTE', 'SUPERADMIN'));