import { z } from './zod';

/**
 * Perfil académico del Estudiante (RF-01, RF-100, HU-01; ADR-089 modificada por ADR-095 el 02/12/2026). El registro
 * pide el nivel educativo y la pregunta «¿Eres mayor de edad?»; no se pide ni se guarda la fecha de nacimiento. Ambos
 * datos se cambian en Configuración. El nivel adapta las explicaciones del Tutor y nunca restringe contenidos.
 */
export const NIVELES_EDUCATIVOS = ['PRIMARIA', 'SECUNDARIA', 'PREUNIVERSITARIO', 'UNIVERSITARIO'] as const;
export const NivelEducativo = z.enum(NIVELES_EDUCATIVOS);
export type NivelEducativo = z.infer<typeof NivelEducativo>;

export const NOMBRE_NIVEL: Readonly<Record<NivelEducativo, string>> = {
  PRIMARIA: 'Primaria',
  SECUNDARIA: 'Secundaria',
  PREUNIVERSITARIO: 'Preuniversitario',
  UNIVERSITARIO: 'Universitario',
};

/** Condición de edad derivada de la respuesta «¿Eres mayor de edad?» (18 años o más). Nunca se guarda la edad exacta. */
export const CondicionEdad = z.enum(['MENOR', 'ADULTO']);
export type CondicionEdad = z.infer<typeof CondicionEdad>;

/** Cómo se obtuvo la condición. V1 solo admite la declaración; las otras fuentes llegarán con su flujo (ADR-089). */
export const FuenteVerificacionEdad = z.enum(['DECLARACION', 'CONSENTIMIENTO_PARENTAL', 'DOCUMENTO_VERIFICADO']);

/** Lo que se envía al registrarse o al cambiar el perfil (`PUT /usuarios/me/perfil-academico`). */
export const DatosPerfilAcademico = z.strictObject({ nivelEducativo: NivelEducativo, condicionEdad: CondicionEdad });
export type DatosPerfilAcademico = z.infer<typeof DatosPerfilAcademico>;

/** Lo que devuelve la API (diseño de API, 4.6): `verificada` es `false` mientras la fuente sea la declaración. */
export const PerfilAcademico = DatosPerfilAcademico.extend({
  verificada: z.boolean(),
  fuente: FuenteVerificacionEdad,
  actualizadoEn: z.iso.datetime(),
});
export type PerfilAcademico = z.infer<typeof PerfilAcademico>;
