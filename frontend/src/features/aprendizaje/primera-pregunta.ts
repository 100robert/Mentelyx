/** Opciones para empezar un tema y la primera pregunta al Tutor que preparan (código puro, con pruebas). */
const PROFUNDIDAD = { inicial: 'desde cero', intermedio: 'con un nivel intermedio', avanzado: 'con profundidad' } as const;
const PREVIOS = { nada: 'no sé nada del tema', algo: 'sé algo del tema', bastante: 'ya conozco lo básico' } as const;
const OBJETIVOS = { entender: 'entenderlo bien', practicar: 'practicar con ejercicios', duda: 'resolver una duda concreta' } as const;
export type Opciones = { profundidad: keyof typeof PROFUNDIDAD; previos: keyof typeof PREVIOS; objetivo: keyof typeof OBJETIVOS };

/**
 * Primera pregunta al Tutor a partir del tema y de las opciones elegidas. Empieza por las palabras de la persona (el título
 * del primer bloque muestra el tema, no una instrucción) y no repite «explícamelo». Desde Inicio se envía al abrir el tema.
 */
export function primeraPregunta(tema: string, o: Opciones) {
  const profundidad = PROFUNDIDAD[o.profundidad];
  const pedido =
    o.objetivo === 'practicar'
      ? `explica lo esencial ${profundidad} y propón ejercicios graduados`
      : o.objetivo === 'duda'
        ? `ayúdame paso a paso, ${profundidad}`
        : `explícalo ${profundidad}, paso a paso y con un ejemplo`;
  // Sin puntuación doble: «¿Cómo se calcula…?» no lleva un punto detrás.
  const limpio = tema.trim().replace(/\.+$/, '');
  const frase = /[?!…]$/.test(limpio) ? limpio : `${limpio}.`;
  return `${frase} Quiero ${OBJETIVOS[o.objetivo]}: ${pedido}; ${PREVIOS[o.previos]}.`;
}

