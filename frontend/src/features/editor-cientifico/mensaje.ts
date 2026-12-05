import { aLatex, deLatex } from './latex';
import { LIMITES_EDITOR, type Ranura } from './modelo';

/**
 * Mensaje compuesto (especificación 25): el campo del Tutor sigue siendo un `<textarea>` y cada expresión ocupa en él un
 * carácter MARCA (①, ②…). Se escribe texto antes, entre y después; borrar la marca quita la expresión. Al enviar, cada
 * marca pasa a `\(LaTeX\)`, que el Tutor lee y que la conversación dibuja con KaTeX; `deLatex` recupera la estructura.
 */
export const MAX_EXPRESIONES = 10;
const PRIMERA = 0x2460; // ①
export const marca = (n: number) => String.fromCodePoint(PRIMERA + n - 1);
export const numeroDeMarca = (ch: string) => {
  const cp = ch.codePointAt(0) ?? 0;
  return cp >= PRIMERA && cp < PRIMERA + MAX_EXPRESIONES && ch.length === 1 ? cp - PRIMERA + 1 : null;
};
const MARCAS = new RegExp(`[${marca(1)}-${marca(MAX_EXPRESIONES)}]`, 'gu');

export type Expresiones = ReadonlyMap<number, Ranura>;

/**
 * Mantiene coherentes el texto y las expresiones: una marca sin expresión o repetida (pegada dos veces) se quita, y una
 * expresión cuya marca se borró deja de enviarse.
 */
export function sincronizar(texto: string, expresiones: Expresiones): { texto: string; expresiones: Map<number, Ranura> } {
  const vistas = new Set<number>();
  const limpio = texto.replace(MARCAS, (m) => {
    const n = numeroDeMarca(m);
    if (n === null || !expresiones.has(n) || vistas.has(n)) return '';
    vistas.add(n);
    return m;
  });
  return { texto: limpio, expresiones: new Map([...expresiones].filter(([n]) => vistas.has(n))) };
}

/** Primer número libre, o null si ya hay diez expresiones. */
export function numeroLibre(expresiones: Expresiones): number | null {
  for (let n = 1; n <= MAX_EXPRESIONES; n += 1) if (!expresiones.has(n)) return n;
  return null;
}

/** Inserta la marca en el cursor (o en lugar de la selección) y devuelve el cursor tras ella. */
export function insertarMarca(texto: string, inicio: number, fin: number, n: number): { texto: string; cursor: number } {
  const a = Math.max(0, Math.min(inicio, texto.length));
  const b = Math.max(a, Math.min(fin, texto.length));
  const antes = texto.slice(0, a);
  const despues = texto.slice(b);
  // Un espacio a cada lado si hace falta, para que la fórmula no quede pegada a una palabra. Al final del texto también va
  // uno detrás: lo normal es seguir escribiendo («Calcula ① y luego…»).
  const izq = antes && !/\s$/.test(antes) ? ' ' : '';
  const der = !/^\s/.test(despues) ? ' ' : '';
  const nuevo = `${antes}${izq}${marca(n)}${der}${despues}`;
  return { texto: nuevo, cursor: antes.length + izq.length + 1 + der.length };
}

export type Parte = { t: 'texto'; v: string } | { t: 'expresion'; n: number };

/** Partes del mensaje en orden, para la vista previa. */
export function partesDelMensaje(texto: string): Parte[] {
  const partes: Parte[] = [];
  let buffer = '';
  for (const ch of texto) {
    const n = numeroDeMarca(ch);
    if (n === null) {
      buffer += ch;
      continue;
    }
    if (buffer) partes.push({ t: 'texto', v: buffer });
    buffer = '';
    partes.push({ t: 'expresion', n });
  }
  if (buffer) partes.push({ t: 'texto', v: buffer });
  return partes;
}

/** Texto que se envía: cada marca como `\(…\)`. */
export function serializarMensaje(texto: string, expresiones: Expresiones): string {
  return texto.replace(MARCAS, (m) => {
    const r = expresiones.get(numeroDeMarca(m) ?? 0);
    return r ? `\\(${aLatex(r)}\\)` : '';
  });
}

/**
 * El camino inverso: un texto con `\(…\)` (una pregunta preparada, un reintento) vuelve a tener marcas y expresiones
 * editables. Las fórmulas que no caben (más de diez o demasiado largas) se quedan como texto.
 */
export function deserializarMensaje(texto: string, existentes: Expresiones = new Map()): { texto: string; expresiones: Map<number, Ranura> } {
  const expresiones = new Map(existentes);
  const nuevo = texto.replace(/\\\(([\s\S]+?)\\\)/g, (todo, f: string) => {
    const n = numeroLibre(expresiones);
    if (n === null || f.length > LIMITES_EDITOR.latex) return todo;
    expresiones.set(n, deLatex(f));
    return marca(n);
  });
  return { texto: nuevo, expresiones };
}
