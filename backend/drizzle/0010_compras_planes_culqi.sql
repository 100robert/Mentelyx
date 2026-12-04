-- 0010 (03/12/2026): compras de planes con Culqi en modo TEST (M5; ADR-082, ADR-093). Aditiva: tabla nueva sin datos de
-- tarjeta (solo el id del cargo). Idempotencia por persona y clave, un cargo por compra y una compra PENDIENTE por persona.
CREATE TABLE "m5_billing"."plan_purchases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"product_code" text NOT NULL,
	"policy_version" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" text DEFAULT 'PEN' NOT NULL,
	"state" text DEFAULT 'PENDIENTE' NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_hash" text NOT NULL,
	"provider" text DEFAULT 'CULQI' NOT NULL,
	"provider_charge_id" text,
	"message" text,
	"period_start" date,
	"period_end" date,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pp_usuario_clave_uq" UNIQUE("user_id","idempotency_key"),
	CONSTRAINT "pp_cargo_uq" UNIQUE("provider_charge_id"),
	CONSTRAINT "pp_producto_ck" CHECK ("m5_billing"."plan_purchases"."product_code" in ('EST_ESTANDAR', 'EST_PLUS', 'EST_PREMIUM')),
	CONSTRAINT "pp_estado_ck" CHECK ("m5_billing"."plan_purchases"."state" in ('PENDIENTE', 'PAGADA', 'RECHAZADA', 'REQUIERE_AUTENTICACION', 'ERROR')),
	CONSTRAINT "pp_monto_ck" CHECK ("m5_billing"."plan_purchases"."amount_cents" > 0),
	CONSTRAINT "pp_moneda_ck" CHECK ("m5_billing"."plan_purchases"."currency" = 'PEN'),
	CONSTRAINT "pp_proveedor_ck" CHECK ("m5_billing"."plan_purchases"."provider" = 'CULQI'),
	CONSTRAINT "pp_pagada_ck" CHECK ("m5_billing"."plan_purchases"."state" <> 'PAGADA' or ("m5_billing"."plan_purchases"."provider_charge_id" is not null and "m5_billing"."plan_purchases"."paid_at" is not null and "m5_billing"."plan_purchases"."period_start" is not null and "m5_billing"."plan_purchases"."period_end" > "m5_billing"."plan_purchases"."period_start"))
);
--> statement-breakpoint
ALTER TABLE "m5_billing"."plan_purchases" ADD CONSTRAINT "plan_purchases_product_code_policy_version_commercial_plan_versions_product_code_policy_version_fk" FOREIGN KEY ("product_code","policy_version") REFERENCES "m5_billing"."commercial_plan_versions"("product_code","policy_version") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pp_una_pendiente_uq" ON "m5_billing"."plan_purchases" USING btree ("user_id") WHERE state = 'PENDIENTE';--> statement-breakpoint
CREATE INDEX "pp_usuario_creada_idx" ON "m5_billing"."plan_purchases" USING btree ("user_id","created_at");