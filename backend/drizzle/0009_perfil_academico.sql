-- 0009 (02/12/2026): perfil académico del Estudiante (RF-100; ADR-089 modificada por ADR-095). Aditiva: tabla nueva con el
-- nivel educativo y la condición de edad declarada («¿Eres mayor de edad?»), sin fecha de nacimiento. No toca datos.
CREATE TABLE "m1_users"."user_academic_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"education_level" text NOT NULL,
	"age_condition" text NOT NULL,
	"verification_source" text DEFAULT 'DECLARACION' NOT NULL,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_academic_profiles_level_ck" CHECK ("m1_users"."user_academic_profiles"."education_level" in ('PRIMARIA', 'SECUNDARIA', 'PREUNIVERSITARIO', 'UNIVERSITARIO')),
	CONSTRAINT "user_academic_profiles_age_ck" CHECK ("m1_users"."user_academic_profiles"."age_condition" in ('MENOR', 'ADULTO')),
	CONSTRAINT "user_academic_profiles_source_ck" CHECK ("m1_users"."user_academic_profiles"."verification_source" in ('DECLARACION', 'CONSENTIMIENTO_PARENTAL', 'DOCUMENTO_VERIFICADO')),
	CONSTRAINT "user_academic_profiles_verified_ck" CHECK (("m1_users"."user_academic_profiles"."verification_source" = 'DECLARACION') = ("m1_users"."user_academic_profiles"."verified_at" is null))
);
--> statement-breakpoint
ALTER TABLE "m1_users"."user_academic_profiles" ADD CONSTRAINT "user_academic_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "m1_users"."users"("id") ON DELETE cascade ON UPDATE no action;