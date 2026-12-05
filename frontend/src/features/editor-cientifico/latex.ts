import { crearPlantilla, FICHA, nuevaRanura, type Delimitador, type Opciones, type Plantilla, type Ranura, type TipoPlantilla } from './modelo';

/**
 * LaTeX del editor científico. Tres formas de la misma expresión:
 * - `aLatex`: la que viaja (mensaje al Tutor, bloque de la pizarra). Determinista y con grupos explícitos
 *   (`\int_{0}^{1}{x^{2}}\,\mathrm{d}{x}`), de modo que `deLatex(aLatex(e))` reconstruye la misma estructura.
 * - `aLatexEditor`: la que se dibuja mientras se edita, con cada ranura marcada (`\htmlData{ranura=…}`) para elegirla
 *   con el puntero y resaltar la activa. Solo se dibuja con `trust` limitado a `\htmlData`.
 * - `aLineal`: texto plano compacto («∫_0^1 x^2 dx») para listas y títulos que no dibujan fórmulas.
 * `deLatex` también entiende el LaTeX que escribe una persona; lo que no reconoce se conserva como plantilla «latex».
 */

/** Carácter que se ve en la casilla ↔ comando LaTeX. El primero de cada carácter es el que se escribe. */
export const SIMBOLOS: ReadonlyArray<readonly [string, string]> = [
  ['α', '\\alpha'], ['β', '\\beta'], ['γ', '\\gamma'], ['δ', '\\delta'], ['ε', '\\varepsilon'], ['ζ', '\\zeta'], ['η', '\\eta'], ['θ', '\\theta'],
  ['ι', '\\iota'], ['κ', '\\kappa'], ['λ', '\\lambda'], ['μ', '\\mu'], ['ν', '\\nu'], ['ξ', '\\xi'], ['π', '\\pi'], ['ρ', '\\rho'], ['σ', '\\sigma'],
  ['τ', '\\tau'], ['υ', '\\upsilon'], ['φ', '\\varphi'], ['χ', '\\chi'], ['ψ', '\\psi'], ['ω', '\\omega'],
  ['Γ', '\\Gamma'], ['Δ', '\\Delta'], ['Θ', '\\Theta'], ['Λ', '\\Lambda'], ['Ξ', '\\Xi'], ['Π', '\\Pi'], ['Σ', '\\Sigma'], ['Φ', '\\Phi'], ['Ψ', '\\Psi'], ['Ω', '\\Omega'],
  ['·', '\\cdot'], ['×', '\\times'], ['÷', '\\div'], ['±', '\\pm'], ['∓', '\\mp'], ['∘', '\\circ'], ['∗', '\\ast'], ['⊗', '\\otimes'],
  ['≤', '\\le'], ['≥', '\\ge'], ['≠', '\\ne'], ['≈', '\\approx'], ['≡', '\\equiv'], ['∝', '\\propto'], ['∼', '\\sim'], ['≅', '\\cong'], ['≪', '\\ll'], ['≫', '\\gg'],
  ['→', '\\to'], ['←', '\\leftarrow'], ['↔', '\\leftrightarrow'], ['⇒', '\\Rightarrow'], ['⇐', '\\Leftarrow'], ['⇔', '\\Leftrightarrow'], ['↦', '\\mapsto'],
  ['↑', '\\uparrow'], ['↓', '\\downarrow'], ['⇌', '\\rightleftharpoons'],
  ['∈', '\\in'], ['∉', '\\notin'], ['∋', '\\ni'], ['⊂', '\\subset'], ['⊆', '\\subseteq'], ['⊃', '\\supset'], ['⊇', '\\supseteq'], ['∪', '\\cup'], ['∩', '\\cap'],
  ['∖', '\\setminus'], ['∅', '\\emptyset'], ['∀', '\\forall'], ['∃', '\\exists'], ['∄', '\\nexists'], ['¬', '\\neg'], ['∧', '\\land'], ['∨', '\\lor'], ['⊕', '\\oplus'],
  ['⊤', '\\top'], ['⊥', '\\bot'], ['∴', '\\therefore'], ['∵', '\\because'],
  ['ℕ', '\\mathbb{N}'], ['ℤ', '\\mathbb{Z}'], ['ℚ', '\\mathbb{Q}'], ['ℝ', '\\mathbb{R}'], ['ℂ', '\\mathbb{C}'],
  ['∞', '\\infty'], ['∂', '\\partial'], ['∇', '\\nabla'], ['∠', '\\angle'], ['△', '\\triangle'], ['∥', '\\parallel'], ['⟂', '\\perp'], ['ħ', '\\hbar'], ['ℓ', '\\ell'],
  ['…', '\\ldots'], ['⋯', '\\cdots'], ['⋮', '\\vdots'], ['‖', '\\|'],
];
const A_LATEX = new Map(SIMBOLOS);
const DE_LATEX = new Map<string, string>([
  ...SIMBOLOS.filter(([, l]) => !l.startsWith('\\mathbb')).map(([c, l]) => [l.slice(1), c] as [string, string]),
  ...(
    [
      ['leq', '≤'], ['geq', '≥'], ['neq', '≠'], ['rightarrow', '→'], ['epsilon', 'ε'], ['phi', 'φ'], ['lnot', '¬'], ['wedge', '∧'], ['vee', '∨'],
      ['dots', '…'], ['ldots', '…'], ['lbrace', '{'], ['rbrace', '}'], ['Vert', '‖'], ['lvert', '|'], ['rvert', '|'], ['iff', '⇔'], ['implies', '⇒'],
    ] as Array<[string, string]>
  ),
]);
const MATHBB: Record<string, string> = { N: 'ℕ', Z: 'ℤ', Q: 'ℚ', R: 'ℝ', C: 'ℂ' };

/** Funciones con nombre: se escriben en redonda (`\sin x`). «sen» y «tg», como se usan en el Perú. */
const FUNCIONES_LATEX = ['arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'ln', 'log', 'exp', 'max', 'min', 'det', 'gcd'];
const FUNCIONES_OPERADOR = ['arcsen', 'senh', 'sen', 'tg', 'mcd', 'mcm'];
const FUNCIONES = [...FUNCIONES_LATEX, ...FUNCIONES_OPERADOR].sort((a, b) => b.length - a.length);

const ENTORNO_MATRIZ: Record<Delimitador, string> = { p: 'pmatrix', b: 'bmatrix', v: 'vmatrix', B: 'Bmatrix', V: 'Vmatrix', '': 'matrix' };
const MATRIZ_DE_ENTORNO = new Map(Object.entries(ENTORNO_MATRIZ).map(([d, e]) => [e, d as Delimitador]));
const ACENTO = { vec: '\\vec', hat: '\\hat', bar: '\\overline', dot: '\\dot' } as const;

/** Sin comandos que el editor usa para marcar ranuras ni enlaces o imágenes (se dibujan siempre con `trust: false`). */
export const sanearLatex = (s: string) => s.replace(/\\(html[A-Za-z]*|href|url|includegraphics)(?![A-Za-z])/g, '');
const sanearQuimica = (s: string) => s.replace(/[\\{}$%#&~]/g, '');

/* ================================================================== serialización */

type Modo = { editor: boolean; activa: string | null };

function caracter(ch: string): string {
  const s = A_LATEX.get(ch);
  if (s) return s;
  if (/[A-Za-z0-9]/.test(ch)) return ch;
  switch (ch) {
    case '*':
      return '\\cdot';
    case '−':
      return '-';
    case '′':
      return "'";
    case '{':
      return '\\{';
    case '}':
      return '\\}';
    case '\\':
      return '\\backslash';
    case '$':
    case '%':
    case '&':
    case '#':
    case '_':
      return `\\${ch}`;
    case '~':
      return '\\sim';
    case '"':
      return "''";
    case '^':
      return '\\hat{}';
  }
  if (/[ -~]/.test(ch)) return ch;
  if (/\p{L}|\p{N}/u.test(ch)) return `\\text{${ch}}`;
  return '';
}

function ranuraALatex(r: Ranura, m: Modo): string {
  const chars = [...r.texto];
  let out = '';
  let hijo = 0;
  let previo: 'nada' | 'potencia' | 'subindice' | 'otro' = 'nada';
  const separar = (s: string, sig: string | undefined) => (/\\[A-Za-z]+$/.test(s) && sig && /[A-Za-z]/.test(sig) ? `${s} ` : s);
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]!;
    if (ch === FICHA) {
      const h = r.hijos[hijo];
      hijo += 1;
      if (!h) continue;
      if ((h.tipo === 'potencia' && (previo === 'nada' || previo === 'potencia')) || (h.tipo === 'subindice' && (previo === 'nada' || previo === 'subindice'))) out += '{}';
      out += plantillaALatex(h, m);
      previo = h.tipo === 'potencia' ? 'potencia' : h.tipo === 'subindice' ? 'subindice' : 'otro';
      continue;
    }
    if (ch === ' ') continue;
    if (ch === '°') {
      out += `${previo === 'nada' || previo === 'potencia' ? '{}' : ''}^{\\circ}`;
      previo = 'potencia';
      continue;
    }
    if (/[A-Za-z]/.test(ch)) {
      const resto = chars.slice(i).join('');
      const f = FUNCIONES.find((n) => resto.startsWith(n));
      if (f) {
        const s = FUNCIONES_LATEX.includes(f) ? `\\${f}` : `\\operatorname{${f}}`;
        out += separar(s, chars[i + f.length]);
        i += f.length - 1;
        previo = 'otro';
        continue;
      }
    }
    out += separar(caracter(ch), chars[i + 1]);
    previo = 'otro';
  }
  if (!m.editor) return out;
  return `\\htmlData{ranura=${r.id}${m.activa === r.id ? ',activa=si' : ''}}{${out || '\\square'}}`;
}

function plantillaALatex(p: Plantilla, m: Modo): string {
  const R = (rol: string) => ranuraALatex(p.ranuras.find((s) => s.rol === rol) ?? nuevaRanura(rol), m);
  const n = p.op.orden ?? 1;
  const dif = (rol: string) => `\\,\\mathrm{d}{${R(rol)}}`;
  switch (p.tipo) {
    case 'fraccion':
      return `\\frac{${R('numerador')}}{${R('denominador')}}`;
    case 'potencia':
      return `^{${R('exponente')}}`;
    case 'subindice':
      return `_{${R('indice')}}`;
    case 'raiz':
      return `\\sqrt{${R('radicando')}}`;
    case 'raiz-n':
      return `\\sqrt[${R('indice')}]{${R('radicando')}}`;
    case 'integral': {
      if (p.op.clase === 'linea') return `${p.op.cerrada ? '\\oint' : '\\int'}_{${R('curva')}}{${R('integrando')}}${dif('diferencial')}`;
      if (p.op.clase === 'region') {
        const cmd = n === 3 ? (p.op.cerrada ? '\\oiiint' : '\\iiint') : p.op.cerrada ? '\\oiint' : '\\iint';
        return `${cmd}_{${R('region')}}{${R('integrando')}}${dif('diferencial')}`;
      }
      const variables = Array.from({ length: n }, (_, j) => dif(`variable-${n - 1 - j}`)).join('');
      if (p.op.clase === 'indefinida') return `${['\\int', '\\iint', '\\iiint'][n - 1]}{${R('integrando')}}${variables}`;
      const signos = Array.from({ length: n }, (_, k) => `\\int_{${R(`inferior-${k}`)}}^{${R(`superior-${k}`)}}`).join('');
      return `${signos}{${R('integrando')}}${variables}`;
    }
    case 'limite':
      return `\\lim_{${R('variable')} \\to ${R('tendencia')}}{${R('expresion')}}`;
    case 'derivada':
    case 'parcial': {
      const d = p.tipo === 'derivada' ? '\\mathrm{d}' : '\\partial';
      const f = R('funcion');
      const num = `${d}${n > 1 ? `^{${n}}` : ''}${f ? `{${f}}` : ''}`;
      return `\\frac{${num}}{${d}{${R('variable')}}${n > 1 ? `^{${n}}` : ''}}`;
    }
    case 'sumatoria':
    case 'productoria':
      return `${p.tipo === 'sumatoria' ? '\\sum' : '\\prod'}_{${R('indice')}=${R('inicio')}}^{${R('fin')}}{${R('termino')}}`;
    case 'matriz': {
      const f = p.op.filas ?? 2;
      const c = p.op.columnas ?? 2;
      const env = ENTORNO_MATRIZ[p.op.delimitador ?? 'p'];
      const filas = Array.from({ length: f }, (_, i) => Array.from({ length: c }, (__, j) => R(`c-${i + 1}-${j + 1}`)).join(' & '));
      return `\\begin{${env}}${filas.join(' \\\\ ')}\\end{${env}}`;
    }
    case 'sistema':
      return `\\begin{cases}${Array.from({ length: p.op.filas ?? 2 }, (_, i) => R(`e-${i + 1}`)).join(' \\\\ ')}\\end{cases}`;
    case 'tramos':
      return `\\begin{cases}${Array.from({ length: p.op.filas ?? 2 }, (_, i) => `${R(`v-${i + 1}`)} & \\text{si } ${R(`c-${i + 1}`)}`).join(' \\\\ ')}\\end{cases}`;
    case 'vector': {
      const comps = Array.from({ length: p.op.componentes ?? 3 }, (_, i) => R(`k-${i + 1}`));
      if (p.op.forma === 'fila') return `\\left(${comps.join(',\\, ')}\\right)`;
      if (p.op.forma === 'angular') return `\\left\\langle ${comps.join(',\\, ')}\\right\\rangle`;
      return `\\begin{pmatrix}${comps.join(' \\\\ ')}\\end{pmatrix}`;
    }
    case 'acento':
      return `${ACENTO[p.op.marca ?? 'vec']}{${R('contenido')}}`;
    case 'valor-absoluto':
      return p.op.doble ? `\\left\\|${R('contenido')}\\right\\|` : `\\left|${R('contenido')}\\right|`;
    case 'agrupacion': {
      const c = R('contenido');
      return p.op.signo === '[' ? `\\left[${c}\\right]` : p.op.signo === '{' ? `\\left\\{${c}\\right\\}` : `\\left(${c}\\right)`;
    }
    case 'quimica': {
      const s = p.ranuras[0];
      const f = sanearQuimica(s?.texto ?? '');
      if (!m.editor) return `\\ce{${f}}`;
      return `\\htmlData{ranura=${s?.id ?? ''}${m.activa === s?.id ? ',activa=si' : ''}}{${f ? `\\ce{${f}}` : '\\square'}}`;
    }
    case 'latex': {
      const f = sanearLatex(p.op.fuente ?? '');
      return m.editor ? `\\htmlData{plantilla=${p.id}}{{${f}}}` : f;
    }
  }
}

/** LaTeX que viaja: sin marcas del editor y sin espacios sobrantes. */
export const aLatex = (r: Ranura) => ranuraALatex(r, { editor: false, activa: null }).trim();
/** LaTeX para dibujar mientras se edita: cada ranura marcada y la activa señalada. */
export const aLatexEditor = (r: Ranura, activa: string | null) => ranuraALatex(r, { editor: true, activa });

/* ================================================================== análisis */

type Tok = { t: 'cmd' | 'abre' | 'cierra' | 'sup' | 'sub' | 'amp' | 'fila' | 'car'; v: string; ini: number; fin: number };

export function tokenizar(s: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i]!;
    if (c === '\\') {
      const sig = s[i + 1];
      if (sig === undefined) {
        toks.push({ t: 'car', v: '\\', ini: i, fin: i + 1 });
        i += 1;
      } else if (/[A-Za-z]/.test(sig)) {
        let k = i + 1;
        while (k < s.length && /[A-Za-z]/.test(s[k]!)) k += 1;
        toks.push({ t: 'cmd', v: s.slice(i + 1, k), ini: i, fin: k });
        i = k;
      } else if (sig === '\\') {
        toks.push({ t: 'fila', v: '\\\\', ini: i, fin: i + 2 });
        i += 2;
      } else {
        toks.push({ t: 'cmd', v: sig, ini: i, fin: i + 2 });
        i += 2;
      }
      continue;
    }
    if (/\s/.test(c)) {
      i += 1;
      continue;
    }
    const cp = s.codePointAt(i)!;
    const ch = String.fromCodePoint(cp);
    const t = c === '{' ? 'abre' : c === '}' ? 'cierra' : c === '^' ? 'sup' : c === '_' ? 'sub' : c === '&' ? 'amp' : 'car';
    toks.push({ t, v: ch, ini: i, fin: i + ch.length });
    i += ch.length;
  }
  return toks;
}

type Grupo = { inner: Tok[]; sig: number; fuente: string; hasta: number };

/** Grupo en `j`: `{…}` (con su fuente) o un único elemento. */
function grupo(toks: Tok[], j: number, src: string): Grupo {
  const t = toks[j];
  if (!t) return { inner: [], sig: j, fuente: '', hasta: src.length };
  if (t.t !== 'abre') return { inner: [t], sig: j + 1, fuente: src.slice(t.ini, t.fin), hasta: t.fin };
  let nivel = 0;
  for (let k = j; k < toks.length; k += 1) {
    if (toks[k]!.t === 'abre') nivel += 1;
    else if (toks[k]!.t === 'cierra' && (nivel -= 1) === 0) return { inner: toks.slice(j + 1, k), sig: k + 1, fuente: src.slice(t.fin, toks[k]!.ini), hasta: toks[k]!.fin };
  }
  return { inner: toks.slice(j + 1), sig: toks.length, fuente: src.slice(t.fin), hasta: src.length };
}

const ABREN = new Set(['begin', 'left']);
const CIERRAN = new Set(['end', 'right']);
/** Divide en el nivel superior (fuera de grupos, \left…\right y entornos). `sep` devuelve cuántos elementos ocupa el separador. */
function dividir(toks: Tok[], sep: (toks: Tok[], k: number) => number): Tok[][] {
  const partes: Tok[][] = [[]];
  let nivel = 0;
  for (let k = 0; k < toks.length; k += 1) {
    const t = toks[k]!;
    if (t.t === 'abre' || (t.t === 'cmd' && ABREN.has(t.v))) nivel += 1;
    else if (t.t === 'cierra' || (t.t === 'cmd' && CIERRAN.has(t.v))) nivel -= 1;
    const n = nivel === 0 ? sep(toks, k) : 0;
    if (n > 0) {
      partes.push([]);
      k += n - 1;
    } else partes.at(-1)!.push(t);
  }
  return partes;
}

const esCar = (t: Tok | undefined, v: string) => t?.t === 'car' && t.v === v;
const esCmd = (t: Tok | undefined, v: string) => t?.t === 'cmd' && t.v === v;
const ESPACIOS = new Set([',', ';', '!', ' ', ':', 'quad', 'qquad']);
const PARADAS = new Set(['+', '-', '=', '<', '>', ',']);
const RELACIONES = new Set(['le', 'leq', 'ge', 'geq', 'ne', 'neq', 'approx', 'equiv', 'to', 'rightarrow', 'Rightarrow', 'iff', 'implies']);

/** Hasta dónde llega un término sin llaves («\lim_{x\to0} \frac{\sin x}{x} + 1»: solo la fracción). */
function finDeTermino(toks: Tok[], j: number): number {
  let k = j;
  let nivel = 0;
  while (k < toks.length) {
    const t = toks[k]!;
    if (t.t === 'abre' || (t.t === 'cmd' && ABREN.has(t.v))) nivel += 1;
    else if (t.t === 'cierra' || (t.t === 'cmd' && CIERRAN.has(t.v))) nivel -= 1;
    else if (nivel === 0 && k > j && ((t.t === 'car' && PARADAS.has(t.v)) || (t.t === 'cmd' && RELACIONES.has(t.v)))) break;
    k += 1;
  }
  return k;
}

const crudo = (fuente: string): Plantilla => crearPlantilla('latex', { fuente });

function conRanuras(tipo: TipoPlantilla, op: Opciones, valores: Record<string, Ranura>): Plantilla {
  const p = crearPlantilla(tipo, op);
  return { ...p, ranuras: p.ranuras.map((s) => (valores[s.rol] ? { ...valores[s.rol]!, id: s.id, rol: s.rol } : s)) };
}

type Resultado = { texto?: string; plantilla?: Plantilla; sig: number };

class Analizador {
  constructor(private readonly src: string) {}

  secuencia(toks: Tok[], rol = 'raiz'): Ranura {
    let texto = '';
    const hijos: Plantilla[] = [];
    let j = 0;
    while (j < toks.length) {
      const t = toks[j]!;
      if (t.t === 'car') {
        texto += t.v;
        j += 1;
      } else if (t.t === 'abre') {
        const g = grupo(toks, j, this.src);
        const r = this.secuencia(g.inner);
        texto += r.texto;
        hijos.push(...r.hijos);
        j = g.sig;
      } else if (t.t === 'cierra') {
        j += 1;
      } else if (t.t === 'sup' || t.t === 'sub') {
        const g = grupo(toks, j + 1, this.src);
        const r = this.secuencia(g.inner);
        if (t.t === 'sup' && r.texto === '∘' && r.hijos.length === 0) texto += '°';
        else {
          const p = crearPlantilla(t.t === 'sup' ? 'potencia' : 'subindice');
          texto += FICHA;
          hijos.push({ ...p, ranuras: [{ ...r, id: p.ranuras[0]!.id, rol: p.ranuras[0]!.rol }] });
        }
        j = g.sig;
      } else if (t.t === 'amp' || t.t === 'fila') {
        texto += FICHA;
        hijos.push(crudo(this.src.slice(t.ini, t.fin)));
        j += 1;
      } else {
        const r = this.comando(toks, j);
        if (r.texto) texto += r.texto;
        if (r.plantilla) {
          texto += FICHA;
          hijos.push(r.plantilla);
        }
        j = Math.max(r.sig, j + 1);
      }
    }
    return { ...nuevaRanura(rol), texto, hijos };
  }

  /** Comando y sus argumentos, conservados como LaTeX cuando el editor no tiene plantilla para él. */
  private crudoDesde(toks: Tok[], j: number): Resultado {
    let k = j + 1;
    let hasta = toks[j]!.fin;
    for (let guardia = 0; guardia < 4; guardia += 1) {
      if (toks[k]?.t === 'abre') {
        const g = grupo(toks, k, this.src);
        hasta = g.hasta;
        k = g.sig;
      } else if (esCar(toks[k], '[')) {
        const cierre = toks.findIndex((t, x) => x > k && esCar(t, ']'));
        if (cierre < 0) break;
        hasta = toks[cierre]!.fin;
        k = cierre + 1;
      } else break;
    }
    return { plantilla: crudo(this.src.slice(toks[j]!.ini, hasta)), sig: k };
  }

  private comando(toks: Tok[], j: number): Resultado {
    const t = toks[j]!;
    const v = t.v;
    const simbolo = DE_LATEX.get(v);
    if (simbolo !== undefined) return { texto: simbolo, sig: j + 1 };
    // `\sen` o `\tg` no existen en LaTeX, pero se escriben así en el Perú: se entienden como la función.
    if (FUNCIONES_LATEX.includes(v) || FUNCIONES_OPERADOR.includes(v)) return { texto: v, sig: j + 1 };
    if ('{}%$&#_'.includes(v) && v.length === 1) return { texto: v, sig: j + 1 };
    if (v === 'backslash') return { texto: '\\', sig: j + 1 };
    if (v === 'operatorname') {
      const g = grupo(toks, j + 1, this.src);
      return FUNCIONES_OPERADOR.includes(g.fuente.trim()) || FUNCIONES_LATEX.includes(g.fuente.trim()) ? { texto: g.fuente.trim(), sig: g.sig } : this.crudoDesde(toks, j);
    }
    if (v === 'mathbb') {
      const g = grupo(toks, j + 1, this.src);
      const c = MATHBB[g.fuente.trim()];
      return c ? { texto: c, sig: g.sig } : this.crudoDesde(toks, j);
    }
    if (v === 'text' || v === 'textrm' || v === 'mathrm') {
      const g = grupo(toks, j + 1, this.src);
      // `\text{ñ}`: una letra fuera del ASCII que el editor escribió así. Lo demás conserva su formato.
      if ([...g.fuente].length === 1 && (g.fuente.codePointAt(0) ?? 0) > 0x7f) return { texto: g.fuente, sig: g.sig };
      return this.crudoDesde(toks, j);
    }
    if (ESPACIOS.has(v)) return this.crudoDesde(toks, j);
    if (v === 'frac' || v === 'dfrac' || v === 'tfrac') return this.fraccion(toks, j);
    if (v === 'sqrt') return this.raiz(toks, j);
    if (/^o?i{1,3}nt$/.test(v)) return this.integral(toks, j);
    if (v === 'lim') return this.limite(toks, j);
    if (v === 'sum' || v === 'prod') return this.suma(toks, j);
    if (v === 'begin') return this.entorno(toks, j);
    if (v === 'left') return this.delimitado(toks, j);
    if (v === 'ce') {
      const g = grupo(toks, j + 1, this.src);
      return { plantilla: conRanuras('quimica', {}, { formula: { ...nuevaRanura('formula'), texto: sanearQuimica(g.fuente) } }), sig: g.sig };
    }
    const marca = v === 'vec' ? 'vec' : v === 'hat' ? 'hat' : v === 'overline' || v === 'bar' ? 'bar' : v === 'dot' ? 'dot' : null;
    if (marca) {
      const g = grupo(toks, j + 1, this.src);
      return { plantilla: conRanuras('acento', { marca }, { contenido: this.secuencia(g.inner) }), sig: g.sig };
    }
    return this.crudoDesde(toks, j);
  }

  private fraccion(toks: Tok[], j: number): Resultado {
    const a = grupo(toks, j + 1, this.src);
    const b = grupo(toks, a.sig, this.src);
    const d = this.derivada(a.inner, b.inner);
    if (d) return { plantilla: d, sig: b.sig };
    return { plantilla: conRanuras('fraccion', {}, { numerador: this.secuencia(a.inner), denominador: this.secuencia(b.inner) }), sig: b.sig };
  }

  /** `\frac{\mathrm{d}^{2}{f}}{\mathrm{d}{x}^{2}}`, `\frac{\partial f}{\partial x}` o `\frac{dy}{dx}`. */
  private derivada(num: Tok[], den: Tok[]): Plantilla | null {
    const prefijo = (toks: Tok[]): { clase: 'derivada' | 'parcial'; resto: Tok[] } | null => {
      if (esCmd(toks[0], 'partial')) return { clase: 'parcial', resto: toks.slice(1) };
      if (esCmd(toks[0], 'mathrm') && toks[1]?.t === 'abre' && esCar(toks[2], 'd') && toks[3]?.t === 'cierra') return { clase: 'derivada', resto: toks.slice(4) };
      if (esCar(toks[0], 'd')) return { clase: 'derivada', resto: toks.slice(1) };
      return null;
    };
    const orden = (toks: Tok[]): { orden: number; resto: Tok[] } => {
      if (toks[0]?.t !== 'sup') return { orden: 1, resto: toks };
      const g = grupo(toks, 1, this.src);
      const n = Number(g.fuente.trim());
      return Number.isInteger(n) && n >= 1 && n <= 3 ? { orden: n, resto: toks.slice(g.sig) } : { orden: 0, resto: toks };
    };
    const pn = prefijo(num);
    const pd = prefijo(den);
    if (!pn || !pd || pn.clase !== pd.clase) return null;
    const on = orden(pn.resto);
    if (!on.orden) return null;
    // Denominador: la variable (un grupo o un elemento) y, si es de orden mayor, el mismo exponente.
    if (pd.resto.length === 0) return null;
    const gv = grupo(pd.resto, 0, this.src);
    const od = orden(pd.resto.slice(gv.sig));
    if (od.orden !== on.orden || od.resto.length > 0) return null;
    if (pn.clase === 'derivada' && esCar(num[0], 'd') && gv.inner.length !== 1) return null;
    const f = on.resto.length === 1 || (on.resto[0]?.t === 'abre' && grupo(on.resto, 0, this.src).sig === on.resto.length) ? grupo(on.resto, 0, this.src).inner : on.resto;
    return conRanuras(pn.clase, { orden: on.orden }, { funcion: this.secuencia(on.resto.length ? f : []), variable: this.secuencia(gv.inner) });
  }

  private raiz(toks: Tok[], j: number): Resultado {
    if (esCar(toks[j + 1], '[')) {
      let nivel = 0;
      let cierre = -1;
      for (let k = j + 1; k < toks.length; k += 1) {
        if (toks[k]!.t === 'abre') nivel += 1;
        else if (toks[k]!.t === 'cierra') nivel -= 1;
        else if (nivel === 0 && esCar(toks[k], ']')) {
          cierre = k;
          break;
        }
      }
      if (cierre > 0) {
        const g = grupo(toks, cierre + 1, this.src);
        return { plantilla: conRanuras('raiz-n', {}, { indice: this.secuencia(toks.slice(j + 2, cierre)), radicando: this.secuencia(g.inner) }), sig: g.sig };
      }
    }
    const g = grupo(toks, j + 1, this.src);
    return { plantilla: conRanuras('raiz', {}, { radicando: this.secuencia(g.inner) }), sig: g.sig };
  }

  private scripts(toks: Tok[], k: number) {
    let sub: Grupo | null = null;
    let sup: Grupo | null = null;
    for (let guardia = 0; guardia < 2; guardia += 1) {
      if (toks[k]?.t === 'sub' && !sub) {
        sub = grupo(toks, k + 1, this.src);
        k = sub.sig;
      } else if (toks[k]?.t === 'sup' && !sup) {
        sup = grupo(toks, k + 1, this.src);
        k = sup.sig;
      }
    }
    return { sub, sup, sig: k };
  }

  /** Integral: signos (iterados si son `\int` con límites), integrando y diferenciales `\,\mathrm{d}{x}` o `dx`. */
  private integral(toks: Tok[], j: number): Resultado {
    const signos: Array<{ cmd: string; sub: Grupo | null; sup: Grupo | null }> = [];
    let k = j;
    while (toks[k]?.t === 'cmd' && /^o?i{1,3}nt$/.test(toks[k]!.v) && signos.length < 3) {
      const cmd = toks[k]!.v;
      const s = this.scripts(toks, k + 1);
      signos.push({ cmd, sub: s.sub, sup: s.sup });
      k = s.sig;
      if (!(cmd === 'int' && s.sub && s.sup)) break;
    }
    const iterada = signos.length > 1 && signos.every((s) => s.cmd === 'int' && s.sub && s.sup);
    if (!iterada && signos.length > 1) {
      // Solo el primer signo forma esta integral; el resto se analiza después.
      signos.length = 1;
      k = this.scripts(toks, j + 1).sig;
    }
    const [s0] = signos;
    if (!s0) return this.crudoDesde(toks, j);
    const veces = s0.cmd.replace(/^o/, '').length - 2;
    const cerrada = s0.cmd.startsWith('o');
    let op: Opciones;
    if (iterada) op = { clase: 'definida', orden: signos.length };
    else if (s0.cmd === 'int' && s0.sub && s0.sup) op = { clase: 'definida', orden: 1 };
    else if (s0.sup) return this.crudoDesde(toks, j);
    else if (veces === 1 && (s0.sub || cerrada)) op = { clase: 'linea', cerrada };
    else if (veces > 1 && (s0.sub || cerrada)) op = { clase: 'region', orden: veces, cerrada };
    else op = { clase: 'indefinida', orden: veces };
    const nDif = op.clase === 'definida' || op.clase === 'indefinida' ? (op.orden ?? 1) : 1;

    // Integrando: el grupo `{…}` del editor o, en LaTeX escrito a mano, todo hasta el primer diferencial.
    let integrando: Tok[];
    if (toks[k]?.t === 'abre') {
      const g = grupo(toks, k, this.src);
      integrando = g.inner;
      k = g.sig;
    } else {
      let m = k;
      let nivel = 0;
      while (m < toks.length && !(nivel === 0 && this.diferencial(toks, m))) {
        if (toks[m]!.t === 'abre' || (toks[m]!.t === 'cmd' && ABREN.has(toks[m]!.v))) nivel += 1;
        else if (toks[m]!.t === 'cierra' || (toks[m]!.t === 'cmd' && CIERRAN.has(toks[m]!.v))) nivel -= 1;
        m += 1;
      }
      integrando = toks.slice(k, m);
      k = m;
    }
    const variables: Ranura[] = [];
    for (let x = 0; x < nDif; x += 1) {
      const d = this.diferencial(toks, k);
      if (!d) break;
      variables.push(this.secuencia(d.variable));
      k = d.sig;
    }
    const valores: Record<string, Ranura> = { integrando: this.secuencia(integrando) };
    if (op.clase === 'definida') signos.forEach((s, x) => Object.assign(valores, { [`inferior-${x}`]: this.secuencia(s.sub!.inner), [`superior-${x}`]: this.secuencia(s.sup!.inner) }));
    if (op.clase === 'linea') valores.curva = this.secuencia(s0.sub?.inner ?? []);
    if (op.clase === 'region') valores.region = this.secuencia(s0.sub?.inner ?? []);
    if (op.clase === 'linea' || op.clase === 'region') valores.diferencial = variables[0] ?? nuevaRanura('diferencial');
    else variables.forEach((r, x) => (valores[`variable-${nDif - 1 - x}`] = r));
    // Variables ausentes en LaTeX escrito a mano: quedan vacías (no se inventan).
    const p = conRanuras('integral', op, valores);
    if (op.clase === 'definida' || op.clase === 'indefinida') {
      for (let x = variables.length; x < nDif; x += 1) {
        const rol = `variable-${nDif - 1 - x}`;
        p.ranuras = p.ranuras.map((s) => (s.rol === rol ? { ...s, texto: '' } : s));
      }
    } else if (!variables[0]) p.ranuras = p.ranuras.map((s) => (s.rol === 'diferencial' ? { ...s, texto: '' } : s));
    return { plantilla: p, sig: k };
  }

  /** Diferencial en `k`: espacios opcionales, `\mathrm{d}` o `d`, y la variable. */
  private diferencial(toks: Tok[], k: number): { variable: Tok[]; sig: number } | null {
    let m = k;
    while (toks[m]?.t === 'cmd' && ESPACIOS.has(toks[m]!.v)) m += 1;
    if (esCmd(toks[m], 'mathrm') && toks[m + 1]?.t === 'abre' && esCar(toks[m + 2], 'd') && toks[m + 3]?.t === 'cierra') m += 4;
    else if (esCar(toks[m], 'd') && (toks[m + 1]?.t === 'abre' || (toks[m + 1]?.t === 'car' && /[A-Za-z]/.test(toks[m + 1]!.v)) || (toks[m + 1]?.t === 'cmd' && DE_LATEX.has(toks[m + 1]!.v)))) m += 1;
    else return null;
    if (!toks[m] || toks[m]!.t === 'cierra' || toks[m]!.t === 'sup' || toks[m]!.t === 'sub') return null;
    const g = grupo(toks, m, this.src);
    return { variable: g.inner, sig: g.sig };
  }

  private limite(toks: Tok[], j: number): Resultado {
    if (toks[j + 1]?.t !== 'sub') return this.crudoDesde(toks, j);
    const g = grupo(toks, j + 2, this.src);
    const partes = dividir(g.inner, (ts, k) => (esCmd(ts[k], 'to') || esCmd(ts[k], 'rightarrow') || esCar(ts[k], '→') ? 1 : 0));
    if (partes.length !== 2) return this.crudoDesde(toks, j);
    const e = this.cuerpo(toks, g.sig);
    return { plantilla: conRanuras('limite', {}, { variable: this.secuencia(partes[0]!), tendencia: this.secuencia(partes[1]!), expresion: this.secuencia(e.inner) }), sig: e.sig };
  }

  /** Argumento de un operador grande: su grupo `{…}` o, sin llaves, el término que sigue. */
  private cuerpo(toks: Tok[], k: number): { inner: Tok[]; sig: number } {
    if (toks[k]?.t === 'abre') {
      const g = grupo(toks, k, this.src);
      return { inner: g.inner, sig: g.sig };
    }
    const fin = finDeTermino(toks, k);
    return { inner: toks.slice(k, fin), sig: fin };
  }

  private suma(toks: Tok[], j: number): Resultado {
    const s = this.scripts(toks, j + 1);
    if (!s.sub || !s.sup) return this.crudoDesde(toks, j);
    const partes = dividir(s.sub.inner, (ts, k) => (esCar(ts[k], '=') ? 1 : 0));
    const e = this.cuerpo(toks, s.sig);
    const valores = {
      indice: this.secuencia(partes[0] ?? []),
      inicio: this.secuencia(partes.slice(1).flatMap((p, k) => (k ? [{ t: 'car' as const, v: '=', ini: 0, fin: 0 }, ...p] : p))),
      fin: this.secuencia(s.sup.inner),
      termino: this.secuencia(e.inner),
    };
    return { plantilla: conRanuras(toks[j]!.v === 'sum' ? 'sumatoria' : 'productoria', {}, valores), sig: e.sig };
  }

  private entorno(toks: Tok[], j: number): Resultado {
    const nombre = grupo(toks, j + 1, this.src);
    const env = nombre.fuente.trim();
    let nivel = 0;
    let fin = -1;
    for (let k = nombre.sig; k < toks.length; k += 1) {
      if (esCmd(toks[k], 'begin')) nivel += 1;
      else if (esCmd(toks[k], 'end')) {
        if (nivel === 0) {
          fin = k;
          break;
        }
        nivel -= 1;
      }
    }
    if (fin < 0) return this.crudoDesde(toks, j);
    const cierre = grupo(toks, fin + 1, this.src);
    const todo = { plantilla: crudo(this.src.slice(toks[j]!.ini, cierre.hasta)), sig: cierre.sig };
    const filas = dividir(toks.slice(nombre.sig, fin), (ts, k) => (ts[k]!.t === 'fila' ? 1 : 0)).filter((f, k, a) => f.length > 0 || k < a.length - 1);
    const celdas = filas.map((f) => dividir(f, (ts, k) => (ts[k]!.t === 'amp' ? 1 : 0)));
    const delimitador = MATRIZ_DE_ENTORNO.get(env);
    if (delimitador !== undefined) {
      const columnas = Math.max(...celdas.map((c) => c.length));
      if (filas.length < 1 || filas.length > 10 || columnas > 10) return todo;
      if (env === 'pmatrix' && columnas === 1 && filas.length >= 2 && filas.length <= 6) {
        return { plantilla: conRanuras('vector', { componentes: filas.length, forma: 'columna' }, Object.fromEntries(celdas.map((c, i) => [`k-${i + 1}`, this.secuencia(c[0] ?? [])]))), sig: todo.sig };
      }
      const valores = Object.fromEntries(celdas.flatMap((c, i) => Array.from({ length: columnas }, (_, x) => [`c-${i + 1}-${x + 1}`, this.secuencia(c[x] ?? [])])));
      return { plantilla: conRanuras('matriz', { filas: filas.length, columnas, delimitador }, valores), sig: todo.sig };
    }
    if (env === 'cases' && filas.length >= 1 && filas.length <= 8) {
      if (celdas.some((c) => c.length > 1)) {
        const valores: Record<string, Ranura> = {};
        celdas.forEach((c, i) => {
          let cond = c.slice(1).flat();
          // «\text{si } …» lo escribe el editor; se quita para que la condición quede sola.
          if (esCmd(cond[0], 'text') && grupo(cond, 1, this.src).fuente.trim() === 'si') cond = cond.slice(grupo(cond, 1, this.src).sig);
          valores[`v-${i + 1}`] = this.secuencia(c[0] ?? []);
          valores[`c-${i + 1}`] = this.secuencia(cond);
        });
        return { plantilla: conRanuras('tramos', { filas: filas.length }, valores), sig: todo.sig };
      }
      return { plantilla: conRanuras('sistema', { filas: filas.length }, Object.fromEntries(celdas.map((c, i) => [`e-${i + 1}`, this.secuencia(c[0] ?? [])]))), sig: todo.sig };
    }
    return todo;
  }

  private delimitado(toks: Tok[], j: number): Resultado {
    const abre = toks[j + 1];
    let nivel = 0;
    let derecha = -1;
    for (let k = j + 1; k < toks.length; k += 1) {
      if (esCmd(toks[k], 'left')) nivel += 1;
      else if (esCmd(toks[k], 'right')) {
        if (nivel === 0) {
          derecha = k;
          break;
        }
        nivel -= 1;
      }
    }
    if (!abre || derecha < 0) return this.crudoDesde(toks, j);
    const inner = toks.slice(j + 2, derecha);
    const sig = derecha + 2;
    const todo = { plantilla: crudo(this.src.slice(toks[j]!.ini, toks[derecha + 1]?.fin ?? this.src.length)), sig };
    const contenido = () => ({ contenido: this.secuencia(inner) });
    const componentes = dividir(inner, (ts, k) => (esCar(ts[k], ',') && esCmd(ts[k + 1], ',') ? 2 : 0));
    const vector = (forma: 'fila' | 'angular') =>
      componentes.length >= 2 && componentes.length <= 6 ? { plantilla: conRanuras('vector', { componentes: componentes.length, forma }, Object.fromEntries(componentes.map((c, i) => [`k-${i + 1}`, this.secuencia(c)]))), sig } : null;
    if (esCar(abre, '|') || esCmd(abre, 'lvert')) return { plantilla: conRanuras('valor-absoluto', {}, contenido()), sig };
    if (esCmd(abre, '|') || esCmd(abre, 'lVert') || esCmd(abre, 'Vert')) return { plantilla: conRanuras('valor-absoluto', { doble: true }, contenido()), sig };
    if (esCmd(abre, 'langle')) return vector('angular') ?? todo;
    if (esCar(abre, '(')) return vector('fila') ?? { plantilla: conRanuras('agrupacion', { signo: '(' }, contenido()), sig };
    if (esCar(abre, '[')) return { plantilla: conRanuras('agrupacion', { signo: '[' }, contenido()), sig };
    if (esCmd(abre, '{') || esCmd(abre, 'lbrace')) return { plantilla: conRanuras('agrupacion', { signo: '{' }, contenido()), sig };
    return todo;
  }
}

/**
 * Quita una capa de delimitadores que envuelva toda la expresión (`$$…$$`, `\[…\]`, `\(…\)`, `$…$`). «$a$ y $b$» no es
 * una sola fórmula envuelta y se deja igual. Es local a propósito: el editor no depende de utilidades de otros módulos
 * que aún no están publicadas en el repositorio.
 */
function sinDelimitadores(latex: string): string {
  const s = latex.trim();
  for (const [a, b] of [['$$', '$$'], ['\\[', '\\]'], ['\\(', '\\)'], ['$', '$']] as const) {
    if (s.length <= a.length + b.length || !s.startsWith(a) || !s.endsWith(b)) continue;
    const interior = s.slice(a.length, s.length - b.length).trim();
    return (a.startsWith('$') ? interior.includes('$') : interior.includes(a)) ? s : interior;
  }
  return s;
}

/** LaTeX → expresión editable. Acepta delimitadores externos (`$…$`, `\(…\)`) y conserva lo que no reconoce. */
export function deLatex(latex: string): Ranura {
  const fuente = sinDelimitadores(latex);
  return new Analizador(fuente).secuencia(tokenizar(fuente));
}

/* ================================================================== atajos «\nombre» */

const ATAJOS_PLANTILLA: Record<string, { plantilla: TipoPlantilla; op?: Opciones }> = {
  frac: { plantilla: 'fraccion' },
  sqrt: { plantilla: 'raiz' },
  root: { plantilla: 'raiz-n' },
  int: { plantilla: 'integral', op: { clase: 'indefinida' } },
  intd: { plantilla: 'integral', op: { clase: 'definida', orden: 1 } },
  iint: { plantilla: 'integral', op: { clase: 'definida', orden: 2 } },
  iiint: { plantilla: 'integral', op: { clase: 'definida', orden: 3 } },
  oint: { plantilla: 'integral', op: { clase: 'linea', cerrada: true } },
  oiint: { plantilla: 'integral', op: { clase: 'region', orden: 2, cerrada: true } },
  sum: { plantilla: 'sumatoria' },
  prod: { plantilla: 'productoria' },
  lim: { plantilla: 'limite' },
  vec: { plantilla: 'acento', op: { marca: 'vec' } },
  hat: { plantilla: 'acento', op: { marca: 'hat' } },
  bar: { plantilla: 'acento', op: { marca: 'bar' } },
  overline: { plantilla: 'acento', op: { marca: 'bar' } },
  dot: { plantilla: 'acento', op: { marca: 'dot' } },
  ce: { plantilla: 'quimica' },
  matrix: { plantilla: 'matriz', op: { delimitador: '' } },
  pmatrix: { plantilla: 'matriz', op: { delimitador: 'p' } },
  bmatrix: { plantilla: 'matriz', op: { delimitador: 'b' } },
  vmatrix: { plantilla: 'matriz', op: { delimitador: 'v' } },
  det: { plantilla: 'matriz', op: { delimitador: 'v' } },
  cases: { plantilla: 'sistema' },
  abs: { plantilla: 'valor-absoluto' },
  norm: { plantilla: 'valor-absoluto', op: { doble: true } },
  dd: { plantilla: 'derivada' },
  pd: { plantilla: 'parcial' },
};

/** «\alpha» → α, «\int» → integral… Para quien ya escribe LaTeX; nadie lo necesita para usar el editor. */
export function atajoLatex(nombre: string): { simbolo: string } | { plantilla: TipoPlantilla; op?: Opciones } | null {
  const plantilla = ATAJOS_PLANTILLA[nombre];
  if (plantilla) return plantilla;
  const simbolo = DE_LATEX.get(nombre);
  if (simbolo) return { simbolo };
  if (nombre.startsWith('mathbb') && MATHBB[nombre.slice(6)]) return { simbolo: MATHBB[nombre.slice(6)]! };
  return null;
}

/* ================================================================== forma lineal */

const envolver = (s: string) => ([...s].length <= 1 ? s : `(${s})`);

function ranuraALineal(r: Ranura): string {
  let hijo = 0;
  return [...r.texto]
    .map((ch) => {
      if (ch !== FICHA) return ch;
      const h = r.hijos[hijo];
      hijo += 1;
      return h ? plantillaALineal(h) : '';
    })
    .join('');
}

function plantillaALineal(p: Plantilla): string {
  const R = (rol: string) => ranuraALineal(p.ranuras.find((s) => s.rol === rol) ?? nuevaRanura(rol)).trim();
  const n = p.op.orden ?? 1;
  switch (p.tipo) {
    case 'fraccion':
      return `${envolver(R('numerador'))}/${envolver(R('denominador'))}`;
    case 'potencia':
      return `^${envolver(R('exponente'))}`;
    case 'subindice':
      return `_${envolver(R('indice'))}`;
    case 'raiz':
      return `√${envolver(R('radicando'))}`;
    case 'raiz-n':
      return `${R('indice')}√${envolver(R('radicando'))}`;
    case 'integral': {
      if (p.op.clase === 'linea') return `${p.op.cerrada ? '∮' : '∫'}_${R('curva')} ${R('integrando')} d${R('diferencial')}`;
      if (p.op.clase === 'region') return `${n === 3 ? (p.op.cerrada ? '∰' : '∭') : p.op.cerrada ? '∯' : '∬'}_${R('region')} ${R('integrando')} d${R('diferencial')}`;
      const dif = Array.from({ length: n }, (_, j) => `d${R(`variable-${n - 1 - j}`)}`).join(' ');
      if (p.op.clase === 'indefinida') return `${'∫'.repeat(n)} ${R('integrando')} ${dif}`;
      return `${Array.from({ length: n }, (_, k) => `∫_${envolver(R(`inferior-${k}`))}^${envolver(R(`superior-${k}`))}`).join('')} ${R('integrando')} ${dif}`;
    }
    case 'limite':
      return `lim_(${R('variable')}→${R('tendencia')}) ${R('expresion')}`;
    case 'derivada':
    case 'parcial': {
      const d = p.tipo === 'derivada' ? 'd' : '∂';
      const o = n > 1 ? `^${n}` : '';
      return `${d}${o}${R('funcion')}/${d}${R('variable')}${o}`;
    }
    case 'sumatoria':
    case 'productoria':
      return `${p.tipo === 'sumatoria' ? 'Σ' : 'Π'}_(${R('indice')}=${R('inicio')})^${envolver(R('fin'))} ${R('termino')}`;
    case 'matriz': {
      const filas = Array.from({ length: p.op.filas ?? 2 }, (_, i) => `[${Array.from({ length: p.op.columnas ?? 2 }, (__, j) => R(`c-${i + 1}-${j + 1}`)).join(', ')}]`).join(', ');
      return p.op.delimitador === 'v' ? `det[${filas}]` : `[${filas}]`;
    }
    case 'sistema':
      return `{${Array.from({ length: p.op.filas ?? 2 }, (_, i) => R(`e-${i + 1}`)).join('; ')}}`;
    case 'tramos':
      return `{${Array.from({ length: p.op.filas ?? 2 }, (_, i) => `${R(`v-${i + 1}`)} si ${R(`c-${i + 1}`)}`).join('; ')}}`;
    case 'vector': {
      const c = Array.from({ length: p.op.componentes ?? 3 }, (_, i) => R(`k-${i + 1}`)).join(', ');
      return p.op.forma === 'angular' ? `⟨${c}⟩` : `(${c})`;
    }
    case 'acento':
      return p.op.marca === 'vec' ? `${R('contenido')}⃗` : p.op.marca === 'hat' ? `${R('contenido')}̂` : p.op.marca === 'bar' ? `${R('contenido')}̄` : `${R('contenido')}̇`;
    case 'valor-absoluto':
      return p.op.doble ? `‖${R('contenido')}‖` : `|${R('contenido')}|`;
    case 'agrupacion':
      return p.op.signo === '[' ? `[${R('contenido')}]` : p.op.signo === '{' ? `{${R('contenido')}}` : `(${R('contenido')})`;
    case 'quimica':
      return R('formula');
    case 'latex':
      return p.op.fuente ?? '';
  }
}

export const aLineal = (r: Ranura) => ranuraALineal(r).replace(/\s+/g, ' ').trim();

/**
 * Texto con fórmulas `\(…\)` para lugares que no las dibujan (listas de sesiones, títulos recortados): cada fórmula pasa
 * a su forma lineal y una fórmula cortada al final se sustituye por «…».
 */
export function textoPlano(texto: string): string {
  const conFormulas = texto.replace(/\\\(([\s\S]+?)\\\)/g, (_, f: string) => aLineal(deLatex(f)));
  const abierta = conFormulas.lastIndexOf('\\(');
  return abierta >= 0 ? `${conFormulas.slice(0, abierta).trimEnd()} …` : conFormulas;
}
