-- 0008 (02/12/2026): tipo de pizarra de cada carpeta (asignatura). Aditiva: NUMERICA (con cálculos) o TEXTO (lectura y
-- explicación); las carpetas existentes quedan como TEXTO. No se borra ni modifica ningún dato.
ALTER TABLE "m2_contents"."folders" ADD COLUMN "board_type" text DEFAULT 'TEXTO' NOT NULL;--> statement-breakpoint
ALTER TABLE "m2_contents"."folders" ADD CONSTRAINT "folders_board_type_ck" CHECK ("m2_contents"."folders"."board_type" in ('NUMERICA', 'TEXTO'));