/**
 * Modelo del editor científico (Entrega 1, diseño de interfaces 16): una expresión es una RANURA raíz; cada ranura tiene
 * texto y, en él, un carácter FICHA por cada plantilla anidada (fracción, integral, matriz…), en el mismo orden que
 * `hijos`. Así cada ranura se edita con un `<input>` nativo (cursor, selección, pegado, IME y teclado del sistema) sin
 * `contenteditable`, y la estructura se conserva: nunca se convierte en imagen ni en texto suelto.
 *
 * Código puro y determinista: sin React, sin evaluar nada. Lo usan el editor, el mensaje compuesto y sus pruebas.
 */
export const FICHA = '▢'; // ▢

/** Límites contra entradas que bloqueen el navegador (especificación 41). */
export const LIMITES_EDITOR = { textoRanura: 200, profundidad: 8, plantillas: 60, latex: 2000, filas: 10, columnas: 10, ecuaciones: 8, componentes: 6 } as const;

export type TipoPlantilla =
  | 'fraccion'
  | 'potencia'
  | 'subindice'
  | 'raiz'
  | 'raiz-n'
  | 'integral'
  | 'limite'
  | 'derivada'
  | 'parcial'
  | 'sumatoria'
  | 'productoria'
  | 'matriz'
  | 'sistema'
  | 'tramos'
  | 'vector'
  | 'acento'
  | 'valor-absoluto'
  | 'agrupacion'
  | 'quimica'
  | 'latex';

export type ClaseIntegral = 'indefinida' | 'definida' | 'region' | 'linea';
export type Delimitador = 'p' | 'b' | 'v' | 'B' | 'V' | '';
export type Opciones = {
  /** Integral: indefinida, definida (iterada), sobre una región (doble/triple, superficie) o de línea. */
  clase?: ClaseIntegral;
  /** Integral iterada (1–3) y orden de la derivada (1–3). */
  orden?: number;
  /** Integral de línea o de superficie cerrada (∮, ∯). */
  cerrada?: boolean;
  /** Matriz: tamaño y delimitador; sistema y tramos: número de filas. */
  filas?: number;
  columnas?: number;
  delimitador?: Delimitador;
  /** Vector: número de componentes y notación. */
  componentes?: number;
  forma?: 'columna' | 'fila' | 'angular';
  /** Acento sobre una letra: vector, unitario, media o derivada temporal. */
  marca?: 'vec' | 'hat' | 'bar' | 'dot';
  /** Valor absoluto (|x|) o norma (‖x‖). */
  doble?: boolean;
  /** Agrupación: paréntesis, corchetes o llaves que se ajustan al contenido. */
  signo?: '(' | '[' | '{';
  /** LaTeX que el editor visual no reconoce: se conserva tal cual (especificación 27: no perder información). */
  fuente?: string;
};

export type Ranura = { id: string; rol: string; texto: string; hijos: Plantilla[] };
export type Plantilla = { id: string; tipo: TipoPlantilla; op: Opciones; ranuras: Ranura[] };
export type DefRanura = { rol: string; etiqueta: string; opcional?: boolean; plano?: boolean; inicial?: string };

export const NOMBRE_PLANTILLA: Record<TipoPlantilla, string> = {
  fraccion: 'Fracción',
  potencia: 'Potencia',
  subindice: 'Subíndice',
  raiz: 'Raíz cuadrada',
  'raiz-n': 'Raíz de índice n',
  integral: 'Integral',
  limite: 'Límite',
  derivada: 'Derivada',
  parcial: 'Derivada parcial',
  sumatoria: 'Sumatoria',
  productoria: 'Productoria',
  matriz: 'Matriz',
  sistema: 'Sistema de ecuaciones',
  tramos: 'Función por tramos',
  vector: 'Vector',
  acento: 'Notación vectorial',
  'valor-absoluto': 'Valor absoluto',
  agrupacion: 'Paréntesis',
  quimica: 'Fórmula química',
  latex: 'LaTeX',
};

/* ------------------------------------------------------------------ identificadores */

let contador = 0;
const prefijo = Math.random().toString(36).slice(2, 6);
/** Identificador estable dentro de la sesión del editor (no se persiste: el LaTeX es la forma que viaja). */
export const nuevoId = (p: 'r' | 'p') => `${p}${prefijo}${(contador += 1).toString(36)}`;

export const nuevaRanura = (rol = 'raiz', texto = ''): Ranura => ({ id: nuevoId('r'), rol, texto, hijos: [] });

/* ------------------------------------------------------------------ definición de cada plantilla */

const ORDINAL_INTEGRAL = (k: number, n: number) => (n === 1 ? '' : k === 0 ? ' de la integral exterior' : k === n - 1 ? ' de la integral interior' : ' de la integral intermedia');
const VARIABLES_INTEGRAL = ['x', 'y', 'z'] as const;
const acotar = (v: number | undefined, min: number, max: number, def: number) => Math.min(max, Math.max(min, Math.round(Number.isFinite(v) ? (v as number) : def)));

/** Opciones normalizadas: valores dentro de los límites y con su valor por defecto. */
export function normalizarOpciones(tipo: TipoPlantilla, op: Opciones = {}): Opciones {
  switch (tipo) {
    case 'integral': {
      const clase = op.clase ?? 'definida';
      if (clase === 'linea') return { clase, cerrada: !!op.cerrada };
      if (clase === 'region') return { clase, orden: acotar(op.orden, 2, 3, 2), cerrada: !!op.cerrada };
      return { clase, orden: acotar(op.orden, 1, 3, 1) };
    }
    case 'derivada':
    case 'parcial':
      return { orden: acotar(op.orden, 1, 3, 1) };
    case 'matriz':
      return { filas: acotar(op.filas, 1, LIMITES_EDITOR.filas, 2), columnas: acotar(op.columnas, 1, LIMITES_EDITOR.columnas, 2), delimitador: op.delimitador ?? 'p' };
    case 'sistema':
    case 'tramos':
      return { filas: acotar(op.filas, 1, LIMITES_EDITOR.ecuaciones, 2) };
    case 'vector':
      return { componentes: acotar(op.componentes, 2, LIMITES_EDITOR.componentes, 3), forma: op.forma ?? 'columna' };
    case 'acento':
      return { marca: op.marca ?? 'vec' };
    case 'valor-absoluto':
      return { doble: !!op.doble };
    case 'agrupacion':
      return { signo: op.signo ?? '(' };
    case 'latex':
      return { fuente: (op.fuente ?? '').slice(0, LIMITES_EDITOR.latex) };
    default:
      return {};
  }
}

/** Ranuras de una plantilla, en el orden visual (el de la navegación con Tab). */
export function definicion(tipo: TipoPlantilla, opciones: Opciones = {}): DefRanura[] {
  const op = normalizarOpciones(tipo, opciones);
  switch (tipo) {
    case 'fraccion':
      return [
        { rol: 'numerador', etiqueta: 'Numerador' },
        { rol: 'denominador', etiqueta: 'Denominador' },
      ];
    case 'potencia':
      return [{ rol: 'exponente', etiqueta: 'Exponente' }];
    case 'subindice':
      return [{ rol: 'indice', etiqueta: 'Subíndice' }];
    case 'raiz':
      return [{ rol: 'radicando', etiqueta: 'Radicando' }];
    case 'raiz-n':
      return [
        { rol: 'indice', etiqueta: 'Índice de la raíz', inicial: '3' },
        { rol: 'radicando', etiqueta: 'Radicando' },
      ];
    case 'integral': {
      if (op.clase === 'linea')
        return [
          { rol: 'curva', etiqueta: 'Curva', inicial: 'C' },
          { rol: 'integrando', etiqueta: 'Integrando' },
          { rol: 'diferencial', etiqueta: 'Diferencial', inicial: 's' },
        ];
      if (op.clase === 'region')
        return [
          { rol: 'region', etiqueta: op.orden === 3 ? 'Región sólida' : 'Región o superficie', inicial: op.orden === 3 ? 'V' : 'R' },
          { rol: 'integrando', etiqueta: 'Integrando' },
          { rol: 'diferencial', etiqueta: 'Diferencial', inicial: op.orden === 3 ? 'V' : 'A' },
        ];
      const n = op.orden ?? 1;
      const limites: DefRanura[] =
        op.clase === 'definida'
          ? Array.from({ length: n }, (_, k) => [
              { rol: `inferior-${k}`, etiqueta: `Límite inferior${ORDINAL_INTEGRAL(k, n)}` },
              { rol: `superior-${k}`, etiqueta: `Límite superior${ORDINAL_INTEGRAL(k, n)}` },
            ]).flat()
          : [];
      // Los diferenciales se escriben del más interior al exterior: ∫∫∫ f dz dy dx.
      const variables = Array.from({ length: n }, (_, j) => n - 1 - j).map((k): DefRanura => ({ rol: `variable-${k}`, etiqueta: `Variable de integración${ORDINAL_INTEGRAL(k, n)}`, inicial: VARIABLES_INTEGRAL[k] ?? 'x' }));
      return [...limites, { rol: 'integrando', etiqueta: 'Integrando' }, ...variables];
    }
    case 'limite':
      return [
        { rol: 'variable', etiqueta: 'Variable', inicial: 'x' },
        { rol: 'tendencia', etiqueta: 'Valor al que tiende' },
        { rol: 'expresion', etiqueta: 'Expresión' },
      ];
    case 'derivada':
    case 'parcial':
      return [
        { rol: 'funcion', etiqueta: 'Función', opcional: true },
        { rol: 'variable', etiqueta: 'Variable', inicial: 'x' },
      ];
    case 'sumatoria':
    case 'productoria':
      return [
        { rol: 'indice', etiqueta: 'Índice', inicial: 'k' },
        { rol: 'inicio', etiqueta: 'Valor inicial', inicial: '1' },
        { rol: 'fin', etiqueta: 'Valor final', inicial: 'n' },
        { rol: 'termino', etiqueta: 'Término general' },
      ];
    case 'matriz':
      return Array.from({ length: op.filas! * op.columnas! }, (_, k) => {
        const i = Math.floor(k / op.columnas!) + 1;
        const j = (k % op.columnas!) + 1;
        return { rol: `c-${i}-${j}`, etiqueta: `Fila ${i}, columna ${j}` };
      });
    case 'sistema':
      return Array.from({ length: op.filas! }, (_, k) => ({ rol: `e-${k + 1}`, etiqueta: `Ecuación ${k + 1}` }));
    case 'tramos':
      return Array.from({ length: op.filas! }, (_, k) => [
        { rol: `v-${k + 1}`, etiqueta: `Valor del tramo ${k + 1}` },
        { rol: `c-${k + 1}`, etiqueta: `Condición del tramo ${k + 1}` },
      ]).flat();
    case 'vector':
      return Array.from({ length: op.componentes! }, (_, k) => ({ rol: `k-${k + 1}`, etiqueta: `Componente ${k + 1}` }));
    case 'acento':
    case 'valor-absoluto':
    case 'agrupacion':
      return [{ rol: 'contenido', etiqueta: 'Contenido' }];
    case 'quimica':
      return [{ rol: 'formula', etiqueta: 'Fórmula o ecuación química', plano: true }];
    case 'latex':
      return [];
  }
}

/** Ranura que recibe la selección al insertar una plantilla con texto elegido (seleccionar «x+1» y pulsar fracción). */
const PRINCIPAL: Partial<Record<TipoPlantilla, string>> = {
  fraccion: 'numerador',
  raiz: 'radicando',
  'raiz-n': 'radicando',
  integral: 'integrando',
  limite: 'expresion',
  derivada: 'funcion',
  parcial: 'funcion',
  sumatoria: 'termino',
  productoria: 'termino',
  acento: 'contenido',
  'valor-absoluto': 'contenido',
  agrupacion: 'contenido',
  quimica: 'formula',
};

export function crearPlantilla(tipo: TipoPlantilla, opciones: Opciones = {}, valores: Readonly<Record<string, string>> = {}): Plantilla {
  const op = normalizarOpciones(tipo, opciones);
  return { id: nuevoId('p'), tipo, op, ranuras: definicion(tipo, op).map((d) => nuevaRanura(d.rol, (valores[d.rol] ?? d.inicial ?? '').slice(0, LIMITES_EDITOR.textoRanura))) };
}

export function defDe(p: Plantilla, rol: string): DefRanura | undefined {
  return definicion(p.tipo, p.op).find((d) => d.rol === rol);
}

/* ------------------------------------------------------------------ recorrido */

export type Ubicacion = {
  ranura: Ranura;
  /** Plantilla a la que pertenece la ranura (null en la raíz). */
  plantilla: Plantilla | null;
  /** Ranura que contiene la FICHA de esa plantilla, y su posición en el texto. */
  contenedora: Ranura | null;
  posicionFicha: number;
  profundidad: number;
};

/** Índices de las FICHAS de un texto: la k-ésima corresponde a `hijos[k]`. */
export const posicionesFicha = (texto: string) => [...texto].reduce<number[]>((a, c, i) => (c === FICHA ? [...a, i] : a), []);
const fichasAntes = (texto: string, i: number) => posicionesFicha(texto).filter((p) => p < i).length;

/** Todas las ranuras en orden previo (raíz, luego cada plantilla en el orden de sus fichas). */
export function ubicaciones(raiz: Ranura): Ubicacion[] {
  const lista: Ubicacion[] = [];
  const visitar = (r: Ranura, plantilla: Plantilla | null, contenedora: Ranura | null, posicionFicha: number, profundidad: number) => {
    lista.push({ ranura: r, plantilla, contenedora, posicionFicha, profundidad });
    const pos = posicionesFicha(r.texto);
    r.hijos.forEach((h, k) => h.ranuras.forEach((s) => visitar(s, h, r, pos[k] ?? r.texto.length, profundidad + 1)));
  };
  visitar(raiz, null, null, -1, 0);
  return lista;
}

export const ubicar = (raiz: Ranura, id: string) => ubicaciones(raiz).find((u) => u.ranura.id === id) ?? null;

export function contarPlantillas(r: Ranura): number {
  return r.hijos.reduce((n, h) => n + 1 + h.ranuras.reduce((m, s) => m + contarPlantillas(s), 0), 0);
}

export function profundidadDe(r: Ranura): number {
  return r.hijos.reduce((m, h) => Math.max(m, 1 + h.ranuras.reduce((x, s) => Math.max(x, profundidadDe(s)), 0)), 0);
}

/** Copia del árbol con la ranura `id` reemplazada (inmutable: el historial guarda versiones anteriores). */
export function reemplazarRanura(r: Ranura, id: string, f: (r: Ranura) => Ranura): Ranura {
  if (r.id === id) return f(r);
  let cambio = false;
  const hijos = r.hijos.map((h) => {
    const ranuras = h.ranuras.map((s) => {
      const n = reemplazarRanura(s, id, f);
      if (n !== s) cambio = true;
      return n;
    });
    return cambio ? { ...h, ranuras } : h;
  });
  return cambio ? { ...r, hijos } : r;
}

export function reemplazarPlantilla(r: Ranura, id: string, f: (p: Plantilla) => Plantilla): Ranura {
  let cambio = false;
  const hijos = r.hijos.map((h) => {
    if (h.id === id) {
      cambio = true;
      return f(h);
    }
    const ranuras = h.ranuras.map((s) => reemplazarPlantilla(s, id, f));
    if (ranuras.some((s, k) => s !== h.ranuras[k])) {
      cambio = true;
      return { ...h, ranuras };
    }
    return h;
  });
  return cambio ? { ...r, hijos } : r;
}

export function buscarPlantilla(r: Ranura, id: string): Plantilla | null {
  for (const h of r.hijos) {
    if (h.id === id) return h;
    for (const s of h.ranuras) {
      const p = buscarPlantilla(s, id);
      if (p) return p;
    }
  }
  return null;
}

/* ------------------------------------------------------------------ edición */

export type Edicion = { raiz: Ranura; activa: string; cursor: number };

/** Parte de una ranura entre dos posiciones, con sus plantillas (para envolver una selección). */
function extraer(r: Ranura, inicio: number, fin: number) {
  const a = fichasAntes(r.texto, inicio);
  const b = fichasAntes(r.texto, fin);
  return { texto: r.texto.slice(inicio, fin), hijos: r.hijos.slice(a, b) };
}

function reemplazarTramo(r: Ranura, inicio: number, fin: number, texto: string, hijos: Plantilla[]): Ranura {
  const a = fichasAntes(r.texto, inicio);
  const b = fichasAntes(r.texto, fin);
  return { ...r, texto: r.texto.slice(0, inicio) + texto + r.texto.slice(fin), hijos: [...r.hijos.slice(0, a), ...hijos, ...r.hijos.slice(b)] };
}

/**
 * Tramo que cambió entre el texto anterior y el nuevo. El cursor (tras escribir, pegar o borrar) marca dónde termina lo
 * nuevo; así, al borrar una de dos FICHAS seguidas se quita la plantilla correcta.
 */
export function tramoCambiado(anterior: string, nuevo: string, cursor: number): { inicio: number; finAnterior: number; finNuevo: number } {
  const c = Math.max(0, Math.min(cursor, nuevo.length));
  const sufijo = nuevo.slice(c);
  if (anterior.endsWith(sufijo) && anterior.length - sufijo.length >= 0) {
    const finAnterior = anterior.length - sufijo.length;
    let inicio = 0;
    while (inicio < c && inicio < finAnterior && anterior[inicio] === nuevo[inicio]) inicio += 1;
    return { inicio, finAnterior, finNuevo: c };
  }
  let inicio = 0;
  while (inicio < anterior.length && inicio < nuevo.length && anterior[inicio] === nuevo[inicio]) inicio += 1;
  let s = 0;
  while (s < anterior.length - inicio && s < nuevo.length - inicio && anterior[anterior.length - 1 - s] === nuevo[nuevo.length - 1 - s]) s += 1;
  return { inicio, finAnterior: anterior.length - s, finNuevo: nuevo.length - s };
}

/** Comandos `\nombre` que, seguidos de un espacio, se convierten en un símbolo o una plantilla (atajo para quien sabe LaTeX). */
export type Atajo = { simbolo: string } | { plantilla: TipoPlantilla; op?: Opciones };

/**
 * Aplica el texto escrito en una ranura. Las FICHAS solo las crea el editor: si se pegan o escriben, se descartan; si se
 * borran, se quita su plantilla. `^` y `_` se convierten en potencia y subíndice (con lo que les sigue: «x^2», «a_(n+1)»).
 */
export function editarTexto(raiz: Ranura, id: string, nuevo: string, cursor: number, atajos: (nombre: string) => Atajo | null = () => null): Edicion {
  const u = ubicar(raiz, id);
  if (!u) return { raiz, activa: id, cursor };
  const r = u.ranura;
  const plano = u.plantilla ? !!defDe(u.plantilla, r.rol)?.plano : false;
  const t = tramoCambiado(r.texto, nuevo, cursor);
  const insertado = nuevo.slice(t.inicio, t.finNuevo).split(FICHA).join('');
  let ranura = reemplazarTramo(r, t.inicio, t.finAnterior, insertado, []);
  let c = t.inicio + insertado.length;
  if (ranura.texto.length > LIMITES_EDITOR.textoRanura) {
    const exceso = ranura.texto.length - LIMITES_EDITOR.textoRanura;
    const recorte = insertado.slice(0, Math.max(0, insertado.length - exceso));
    ranura = reemplazarTramo(r, t.inicio, t.finAnterior, recorte, []);
    c = t.inicio + recorte.length;
  }
  let activa = id;
  if (!plano) {
    // Atajo LaTeX: «\alpha » → α, «\frac » → fracción.
    const atajo = /\\([A-Za-z]+) $/.exec(ranura.texto.slice(0, c));
    const destino = atajo ? atajos(atajo[1]!) : null;
    if (atajo && destino) {
      const inicio = c - atajo[0].length;
      if ('simbolo' in destino) {
        ranura = reemplazarTramo(ranura, inicio, c, destino.simbolo, []);
        c = inicio + destino.simbolo.length;
      } else {
        const p = crearPlantilla(destino.plantilla, destino.op);
        ranura = reemplazarTramo(ranura, inicio, c, FICHA, [p]);
        const r2 = reemplazarRanura(raiz, id, () => ranura);
        const primera = primeraVacia(p);
        return primera ? { raiz: r2, activa: primera.id, cursor: 0 } : { raiz: r2, activa: id, cursor: inicio + 1 };
      }
    }
    // «^» y «_»: potencia y subíndice con el grupo que les sigue.
    for (let guardia = 0; guardia < 20; guardia += 1) {
      const i = [...ranura.texto].findIndex((ch) => ch === '^' || ch === '_');
      if (i < 0) break;
      const grupo = grupoTras(ranura.texto, i + 1);
      const p = crearPlantilla(ranura.texto[i] === '^' ? 'potencia' : 'subindice');
      const contenido = extraer(ranura, grupo.inicio, grupo.fin);
      p.ranuras[0] = { ...p.ranuras[0]!, texto: contenido.texto, hijos: contenido.hijos };
      ranura = reemplazarTramo(ranura, i, grupo.hasta, FICHA, [p]);
      const quitados = grupo.hasta - i - 1;
      if (c >= grupo.hasta) c -= quitados;
      else if (c > i) c = i + 1;
      // Recién escrito y sin nada detrás: el cursor entra en el exponente.
      if (grupo.inicio === grupo.fin && c === i + 1) {
        activa = p.ranuras[0]!.id;
        const r2 = reemplazarRanura(raiz, id, () => ranura);
        return { raiz: r2, activa, cursor: 0 };
      }
    }
  }
  return { raiz: reemplazarRanura(raiz, id, () => ranura), activa, cursor: c };
}

/** Grupo que sigue a «^» o «_»: «{…}», «(…)», una serie de cifras o un carácter. */
function grupoTras(texto: string, i: number): { inicio: number; fin: number; hasta: number } {
  const ch = texto[i];
  if (ch === '{' || ch === '(') {
    const cierre = ch === '{' ? '}' : ')';
    let nivel = 0;
    for (let k = i; k < texto.length; k += 1) {
      if (texto[k] === ch) nivel += 1;
      else if (texto[k] === cierre && (nivel -= 1) === 0) return { inicio: i + 1, fin: k, hasta: k + 1 };
    }
    return { inicio: i, fin: i, hasta: i };
  }
  if (ch && /[0-9]/.test(ch)) {
    let k = i;
    while (k < texto.length && /[0-9.]/.test(texto[k]!)) k += 1;
    return { inicio: i, fin: k, hasta: k };
  }
  if (ch && ch !== ' ' && ch !== FICHA && !/[+\-=<>,;)\]}]/.test(ch)) return { inicio: i, fin: i + 1, hasta: i + 1 };
  return { inicio: i, fin: i, hasta: i };
}

function primeraVacia(p: Plantilla): Ranura | null {
  return p.ranuras.find((s) => s.texto === '') ?? null;
}

/** Inserta texto (un símbolo del teclado) en el cursor o en lugar de la selección: no reemplaza la expresión entera. */
export function insertarTexto(raiz: Ranura, id: string, inicio: number, fin: number, texto: string): Edicion {
  const u = ubicar(raiz, id);
  if (!u) return { raiz, activa: id, cursor: inicio };
  const actual = u.ranura.texto;
  return editarTexto(raiz, id, actual.slice(0, inicio) + texto + actual.slice(fin), inicio + texto.length);
}

export type ResultadoInsercion = { ok: true; edicion: Edicion } | { ok: false; mensaje: string };

/**
 * Inserta una plantilla en el cursor. Si hay texto seleccionado, pasa a su ranura principal (el numerador, el radicando,
 * el integrando…). El cursor va a la primera ranura vacía de la plantilla nueva.
 */
export function insertarPlantilla(raiz: Ranura, id: string, inicio: number, fin: number, p: Plantilla): ResultadoInsercion {
  const u = ubicar(raiz, id);
  if (!u) return { ok: false, mensaje: 'Elige dónde insertar.' };
  if (u.plantilla && defDe(u.plantilla, u.ranura.rol)?.plano) return { ok: false, mensaje: 'Aquí solo va la fórmula química; sal de ella con Tab para insertar otra plantilla.' };
  if (u.profundidad + profundidadDe({ id: '', rol: '', texto: FICHA, hijos: [p] }) > LIMITES_EDITOR.profundidad) return { ok: false, mensaje: `La expresión ya tiene ${LIMITES_EDITOR.profundidad} niveles de anidación.` };
  if (contarPlantillas(raiz) + 1 + p.ranuras.reduce((n, s) => n + contarPlantillas(s), 0) > LIMITES_EDITOR.plantillas) return { ok: false, mensaje: `La expresión ya tiene ${LIMITES_EDITOR.plantillas} elementos.` };
  const r = u.ranura;
  let nueva = p;
  let a = inicio;
  const b = fin;
  const principal = PRINCIPAL[p.tipo];
  if (b > a && principal && p.tipo !== 'quimica') {
    const sel = extraer(r, a, b);
    nueva = { ...p, ranuras: p.ranuras.map((s) => (s.rol === principal ? { ...s, texto: sel.texto, hijos: sel.hijos } : s)) };
  } else if (b > a) {
    a = b; // Potencia o subíndice: se aplican a lo seleccionado, que queda delante.
  }
  const ranura = reemplazarTramo(r, a, b, FICHA, [nueva]);
  const nuevoRaiz = reemplazarRanura(raiz, id, () => ranura);
  const vacia = primeraVacia(nueva);
  return { ok: true, edicion: vacia ? { raiz: nuevoRaiz, activa: vacia.id, cursor: 0 } : { raiz: nuevoRaiz, activa: id, cursor: a + 1 } };
}

/* ------------------------------------------------------------------ navegación (Tab, flechas) */

/**
 * Siguiente parada desde (ranura, cursor): entra en la primera plantilla que haya tras el cursor; si no hay, pasa a la
 * siguiente ranura de la misma plantilla; tras la última, vuelve a la ranura que la contiene, justo después de su ficha.
 * Devuelve null al final de la expresión (Tab sale del campo con el comportamiento normal del navegador).
 */
export function siguiente(raiz: Ranura, id: string, cursor: number): { activa: string; cursor: number } | null {
  const u = ubicar(raiz, id);
  if (!u) return null;
  const pos = posicionesFicha(u.ranura.texto);
  const k = pos.findIndex((p) => p >= cursor);
  if (k >= 0) return { activa: u.ranura.hijos[k]!.ranuras[0]?.id ?? id, cursor: u.ranura.hijos[k]!.ranuras[0] ? 0 : pos[k]! + 1 };
  return salirHaciaDelante(raiz, u);
}

function salirHaciaDelante(raiz: Ranura, u: Ubicacion): { activa: string; cursor: number } | null {
  if (!u.plantilla || !u.contenedora) return null;
  const j = u.plantilla.ranuras.findIndex((s) => s.id === u.ranura.id);
  const otra = u.plantilla.ranuras[j + 1];
  if (otra) return { activa: otra.id, cursor: 0 };
  return { activa: u.contenedora.id, cursor: u.posicionFicha + 1 };
}

export function anterior(raiz: Ranura, id: string, cursor: number): { activa: string; cursor: number } | null {
  const u = ubicar(raiz, id);
  if (!u) return null;
  const pos = posicionesFicha(u.ranura.texto);
  const candidatos = pos.map((p, k) => [p, k] as const).filter(([p]) => p < cursor);
  const ultimo = candidatos.at(-1);
  if (ultimo) {
    const h = u.ranura.hijos[ultimo[1]]!;
    const s = h.ranuras.at(-1);
    return s ? { activa: s.id, cursor: s.texto.length } : { activa: id, cursor: ultimo[0] };
  }
  if (!u.plantilla || !u.contenedora) return null;
  const j = u.plantilla.ranuras.findIndex((s) => s.id === u.ranura.id);
  const otra = u.plantilla.ranuras[j - 1];
  if (otra) return { activa: otra.id, cursor: otra.texto.length };
  return { activa: u.contenedora.id, cursor: u.posicionFicha };
}

/* ------------------------------------------------------------------ opciones de una plantilla */

/**
 * Cambia las opciones (filas y columnas de una matriz, tipo de integral, orden de la derivada…) conservando el contenido de
 * cada ranura que sigue existiendo: las celdas por posición, los límites y el integrando por su papel.
 */
export function cambiarOpciones(raiz: Ranura, plantillaId: string, opciones: Opciones): Ranura {
  return reemplazarPlantilla(raiz, plantillaId, (p) => {
    const op = normalizarOpciones(p.tipo, { ...p.op, ...opciones });
    const porRol = new Map(p.ranuras.map((s) => [s.rol, s]));
    return { ...p, op, ranuras: definicion(p.tipo, op).map((d) => porRol.get(d.rol) ?? nuevaRanura(d.rol, d.inicial ?? '')) };
  });
}

/** Quita una plantilla de la expresión (se puede deshacer). */
export function quitarPlantilla(raiz: Ranura, plantillaId: string): Edicion | null {
  const u = ubicaciones(raiz).find((x) => x.plantilla?.id === plantillaId);
  if (!u?.contenedora) return null;
  const c = u.contenedora;
  const ranura = reemplazarTramo(c, u.posicionFicha, u.posicionFicha + 1, '', []);
  return { raiz: reemplazarRanura(raiz, c.id, () => ranura), activa: c.id, cursor: u.posicionFicha };
}

/* ------------------------------------------------------------------ validación */

export type Validacion = { ok: true } | { ok: false; mensaje: string; ranura?: string };

/** Antes de insertar: algo escrito, sin ranuras obligatorias vacías y dentro de los límites. */
export function validar(raiz: Ranura): Validacion {
  if (!raiz.texto.trim() && raiz.hijos.length === 0) return { ok: false, mensaje: 'Escribe una expresión.' };
  if (profundidadDe(raiz) > LIMITES_EDITOR.profundidad) return { ok: false, mensaje: `La expresión tiene más de ${LIMITES_EDITOR.profundidad} niveles de anidación.` };
  if (contarPlantillas(raiz) > LIMITES_EDITOR.plantillas) return { ok: false, mensaje: `La expresión tiene más de ${LIMITES_EDITOR.plantillas} elementos.` };
  for (const u of ubicaciones(raiz)) {
    if (!u.plantilla) continue;
    const d = defDe(u.plantilla, u.ranura.rol);
    if (d && !d.opcional && !u.ranura.texto.trim()) {
      return { ok: false, mensaje: `Falta completar: ${d.etiqueta.charAt(0).toLowerCase()}${d.etiqueta.slice(1)} (${NOMBRE_PLANTILLA[u.plantilla.tipo].toLowerCase()}).`, ranura: u.ranura.id };
    }
  }
  return { ok: true };
}

/** Etiqueta accesible de una ranura: «Límite superior de la integral exterior, en: Integral». */
export function etiquetaDe(raiz: Ranura, id: string): string {
  const u = ubicar(raiz, id);
  if (!u?.plantilla) return 'Expresión';
  const d = defDe(u.plantilla, u.ranura.rol);
  return `${d?.etiqueta ?? 'Casilla'} · ${NOMBRE_PLANTILLA[u.plantilla.tipo]}`;
}

/** Árbol sin identificadores (para comparar estructuras en pruebas y detectar cambios). */
export function sinIds(r: Ranura): unknown {
  return { rol: r.rol, texto: r.texto, hijos: r.hijos.map((h) => ({ tipo: h.tipo, op: h.op, ranuras: h.ranuras.map(sinIds) })) };
}
