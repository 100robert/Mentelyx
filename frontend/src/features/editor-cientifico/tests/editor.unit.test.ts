import katex from 'katex';
import 'katex/contrib/mhchem';
import { describe, expect, it } from 'vitest';
import { aLatex, aLatexEditor, aLineal, atajoLatex, deLatex, textoPlano } from '../latex';
import { aLectura } from '../lectura';
import {
  anterior,
  cambiarOpciones,
  crearPlantilla,
  editarTexto,
  FICHA,
  insertarPlantilla,
  insertarTexto,
  LIMITES_EDITOR,
  nuevaRanura,
  siguiente,
  sinIds,
  ubicaciones,
  validar,
  type Plantilla,
  type Ranura,
} from '../modelo';
import { deserializarMensaje, insertarMarca, marca, partesDelMensaje, serializarMensaje, sincronizar } from '../mensaje';
import { alternarFavorito, buscarTeclas, categoriaInicial, disciplinaDeTexto, registrarReciente, TECLAS } from '../teclado';

/** Inserta una plantilla en la raíz vacía. */
function conPlantilla(p: Plantilla): Ranura {
  const raiz = nuevaRanura();
  const res = insertarPlantilla(raiz, raiz.id, 0, 0, p);
  if (!res.ok) throw new Error(res.mensaje);
  return res.edicion.raiz;
}

/** Escribe `texto` en la ranura de rol `rol` de la primera plantilla que la tenga. */
function escribir(raiz: Ranura, rol: string, texto: string): Ranura {
  const u = ubicaciones(raiz).find((x) => x.ranura.rol === rol);
  if (!u) throw new Error(`sin ranura ${rol}`);
  return editarTexto(raiz, u.ranura.id, texto, texto.length).raiz;
}

/** Rellena todas las ranuras vacías con «a» (para probar ida y vuelta). */
function rellenar(raiz: Ranura): Ranura {
  let r = raiz;
  for (const u of ubicaciones(raiz)) if (u.plantilla && u.ranura.texto === '') r = editarTexto(r, u.ranura.id, 'a', 1).raiz;
  return r;
}

const dibujar = (latex: string, editor = false) =>
  katex.renderToString(latex, { throwOnError: true, strict: 'ignore', trust: editor ? (c) => c.command === '\\htmlData' : false, maxExpand: 1000, maxSize: 10 });

describe('editor científico: plantillas sin LaTeX', () => {
  it('escribe una integral triple y cambia sus límites después de insertarla (casos 1 y 2)', () => {
    let r = conPlantilla(crearPlantilla('integral', { clase: 'definida', orden: 3 }));
    for (const [rol, v] of [['inferior-0', '0'], ['superior-0', '1'], ['inferior-1', '0'], ['superior-1', '2'], ['inferior-2', '0'], ['superior-2', '3'], ['integrando', 'xyz']] as const) r = escribir(r, rol, v);
    expect(validar(r).ok).toBe(true);
    expect(aLatex(r)).toBe('\\int_{0}^{1}\\int_{0}^{2}\\int_{0}^{3}{xyz}\\,\\mathrm{d}{z}\\,\\mathrm{d}{y}\\,\\mathrm{d}{x}');
    r = escribir(r, 'superior-0', 'π');
    expect(aLatex(r)).toContain('\\int_{0}^{\\pi}');
    expect(aLectura(r)).toBe('integral triple de 0 a pi, de 0 a 2, de 0 a 3, de xyz, respecto de z, luego y, luego x');
  });

  it('construye una matriz, la amplía sin perder celdas y edita una celda (caso 4)', () => {
    let r = conPlantilla(crearPlantilla('matriz', { filas: 2, columnas: 2 }));
    r = escribir(r, 'c-1-1', '1');
    r = escribir(r, 'c-2-2', '4');
    const m = ubicaciones(r).find((u) => u.plantilla?.tipo === 'matriz')!.plantilla!;
    r = cambiarOpciones(r, m.id, { filas: 3, columnas: 3, delimitador: 'b' });
    r = escribir(r, 'c-3-3', '9');
    expect(aLatex(r)).toBe('\\begin{bmatrix}1 &  &  \\\\  & 4 &  \\\\  &  & 9\\end{bmatrix}');
    // Reducir y volver a ampliar no inventa contenido: las celdas que quedan conservan el suyo.
    r = cambiarOpciones(r, m.id, { filas: 2, columnas: 2 });
    expect(aLatex(r)).toBe('\\begin{bmatrix}1 &  \\\\  & 4\\end{bmatrix}');
  });

  it('valida casillas obligatorias, límites de anidación y longitud', () => {
    const r = conPlantilla(crearPlantilla('fraccion'));
    const v = validar(r);
    expect(v.ok).toBe(false);
    expect(v.ok ? '' : v.mensaje).toBe('Falta completar: numerador (fracción).');
    expect(validar(nuevaRanura()).ok).toBe(false);
    // Nueve fracciones anidadas: la novena se rechaza.
    let raiz = nuevaRanura();
    let id = raiz.id;
    for (let k = 0; k < LIMITES_EDITOR.profundidad; k += 1) {
      const res = insertarPlantilla(raiz, id, 0, 0, crearPlantilla('fraccion'));
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      raiz = res.edicion.raiz;
      id = res.edicion.activa;
    }
    expect(insertarPlantilla(raiz, id, 0, 0, crearPlantilla('fraccion')).ok).toBe(false);
    const r2 = nuevaRanura();
    expect(editarTexto(r2, r2.id, 'x'.repeat(500), 500).raiz.texto).toHaveLength(LIMITES_EDITOR.textoRanura);
  });

  it('inserta un operador en el cursor sin reemplazar la expresión (especificación 26)', () => {
    const r = nuevaRanura('raiz', '2x7');
    const e = insertarTexto(r, r.id, 2, 2, '+');
    expect(e.raiz.texto).toBe('2x+7');
    expect(e.cursor).toBe(3);
  });

  it('envuelve la selección: «x+1» seleccionado y fracción → (x+1)/□, con el cursor en el denominador', () => {
    const r = nuevaRanura('raiz', 'x+1');
    const res = insertarPlantilla(r, r.id, 0, 3, crearPlantilla('fraccion'));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const u = ubicaciones(res.edicion.raiz);
    expect(u.find((x) => x.ranura.rol === 'numerador')!.ranura.texto).toBe('x+1');
    expect(u.find((x) => x.ranura.id === res.edicion.activa)!.ranura.rol).toBe('denominador');
  });

  it('«^» y «_» crean potencia y subíndice; pegar «x^2+y_(n+1)» conserva la estructura', () => {
    const r = nuevaRanura();
    const e = editarTexto(r, r.id, 'x^', 2);
    expect(e.raiz.texto).toBe(`x${FICHA}`);
    expect(ubicaciones(e.raiz).find((u) => u.ranura.id === e.activa)!.ranura.rol).toBe('exponente');
    const pegado = editarTexto(r, r.id, 'x^2+y_(n+1)', 11);
    expect(aLatex(pegado.raiz)).toBe('x^{2}+y_{n+1}');
    expect(pegado.cursor).toBe(pegado.raiz.texto.length);
  });

  it('borrar una ficha quita su plantilla; las fichas pegadas se descartan', () => {
    let r = nuevaRanura();
    for (const tipo of ['fraccion', 'raiz'] as const) {
      const res = insertarPlantilla(r, r.id, r.texto.length, r.texto.length, crearPlantilla(tipo));
      if (!res.ok) throw new Error(res.mensaje);
      r = res.edicion.raiz;
    }
    expect(r.texto).toBe(FICHA + FICHA);
    // Retroceso con el cursor tras la primera ficha: se va la fracción, queda la raíz.
    const sinPrimera = editarTexto(r, r.id, FICHA, 0).raiz;
    expect(sinPrimera.hijos.map((h) => h.tipo)).toEqual(['raiz']);
    const pegada = editarTexto(r, r.id, `${FICHA}${FICHA}${FICHA}z`, 4).raiz;
    expect(pegada.texto).toBe(`${FICHA}${FICHA}z`);
    expect(pegada.hijos).toHaveLength(2);
  });

  it('atajos LaTeX: «\\alpha » da α y «\\frac » una fracción', () => {
    const r = nuevaRanura();
    expect(editarTexto(r, r.id, '2\\alpha ', 8, atajoLatex).raiz.texto).toBe('2α');
    const f = editarTexto(r, r.id, '\\frac ', 6, atajoLatex);
    expect(f.raiz.hijos[0]?.tipo).toBe('fraccion');
  });

  it('Tab recorre las casillas y vuelve tras la plantilla; al final sale del campo', () => {
    let r = nuevaRanura('raiz', 'a');
    const res = insertarPlantilla(r, r.id, 1, 1, crearPlantilla('fraccion'));
    if (!res.ok) throw new Error(res.mensaje);
    r = res.edicion.raiz;
    const [num, den] = ubicaciones(r).filter((u) => u.plantilla).map((u) => u.ranura.id);
    expect(siguiente(r, r.id, 0)).toEqual({ activa: num, cursor: 0 });
    expect(siguiente(r, num!, 0)).toEqual({ activa: den, cursor: 0 });
    expect(siguiente(r, den!, 0)).toEqual({ activa: r.id, cursor: 2 });
    expect(siguiente(r, r.id, 2)).toBeNull();
    expect(anterior(r, r.id, 2)).toEqual({ activa: den, cursor: 0 });
    expect(anterior(r, num!, 0)).toEqual({ activa: r.id, cursor: 1 });
  });
});

describe('editor científico: LaTeX de ida y vuelta (especificación 27)', () => {
  const conPlantillas = TECLAS.filter((t) => 'plantilla' in t.accion);

  it.each(conPlantillas.map((t) => [t.nombre, t] as const))('%s: aLatex → deLatex → aLatex no pierde nada', (_, t) => {
    if (!('plantilla' in t.accion)) return;
    const a = t.accion;
    let r = nuevaRanura('raiz', a.antes ?? '');
    const res = insertarPlantilla(r, r.id, r.texto.length, r.texto.length, crearPlantilla(a.plantilla, a.op, a.valores));
    if (!res.ok) throw new Error(res.mensaje);
    r = rellenar(res.edicion.raiz);
    const latex = aLatex(r);
    const vuelta = deLatex(latex);
    expect(aLatex(vuelta)).toBe(latex);
    expect(sinIds(vuelta)).toEqual(sinIds(r));
    // KaTeX dibuja la forma final y la del editor (con sus marcas de ranura).
    expect(() => dibujar(latex)).not.toThrow();
    expect(() => dibujar(aLatexEditor(r, r.id), true)).not.toThrow();
  });

  it('anidación: una fracción en el integrando dentro de una celda de matriz', () => {
    let r = conPlantilla(crearPlantilla('matriz', { filas: 1, columnas: 2 }));
    const celda = ubicaciones(r).find((u) => u.ranura.rol === 'c-1-1')!.ranura.id;
    let res = insertarPlantilla(r, celda, 0, 0, crearPlantilla('integral', { clase: 'definida' }));
    if (!res.ok) throw new Error(res.mensaje);
    r = res.edicion.raiz;
    const integrando = ubicaciones(r).find((u) => u.ranura.rol === 'integrando')!.ranura.id;
    res = insertarPlantilla(r, integrando, 0, 0, crearPlantilla('fraccion'));
    if (!res.ok) throw new Error(res.mensaje);
    r = rellenar(res.edicion.raiz);
    const latex = aLatex(r);
    expect(latex).toBe('\\begin{pmatrix}\\int_{a}^{a}{\\frac{a}{a}}\\,\\mathrm{d}{x} & a\\end{pmatrix}');
    expect(aLatex(deLatex(latex))).toBe(latex);
  });

  it('entiende el LaTeX que escribe una persona', () => {
    expect(aLatex(deLatex('\\int_0^1 x^2\\,dx'))).toBe('\\int_{0}^{1}{x^{2}}\\,\\mathrm{d}{x}');
    expect(deLatex('\\frac{dy}{dx}').hijos[0]?.tipo).toBe('derivada');
    expect(aLatex(deLatex('\\lim_{x\\to 0} \\frac{\\sin x}{x} + 1'))).toBe('\\lim_{x \\to 0}{\\frac{\\sin x}{x}}+1');
    expect(aLatex(deLatex('\\sum_{k=1}^{n} k^2'))).toBe('\\sum_{k=1}^{n}{k^{2}}');
    expect(deLatex('$\\begin{cases}x+y=1\\\\x-y=3\\end{cases}$').hijos[0]?.tipo).toBe('sistema');
    expect(deLatex('\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}').hijos[0]?.op).toEqual({ filas: 2, columnas: 2, delimitador: 'p' });
    expect(aLatex(deLatex('90° + \\alpha'))).toBe('90^{\\circ}+\\alpha');
    expect(aLatex(deLatex('\\sen x + \\mathbb{R}'))).toBe('\\operatorname{sen}x+\\mathbb{R}');
  });

  it('conserva lo que no reconoce como LaTeX sin tocar', () => {
    const r = deLatex('\\overbrace{a+b}^{n} = \\binom{n}{k}');
    expect(r.hijos.filter((h) => h.tipo === 'latex').map((h) => h.op.fuente)).toEqual(['\\overbrace{a+b}', '\\binom{n}{k}']);
    expect(aLatex(r)).toBe('\\overbrace{a+b}^{n}=\\binom{n}{k}');
  });

  it('escapa lo que escribe la persona: ningún texto se vuelve un comando', () => {
    const r = nuevaRanura('raiz', '\\htmlData{x=1}{y} $5 & 50% #');
    const latex = aLatex(r);
    expect(latex).not.toMatch(/\\htmlData/);
    expect(latex).toBe('\\backslash htmlData\\{x=1\\}\\{y\\}\\$5\\&50\\%\\#');
    expect(() => dibujar(latex)).not.toThrow();
    // El LaTeX en bruto pierde los comandos de marcas, enlaces e imágenes.
    expect(aLatex(deLatex('\\href{https://x.y}{a}'))).not.toMatch(/\\href/);
  });

  it('potencias seguidas y grados no producen dobles exponentes', () => {
    const base = nuevaRanura();
    const e = editarTexto(base, base.id, 'x^2^3', 5);
    expect(() => dibujar(aLatex(e.raiz))).not.toThrow();
    const g = editarTexto(base, base.id, 'x^2°', 4);
    expect(() => dibujar(aLatex(g.raiz))).not.toThrow();
  });

  it('forma lineal y texto plano para listas', () => {
    expect(aLineal(deLatex('\\int_{0}^{1}{x^{2}}\\,\\mathrm{d}{x}'))).toBe('∫_0^1 x^2 dx');
    expect(textoPlano('Calcula \\(\\frac{1}{2}\\) y \\(\\sqrt{x+1}\\)')).toBe('Calcula 1/2 y √(x+1)');
    expect(textoPlano('Resuelve \\(\\int_{0')).toBe('Resuelve …');
  });
});

describe('mensaje compuesto (especificación 25, caso 3)', () => {
  it('combina texto y dos expresiones, y se envía con LaTeX', () => {
    const integral = deLatex('\\int_{0}^{1}{x}\\,\\mathrm{d}{x}');
    const raiz = deLatex('\\sqrt{2}');
    let t = insertarMarca('Compara  con', 8, 8, 1);
    t = insertarMarca(t.texto, t.texto.length, t.texto.length, 2);
    const expresiones = new Map([
      [1, integral],
      [2, raiz],
    ]);
    // Al final del texto queda un espacio detrás de la marca, para seguir escribiendo.
    expect(t.texto).toBe(`Compara ${marca(1)} con ${marca(2)} `);
    expect(t.cursor).toBe(t.texto.length);
    expect(partesDelMensaje(t.texto)).toEqual([
      { t: 'texto', v: 'Compara ' },
      { t: 'expresion', n: 1 },
      { t: 'texto', v: ' con ' },
      { t: 'expresion', n: 2 },
      { t: 'texto', v: ' ' },
    ]);
    const enviado = serializarMensaje(t.texto, expresiones);
    expect(enviado).toBe('Compara \\(\\int_{0}^{1}{x}\\,\\mathrm{d}{x}\\) con \\(\\sqrt{2}\\) ');
    const vuelta = deserializarMensaje(enviado);
    expect(serializarMensaje(vuelta.texto, vuelta.expresiones)).toBe(enviado);
  });

  it('una marca borrada quita su expresión y una marca pegada dos veces se queda una', () => {
    const e = new Map([
      [1, deLatex('x')],
      [2, deLatex('y')],
    ]);
    const s = sincronizar(`a ${marca(1)} b ${marca(1)} ${marca(3)}`, e);
    expect(s.texto).toBe(`a ${marca(1)} b  `);
    expect([...s.expresiones.keys()]).toEqual([1]);
  });
});

describe('teclado científico (especificación 26)', () => {
  it('busca por nombre o significado, sin tildes', () => {
    expect(buscarTeclas('integral triple').map((t) => t.nombre)).toContain('Integral triple');
    expect(buscarTeclas('pertenece')[0]?.etiqueta).toBe('∈');
    expect(buscarTeclas('alfa')[0]?.etiqueta).toBe('α');
    expect(buscarTeclas('limite')[0]?.nombre).toBe('Límite');
    expect(buscarTeclas('flujo').map((t) => t.nombre)).toContain('Integral de superficie');
    expect(buscarTeclas('infinito')).toHaveLength(1);
  });

  it('el contexto elige la categoría inicial sin ocultar ninguna', () => {
    expect(categoriaInicial({ plantillaActiva: 'quimica', nivel: 'PRIMARIA' })).toBe('quimica');
    expect(categoriaInicial({ disciplina: disciplinaDeTexto('Integrales dobles en coordenadas polares') })).toBe('calculo');
    expect(categoriaInicial({ nivel: 'SECUNDARIA' })).toBe('algebra');
    expect(categoriaInicial({ preferida: 'griego', nivel: 'UNIVERSITARIO' })).toBe('griego');
    expect(categoriaInicial({})).toBe('basico');
    // Secundaria y matrices: la tecla está disponible igual que para cualquier nivel.
    expect(TECLAS.some((t) => t.id === 'matrices:matriz')).toBe(true);
  });

  it('recientes y favoritos', () => {
    expect(registrarReciente(['a', 'b', 'c'], 'b', 3)).toEqual(['b', 'a', 'c']);
    expect(alternarFavorito(['a'], 'b')).toEqual(['a', 'b']);
    expect(alternarFavorito(['a', 'b'], 'a')).toEqual(['b']);
  });
});
