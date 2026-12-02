/**
 * Analizador de Markdown de las respuestas del Tutor (lógica pura, sin DOM). Reconoce lo que escriben los modelos:
 * párrafos con saltos de línea, títulos, listas con viñetas o numeradas, citas, tablas, bloques de código, separadores,
 * **negrita**, *cursiva*, `código`, fórmulas en línea ($…$, \(…\)) y en bloque ($$…$$, \[…\]) y marcadores de cita
 * [n] o [[cn]]. Nunca produce HTML: devuelve una estructura que la vista dibuja con nodos de React (y KaTeX en modo
 * seguro para las fórmulas). Lo que no se reconoce queda como texto, sin perder nada.
 */
export type EnLinea =
  | { t: 'texto'; v: string }
  | { t: 'negrita'; h: EnLinea[] }
  | { t: 'cursiva'; h: EnLinea[] }
  | { t: 'codigo'; v: string }
  | { t: 'formula'; v: string }
  | { t: 'cita'; n: number }
  | { t: 'salto' };

export type BloqueMd =
  | { t: 'parrafo'; h: EnLinea[] }
  | { t: 'titulo'; nivel: number; h: EnLinea[] }
  | { t: 'lista'; ordenada: boolean; inicio: number; items: EnLinea[][] }
  | { t: 'formula'; v: string }
  | { t: 'codigo'; v: string; lenguaje: string }
  | { t: 'cita-bloque'; h: EnLinea[] }
  | { t: 'tabla'; cabecera: EnLinea[][]; filas: EnLinea[][][] }
  | { t: 'separador' };

/* --------------------------------------------------------------- en línea */

// Orden de prioridad: las fórmulas y el código primero, para que un * o un _ dentro de ellos no se lea como énfasis.
const PATRON = new RegExp(
  [
    String.raw`\$\$([^$]+?)\$\$`, // 1 fórmula en bloque escrita en línea
    String.raw`\\\(([\s\S]+?)\\\)`, // 2 \( … \)
    String.raw`\$(?![\s$])([^$\n]+?)(?<![\s\\])\$(?!\d)`, // 3 $ … $ (no un precio: «$5 y $10»)
    '`([^`\\n]+)`', // 4 código
    String.raw`\*\*\*(?!\s)([^\n]+?)(?<!\s)\*\*\*`, // 5 negrita y cursiva
    String.raw`\*\*(?!\s)([^\n]+?)(?<!\s)\*\*`, // 6 negrita
    String.raw`(?<![\w])__(?!\s)([^\n]+?)(?<!\s)__(?![\w])`, // 7 negrita con guiones bajos
    String.raw`\*(?![\s*])([^*\n]+?)(?<![\s*])\*`, // 8 cursiva
    String.raw`(?<![\w\\])_(?![\s_])([^_\n]+?)(?<![\s_])_(?![\w])`, // 9 cursiva con guion bajo
    String.raw`\[\[c(\d{1,2})\]\]`, // 10 cita [[c1]]
    String.raw`\[(\d{1,2})\]`, // 11 cita [1]
  ].join('|'),
  'g',
);

export function enLinea(texto: string): EnLinea[] {
  const salida: EnLinea[] = [];
  const empujarTexto = (v: string) => {
    if (!v) return;
    const ultimo = salida.at(-1);
    if (ultimo?.t === 'texto') ultimo.v += v;
    else salida.push({ t: 'texto', v });
  };
  let desde = 0;
  for (const m of texto.matchAll(PATRON)) {
    empujarTexto(texto.slice(desde, m.index));
    desde = m.index + m[0].length;
    if (m[1] !== undefined) salida.push({ t: 'formula', v: m[1].trim() });
    else if (m[2] !== undefined) salida.push({ t: 'formula', v: m[2].trim() });
    else if (m[3] !== undefined) salida.push({ t: 'formula', v: m[3].trim() });
    else if (m[4] !== undefined) salida.push({ t: 'codigo', v: m[4] });
    else if (m[5] !== undefined) salida.push({ t: 'negrita', h: [{ t: 'cursiva', h: enLinea(m[5]) }] });
    else if (m[6] !== undefined) salida.push({ t: 'negrita', h: enLinea(m[6]) });
    else if (m[7] !== undefined) salida.push({ t: 'negrita', h: enLinea(m[7]) });
    else if (m[8] !== undefined) salida.push({ t: 'cursiva', h: enLinea(m[8]) });
    else if (m[9] !== undefined) salida.push({ t: 'cursiva', h: enLinea(m[9]) });
    else if (m[10] !== undefined) salida.push({ t: 'cita', n: Number(m[10]) });
    else if (m[11] !== undefined) salida.push({ t: 'cita', n: Number(m[11]) });
  }
  empujarTexto(texto.slice(desde));
  return salida;
}

/** Varias líneas de un mismo párrafo: cada salto se conserva (los modelos escriben un paso o una ecuación por línea). */
function lineasEnLinea(lineas: readonly string[]): EnLinea[] {
  const salida: EnLinea[] = [];
  lineas.forEach((l, k) => {
    if (k > 0) salida.push({ t: 'salto' });
    salida.push(...enLinea(l.trim()));
  });
  return salida;
}

/* ---------------------------------------------------------------- bloques */

const RE_TITULO = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const RE_VINETA = /^\s*(?:[-*+•])\s+(.*)$/;
const RE_NUMERO = /^\s*(\d{1,3})[.)]\s+(.*)$/;
const RE_SEPARADOR = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const RE_CITA = /^\s{0,3}>\s?(.*)$/;
const RE_FILA = /^\s*\|.*\|\s*$/;
const RE_ALINEACION = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const celdas = (l: string) =>
  l
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => enLinea(c.trim()));

export function analizarMarkdown(texto: string): BloqueMd[] {
  const lineas = texto.replace(/\r\n?/g, '\n').split('\n');
  const bloques: BloqueMd[] = [];
  let parrafo: string[] = [];
  const cerrarParrafo = () => {
    if (parrafo.length) bloques.push({ t: 'parrafo', h: lineasEnLinea(parrafo) });
    parrafo = [];
  };

  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i]!;
    const limpia = linea.trim();

    if (!limpia) {
      cerrarParrafo();
      continue;
    }
    // Código cercado
    const cerco = /^\s*(```|~~~)\s*([\w+-]*)\s*$/.exec(linea);
    if (cerco) {
      cerrarParrafo();
      const cuerpo: string[] = [];
      i++;
      while (i < lineas.length && !new RegExp(`^\\s*${cerco[1]}\\s*$`).test(lineas[i]!)) cuerpo.push(lineas[i++]!);
      bloques.push({ t: 'codigo', v: cuerpo.join('\n'), lenguaje: cerco[2] ?? '' });
      continue;
    }
    // Fórmula en bloque: $$ … $$ o \[ … \] (en una o varias líneas)
    const apertura = limpia.startsWith('$$') ? '$$' : limpia.startsWith('\\[') ? '\\[' : null;
    if (apertura) {
      const cierre = apertura === '$$' ? '$$' : '\\]';
      let resto = limpia.slice(2);
      const cuerpo: string[] = [];
      let fin = resto.indexOf(cierre);
      while (fin === -1 && i + 1 < lineas.length) {
        cuerpo.push(resto);
        resto = lineas[++i]!.trim();
        fin = resto.indexOf(cierre);
      }
      if (fin !== -1) {
        cerrarParrafo();
        cuerpo.push(resto.slice(0, fin));
        const formula = cuerpo.join('\n').trim();
        if (formula) bloques.push({ t: 'formula', v: formula });
        const despues = resto.slice(fin + cierre.length).trim();
        if (despues) parrafo.push(despues);
        continue;
      }
      // Sin cierre: se deja como texto.
      parrafo.push(linea);
      continue;
    }
    const titulo = RE_TITULO.exec(linea);
    if (titulo) {
      cerrarParrafo();
      bloques.push({ t: 'titulo', nivel: titulo[1]!.length, h: enLinea(titulo[2]!) });
      continue;
    }
    if (RE_SEPARADOR.test(linea)) {
      cerrarParrafo();
      bloques.push({ t: 'separador' });
      continue;
    }
    // Tabla: fila de cabecera seguida de la fila de alineación
    if (RE_FILA.test(linea) && i + 1 < lineas.length && RE_ALINEACION.test(lineas[i + 1]!)) {
      cerrarParrafo();
      const cabecera = celdas(linea);
      const filas: EnLinea[][][] = [];
      i += 2;
      while (i < lineas.length && RE_FILA.test(lineas[i]!)) filas.push(celdas(lineas[i++]!));
      i--;
      bloques.push({ t: 'tabla', cabecera, filas });
      continue;
    }
    const cita = RE_CITA.exec(linea);
    if (cita) {
      cerrarParrafo();
      const cuerpo = [cita[1]!];
      while (i + 1 < lineas.length && RE_CITA.test(lineas[i + 1]!)) cuerpo.push(RE_CITA.exec(lineas[++i]!)![1]!);
      bloques.push({ t: 'cita-bloque', h: lineasEnLinea(cuerpo) });
      continue;
    }
    const vineta = RE_VINETA.exec(linea);
    const numero = RE_NUMERO.exec(linea);
    if (vineta || numero) {
      cerrarParrafo();
      const ordenada = !!numero && !vineta;
      const items: string[][] = [[(ordenada ? numero![2] : vineta![1])!]];
      const inicio = ordenada ? Number(numero![1]) : 1;
      // Ítems siguientes del mismo tipo (o anidados, que se aplanan) y líneas de continuación con sangría.
      while (i + 1 < lineas.length) {
        const sig = lineas[i + 1]!;
        if (!sig.trim()) {
          const despues = lineas[i + 2];
          if (despues !== undefined && (ordenada ? RE_NUMERO : RE_VINETA).test(despues)) {
            i++;
            continue;
          }
          break;
        }
        const v = RE_VINETA.exec(sig);
        const n = RE_NUMERO.exec(sig);
        if ((ordenada && n) || (!ordenada && v) || ((v || n) && /^\s{2,}/.test(sig))) {
          items.push([(n && (ordenada || !v) ? n[2] : v![1])!]);
          i++;
        } else if (/^\s{2,}\S/.test(sig) && !RE_TITULO.test(sig)) {
          items.at(-1)!.push(sig.trim());
          i++;
        } else break;
      }
      bloques.push({ t: 'lista', ordenada, inicio, items: items.map(lineasEnLinea) });
      continue;
    }
    parrafo.push(linea);
  }
  cerrarParrafo();
  return bloques;
}

/** Texto plano de una línea analizada (para resúmenes, lectores y búsquedas). */
export function textoPlano(h: readonly EnLinea[]): string {
  return h
    .map((x) => (x.t === 'texto' || x.t === 'codigo' || x.t === 'formula' ? x.v : x.t === 'salto' ? '\n' : x.t === 'cita' ? `[${x.n}]` : textoPlano(x.h)))
    .join('');
}
