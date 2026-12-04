CREATE TABLE "m1_users"."email_verification_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"email" text NOT NULL,
	"status" text DEFAULT 'PENDIENTE' NOT NULL,
	"token_hash" char(64),
	"expires_at" timestamp with time zone,
	"failure_code" text,
	"sent_at" timestamp with time zone,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "evr_status_ck" CHECK ("m1_users"."email_verification_requests"."status" in ('PENDIENTE', 'ENVIADO', 'USADO', 'INVALIDADO', 'FALLIDO')),
	CONSTRAINT "evr_token_ck" CHECK ("m1_users"."email_verification_requests"."status" not in ('ENVIADO', 'USADO') or ("m1_users"."email_verification_requests"."token_hash" is not null and "m1_users"."email_verification_requests"."expires_at" is not null)),
	CONSTRAINT "evr_uso_ck" CHECK (("m1_users"."email_verification_requests"."status" = 'USADO') = ("m1_users"."email_verification_requests"."used_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "m1_users"."email_verification_requests" ADD CONSTRAINT "email_verification_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "m1_users"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "evr_token_hash_uq" ON "m1_users"."email_verification_requests" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "evr_usuario_creado_idx" ON "m1_users"."email_verification_requests" USING btree ("user_id","created_at");