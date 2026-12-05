/**
 * Categorías del teclado científico y la disciplina sugerida por un texto. Módulo pequeño aparte del catálogo de teclas
 * (`teclado.ts`): la pantalla de estudio lo usa al cargar, mientras que el catálogo y el panel se descargan al abrir Σ.
 */
export type Categoria = 'basico' | 'algebra' | 'calculo' | 'matrices' | 'griego' | 'conjuntos' | 'relaciones' | 'fisica' | 'quimica';

export const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Disciplina sugerida por el título del tema o el texto del ejercicio (solo orienta la categoría inicial). */
export function disciplinaDeTexto(texto: string): Categoria | null {
  const t = sinTildes(texto);
  if (/\b(reaccion|molecula|quimic|compuesto|mol\b|estequiometr|acido|base\b|oxidacion|enlace)/.test(t)) return 'quimica';
  if (/\b(matriz|matrices|determinante|vector|sistema de ecuaciones|lineal)/.test(t)) return 'matrices';
  if (/\b(integral|derivad|limite|serie|calculo|diferencial)/.test(t)) return 'calculo';
  if (/\b(fuerza|velocidad|aceleracion|energia|fisica|cinematica|dinamica|movimiento|circuito|campo)/.test(t)) return 'fisica';
  if (/\b(conjunto|logica|proposicion|tabla de verdad)/.test(t)) return 'conjuntos';
  if (/\b(ecuacion|polinomio|factoriz|algebra|fraccion|raiz|potencia|logaritmo)/.test(t)) return 'algebra';
  return null;
}
