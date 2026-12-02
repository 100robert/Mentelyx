import { describe, expect, it } from 'vitest';
import { analizarMarkdown, enLinea, textoPlano } from '../markdown-analisis';

describe('Markdown del Tutor: en línea', () => {
  it('fórmulas en línea con $…$ y \\(…\\), sin confundir los * de dentro con énfasis', () => {
    expect(enLinea('La derivada de $x^2$ es $2x$.')).toEqual([
      { t: 'texto', v: 'La derivada de ' },
      { t: 'formula', v: 'x^2' },
      { t: 'texto', v: ' es ' },
      { t: 'formula', v: '2x' },
      { t: 'texto', v: '.' },
    ]);
    expect(enLinea('Usa \\(a*b + c\\) aquí')).toContainEqual({ t: 'formula', v: 'a*b + c' });
    expect(enLinea('$$x = \\frac{-b}{2a}$$')).toEqual([{ t: 'formula', v: 'x = \\frac{-b}{2a}' }]);
  });
  it('negrita, cursiva y negrita con cursiva: sin asteriscos sueltos', () => {
    const r = enLinea('Es **muy** importante, *no* lo olvides y ***nunca***.');
    expect(textoPlano(r)).toBe('Es muy importante, no lo olvides y nunca.');
    expect(r).toContainEqual({ t: 'negrita', h: [{ t: 'texto', v: 'muy' }] });
    expect(r).toContainEqual({ t: 'cursiva', h: [{ t: 'texto', v: 'no' }] });
    expect(enLinea('__importante__ y _énfasis_')).toEqual([
      { t: 'negrita', h: [{ t: 'texto', v: 'importante' }] },
      { t: 'texto', v: ' y ' },
      { t: 'cursiva', h: [{ t: 'texto', v: 'énfasis' }] },
    ]);
  });
  it('no toma precios ni multiplicaciones sueltas por fórmulas o cursivas', () => {
    expect(textoPlano(enLinea('Cuesta $5 y luego $10.'))).toBe('Cuesta $5 y luego $10.');
    expect(enLinea('Cuesta $5 y luego $10.').some((x) => x.t === 'formula')).toBe(false);
    expect(enLinea('3 * 4 = 12').some((x) => x.t === 'cursiva')).toBe(false);
    expect(enLinea('nombre_de_variable').some((x) => x.t === 'cursiva')).toBe(false);
  });
  it('código y citas [n] o [[cn]]', () => {
    expect(enLinea('Escribe `x = 2` según [1] y [[c2]]')).toEqual([
      { t: 'texto', v: 'Escribe ' },
      { t: 'codigo', v: 'x = 2' },
      { t: 'texto', v: ' según ' },
      { t: 'cita', n: 1 },
      { t: 'texto', v: ' y ' },
      { t: 'cita', n: 2 },
    ]);
  });
});

describe('Markdown del Tutor: bloques', () => {
  it('una resolución típica: título, pasos numerados, ecuación en bloque y resultado', () => {
    const md = [
      '### Resolución',
      '',
      '1. Restamos 3 a ambos lados: $2x = 4$',
      '2. Dividimos entre 2:',
      '',
      '$$',
      'x = \\frac{4}{2} = 2',
      '$$',
      '',
      '**Resultado:** $x = 2$',
    ].join('\n');
    const b = analizarMarkdown(md);
    expect(b.map((x) => x.t)).toEqual(['titulo', 'lista', 'formula', 'parrafo']);
    expect(b[0]).toMatchObject({ t: 'titulo', nivel: 3 });
    expect(b[1]).toMatchObject({ t: 'lista', ordenada: true, inicio: 1 });
    expect((b[1] as { items: unknown[] }).items).toHaveLength(2);
    expect(b[2]).toEqual({ t: 'formula', v: 'x = \\frac{4}{2} = 2' });
    expect(textoPlano((b[3] as unknown as { h: never[] }).h)).toBe('Resultado: x = 2');
  });
  it('\\[ … \\] en bloque, en una o varias líneas', () => {
    expect(analizarMarkdown('\\[ a^2 + b^2 = c^2 \\]')).toEqual([{ t: 'formula', v: 'a^2 + b^2 = c^2' }]);
    expect(analizarMarkdown('Antes\n\\[\nf(x) = x^2\n\\]\nDespués').map((x) => x.t)).toEqual(['parrafo', 'formula', 'parrafo']);
  });
  it('listas con viñetas *, - o • y líneas de continuación', () => {
    const b = analizarMarkdown('* uno\n* dos\n  sigue dos\n- tres');
    expect(b).toHaveLength(1);
    const lista = b[0] as { t: string; items: never[][] };
    expect(lista.t).toBe('lista');
    expect(lista.items.map((i) => textoPlano(i))).toEqual(['uno', 'dos\nsigue dos', 'tres']);
  });
  it('párrafos con saltos de línea, citas, separadores, tablas y código', () => {
    const b = analizarMarkdown('Línea 1\nLínea 2\n\n> Nota\n\n---\n\n| x | y |\n|---|---|\n| 1 | 2 |\n\n```python\nprint(1)\n```');
    expect(b.map((x) => x.t)).toEqual(['parrafo', 'cita-bloque', 'separador', 'tabla', 'codigo']);
    expect((b[0] as { h: unknown[] }).h).toContainEqual({ t: 'salto' });
    expect(b[3]).toMatchObject({ t: 'tabla', filas: [[[{ t: 'texto', v: '1' }], [{ t: 'texto', v: '2' }]]] });
    expect(b[4]).toEqual({ t: 'codigo', v: 'print(1)', lenguaje: 'python' });
  });
  it('lo que no se reconoce queda como texto, sin perder nada', () => {
    const b = analizarMarkdown('$$ sin cerrar\ny sigue');
    expect(textoPlano((b[0] as unknown as { h: never[] }).h)).toContain('sin cerrar');
  });
});
