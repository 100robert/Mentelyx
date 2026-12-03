import { describe, expect, it } from 'vitest';
import { bloqueDeRespuesta, tituloDePregunta } from '@/features/bloques';
import { primeraPregunta, type Opciones } from '../primera-pregunta';

const OPCIONES: Opciones[] = (['inicial', 'intermedio', 'avanzado'] as const).flatMap((profundidad) =>
  (['nada', 'algo', 'bastante'] as const).flatMap((previos) => (['entender', 'practicar', 'duda'] as const).map((objetivo) => ({ profundidad, previos, objetivo }))),
);

describe('título del primer bloque de un tema', () => {
  it('muestra solo las palabras de la persona, con cualquier opción de Inicio', () => {
    for (const o of OPCIONES) {
      expect(tituloDePregunta(primeraPregunta('Derivadas', o))).toBe('Derivadas');
      expect(tituloDePregunta(primeraPregunta('¿Cómo se suman dos fracciones como 1/2 + 1/3?', o))).toBe('¿Cómo se suman dos fracciones como 1/2 + 1/3?');
    }
  });
  it('no toca una pregunta escrita por la persona', () => {
    expect(tituloDePregunta('Quiero entender las derivadas.')).toBe('Quiero entender las derivadas.');
    expect(tituloDePregunta('¿Qué es una integral?')).toBe('¿Qué es una integral?');
  });
  it('el bloque conserva la pregunta completa en su contenido', () => {
    const pregunta = primeraPregunta('Derivadas', { profundidad: 'inicial', previos: 'nada', objetivo: 'entender' });
    const b = bloqueDeRespuesta({ mensajeId: 'm1', markdown: 'Hola', citas: [], pregunta, orden: 0 });
    expect(b.titulo).toBe('Derivadas');
    expect(b.contenido).toMatchObject({ pregunta });
  });
});

describe('título de una sesión (primeros 80 caracteres del primer mensaje)', () => {
  it('quita la instrucción aunque llegue recortada', () => {
    const pregunta = primeraPregunta('¿Cómo se suman dos fracciones como 1/2 + 1/3?', { profundidad: 'inicial', previos: 'nada', objetivo: 'entender' });
    for (const n of [47, 50, 60, 80]) expect(tituloDePregunta(pregunta.slice(0, n))).toBe('¿Cómo se suman dos fracciones como 1/2 + 1/3?');
    expect(tituloDePregunta(primeraPregunta('Derivadas', { profundidad: 'avanzado', previos: 'algo', objetivo: 'duda' }).slice(0, 20))).toBe('Derivadas');
  });
  it('corta en la última frase: las frases previas de la persona se conservan', () => {
    const pregunta = primeraPregunta('Tengo examen. ¿Qué es una derivada?', { profundidad: 'inicial', previos: 'nada', objetivo: 'entender' });
    expect(tituloDePregunta(pregunta)).toBe('Tengo examen. ¿Qué es una derivada?');
    expect(tituloDePregunta('Hola. Que tal')).toBe('Hola. Que tal');
  });
});
