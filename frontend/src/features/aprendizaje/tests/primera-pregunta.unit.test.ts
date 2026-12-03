import { describe, expect, it } from 'vitest';
import { primeraPregunta } from '../primera-pregunta';

describe('primera pregunta de un tema', () => {
  it('combina el tema con la profundidad, lo que ya sabe y el objetivo', () => {
    expect(primeraPregunta('Derivadas', { profundidad: 'inicial', previos: 'nada', objetivo: 'entender' })).toBe(
      'Derivadas. Quiero entenderlo bien: explícalo desde cero, paso a paso y con un ejemplo; no sé nada del tema.',
    );
    expect(primeraPregunta('Átomos', { profundidad: 'avanzado', previos: 'bastante', objetivo: 'practicar' })).toContain('propón ejercicios graduados');
  });
  it('empieza por el tema y no repite «explícamelo»', () => {
    for (const objetivo of ['entender', 'practicar', 'duda'] as const) {
      const p = primeraPregunta('Ecuaciones cuadráticas', { profundidad: 'intermedio', previos: 'algo', objetivo });
      expect(p.startsWith('Ecuaciones cuadráticas.')).toBe(true);
      expect(p.match(/expl[ií]ca(me)?lo/gi)?.length ?? 0).toBeLessThanOrEqual(1);
    }
  });
  it('no duplica la puntuación cuando el tema ya es una pregunta o termina en punto', () => {
    const o = { profundidad: 'inicial', previos: 'nada', objetivo: 'entender' } as const;
    expect(primeraPregunta('¿Cómo se calcula la derivada de x al cuadrado?', o)).toContain('al cuadrado? Quiero entenderlo bien');
    expect(primeraPregunta('Las derivadas.', o)).toContain('Las derivadas. Quiero');
    expect(primeraPregunta('¿Cómo se calcula la derivada de x al cuadrado?', o)).not.toMatch(/[?.]\./);
  });
  it('cabe en el límite que se pasa por la URL', () => {
    expect(primeraPregunta('x'.repeat(200), { profundidad: 'intermedio', previos: 'algo', objetivo: 'duda' }).length).toBeLessThan(600);
  });
});
