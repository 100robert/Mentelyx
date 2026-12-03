import type { NivelEducativo } from '@mentelyx/contratos';
import type { Accion, Bloque, EstadoEspacio } from '@/features/bloques';
import type { PasoRecorrido } from '@/features/estudio';

/** Experiencia de Aprendizaje con contenido preparado por Mentelyx (rotulado como ejemplo) y Tutor real. */
export type Experiencia = {
  clave: string;
  titulo: string;
  disciplina: string;
  /**
   * Niveles educativos a los que se recomienda (Inicio la muestra solo a esos niveles). No restringe el acceso: el
   * catálogo completo sigue disponible, como fija ADR-095 («el nivel adapta, nunca restringe contenidos»).
   */
  niveles: readonly NivelEducativo[];
  descripcion: string;
  /** Contexto que acompaña a las preguntas al Tutor desde esta pantalla (se informa en la interfaz). */
  contexto: string;
  /** Tipo de pizarra: NUMERICA (con cálculos) o TEXTO (lectura y explicación). */
  pizarra: 'NUMERICA' | 'TEXTO';
  bloques: Bloque[];
  recorrido?: PasoRecorrido[];
  vinculos?: (anterior: EstadoEspacio, nuevo: EstadoEspacio) => Accion[];
};
