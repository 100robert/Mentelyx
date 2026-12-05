import type { NivelEducativo } from '@mentelyx/contratos';
import { sinTildes, type Categoria } from './disciplina';
import type { Opciones, TipoPlantilla } from './modelo';

export { disciplinaDeTexto, type Categoria } from './disciplina';

/**
 * Teclado científico único y configurable (especificación 26): categorías, recientes, favoritos, búsqueda por nombre o
 * significado y plantillas. El contexto solo decide con qué categoría se abre: el nivel académico nunca oculta nada
 * (quien está en secundaria puede usar matrices o integrales triples).
 */
export type AccionTecla = { texto: string; quimica?: string } | { plantilla: TipoPlantilla; op?: Opciones; valores?: Record<string, string>; antes?: string };
export type Tecla = { id: string; etiqueta: string; nombre: string; claves: string; categoria: Categoria; accion: AccionTecla; muestra?: string };

export const CATEGORIAS: ReadonlyArray<{ id: Categoria; nombre: string }> = [
  { id: 'basico', nombre: 'Básico' },
  { id: 'algebra', nombre: 'Álgebra' },
  { id: 'calculo', nombre: 'Cálculo' },
  { id: 'matrices', nombre: 'Matrices y vectores' },
  { id: 'griego', nombre: 'Griego' },
  { id: 'conjuntos', nombre: 'Conjuntos y lógica' },
  { id: 'relaciones', nombre: 'Relaciones y flechas' },
  { id: 'fisica', nombre: 'Física' },
  { id: 'quimica', nombre: 'Química' },
];

const s = (categoria: Categoria, etiqueta: string, nombre: string, claves = '', quimica?: string): Tecla => ({
  id: `${categoria}:${etiqueta}`,
  etiqueta,
  nombre,
  claves,
  categoria,
  accion: quimica ? { texto: etiqueta, quimica } : { texto: etiqueta },
});
const p = (categoria: Categoria, id: string, nombre: string, muestra: string, plantilla: TipoPlantilla, extra: { op?: Opciones; valores?: Record<string, string>; antes?: string; claves?: string } = {}): Tecla => ({
  id: `${categoria}:${id}`,
  etiqueta: nombre,
  nombre,
  claves: extra.claves ?? '',
  categoria,
  muestra,
  accion: { plantilla, ...(extra.op ? { op: extra.op } : {}), ...(extra.valores ? { valores: extra.valores } : {}), ...(extra.antes ? { antes: extra.antes } : {}) },
});

const GRIEGO: Array<[string, string]> = [
  ['α', 'alfa'], ['β', 'beta'], ['γ', 'gamma'], ['δ', 'delta'], ['ε', 'épsilon'], ['ζ', 'zeta'], ['η', 'eta'], ['θ', 'theta ángulo'], ['κ', 'kappa'], ['λ', 'lambda longitud de onda'],
  ['μ', 'mu micro coeficiente'], ['ν', 'nu frecuencia'], ['ξ', 'xi'], ['π', 'pi'], ['ρ', 'ro densidad'], ['σ', 'sigma desviación'], ['τ', 'tau torque'], ['φ', 'fi phi'], ['χ', 'ji chi'],
  ['ψ', 'psi'], ['ω', 'omega velocidad angular'], ['Γ', 'gamma mayúscula'], ['Δ', 'delta mayúscula incremento variación'], ['Θ', 'theta mayúscula'], ['Λ', 'lambda mayúscula'],
  ['Π', 'pi mayúscula'], ['Σ', 'sigma mayúscula'], ['Φ', 'fi mayúscula flujo'], ['Ψ', 'psi mayúscula'], ['Ω', 'omega mayúscula ohmio'],
];

export const TECLAS: readonly Tecla[] = [
  // Básico
  s('basico', '+', 'Más', 'suma sumar'), s('basico', '−', 'Menos', 'resta restar negativo'), s('basico', '×', 'Por (aspa)', 'multiplicación multiplicar producto cruz'),
  s('basico', '·', 'Por (punto)', 'multiplicación producto punto escalar'), s('basico', '÷', 'Entre', 'división dividir'), s('basico', '=', 'Igual', 'igualdad'),
  s('basico', '≠', 'Distinto de', 'diferente no igual'), s('basico', '<', 'Menor que'), s('basico', '>', 'Mayor que'), s('basico', '≤', 'Menor o igual que', 'menor igual'),
  s('basico', '≥', 'Mayor o igual que', 'mayor igual'), s('basico', '±', 'Más o menos', 'mas menos doble signo'), s('basico', '(', 'Abre paréntesis'), s('basico', ')', 'Cierra paréntesis'),
  s('basico', ',', 'Coma'), s('basico', 'π', 'Pi', 'número pi'), s('basico', '∞', 'Infinito'), s('basico', '°', 'Grados', 'grado ángulo temperatura'), s('basico', '%', 'Por ciento', 'porcentaje'),
  s('basico', '!', 'Factorial'),
  // Álgebra
  p('algebra', 'fraccion', 'Fracción', '\\frac{a}{b}', 'fraccion', { claves: 'división cociente quebrado numerador denominador' }),
  p('algebra', 'potencia', 'Potencia', 'x^{n}', 'potencia', { claves: 'exponente elevado superíndice' }),
  p('algebra', 'cuadrado', 'Al cuadrado', 'x^{2}', 'potencia', { valores: { exponente: '2' }, claves: 'cuadrado exponente dos' }),
  p('algebra', 'subindice', 'Subíndice', 'x_{n}', 'subindice', { claves: 'índice' }),
  p('algebra', 'raiz', 'Raíz cuadrada', '\\sqrt{x}', 'raiz', { claves: 'radical' }),
  p('algebra', 'raiz-n', 'Raíz de índice n', '\\sqrt[n]{x}', 'raiz-n', { claves: 'radical cúbica enésima' }),
  p('algebra', 'abs', 'Valor absoluto', '\\left|x\\right|', 'valor-absoluto', { claves: 'módulo' }),
  p('algebra', 'parentesis', 'Paréntesis', '\\left(x\\right)', 'agrupacion', { op: { signo: '(' }, claves: 'agrupar' }),
  p('algebra', 'corchetes', 'Corchetes', '\\left[x\\right]', 'agrupacion', { op: { signo: '[' }, claves: 'agrupar' }),
  p('algebra', 'llaves', 'Llaves', '\\left\\{x\\right\\}', 'agrupacion', { op: { signo: '{' }, claves: 'agrupar conjunto' }),
  p('algebra', 'log-base', 'Logaritmo en base b', '\\log_{b}', 'subindice', { antes: 'log', claves: 'logaritmo base' }),
  s('algebra', 'sen', 'Seno', 'trigonometría sin'), s('algebra', 'cos', 'Coseno', 'trigonometría'), s('algebra', 'tan', 'Tangente', 'trigonometría tg'),
  s('algebra', 'ln', 'Logaritmo natural', 'neperiano'), s('algebra', 'log', 'Logaritmo', 'decimal'), s('algebra', 'exp', 'Exponencial'),
  // Cálculo
  p('calculo', 'limite', 'Límite', '\\lim_{x\\to a}', 'limite', { claves: 'tiende' }),
  p('calculo', 'derivada', 'Derivada', '\\frac{\\mathrm{d}}{\\mathrm{d}x}', 'derivada', { claves: 'diferencial razón de cambio' }),
  p('calculo', 'derivada-2', 'Segunda derivada', '\\frac{\\mathrm{d}^{2}}{\\mathrm{d}x^{2}}', 'derivada', { op: { orden: 2 }, claves: 'derivada segunda orden aceleración' }),
  p('calculo', 'parcial', 'Derivada parcial', '\\frac{\\partial}{\\partial x}', 'parcial', { claves: 'parcial varias variables' }),
  p('calculo', 'integral', 'Integral indefinida', '\\int', 'integral', { op: { clase: 'indefinida' }, claves: 'antiderivada primitiva' }),
  p('calculo', 'integral-definida', 'Integral definida', '\\int_{a}^{b}', 'integral', { op: { clase: 'definida', orden: 1 }, claves: 'área límites' }),
  p('calculo', 'integral-doble', 'Integral doble', '\\int\\!\\!\\int', 'integral', { op: { clase: 'definida', orden: 2 }, claves: 'iterada dos variables' }),
  p('calculo', 'integral-triple', 'Integral triple', '\\int\\!\\!\\int\\!\\!\\int', 'integral', { op: { clase: 'definida', orden: 3 }, claves: 'iterada tres variables volumen' }),
  p('calculo', 'integral-region', 'Integral sobre una región', '\\iint_{R}', 'integral', { op: { clase: 'region', orden: 2 }, claves: 'doble región área' }),
  p('calculo', 'integral-volumen', 'Integral de volumen', '\\iiint_{V}', 'integral', { op: { clase: 'region', orden: 3 }, claves: 'triple sólido' }),
  p('calculo', 'integral-linea', 'Integral de línea', '\\int_{C}', 'integral', { op: { clase: 'linea' }, claves: 'curva trabajo circulación' }),
  p('calculo', 'integral-cerrada', 'Integral de línea cerrada', '\\oint_{C}', 'integral', { op: { clase: 'linea', cerrada: true }, claves: 'circulación contorno' }),
  p('calculo', 'integral-superficie', 'Integral de superficie', '\\iint_{S}', 'integral', { op: { clase: 'region', orden: 2 }, valores: { region: 'S', diferencial: 'S' }, claves: 'flujo' }),
  p('calculo', 'integral-superficie-cerrada', 'Integral de superficie cerrada', '\\oiint_{S}', 'integral', { op: { clase: 'region', orden: 2, cerrada: true }, valores: { region: 'S', diferencial: 'S' }, claves: 'flujo gauss' }),
  p('calculo', 'sumatoria', 'Sumatoria', '\\sum', 'sumatoria', { claves: 'serie suma sigma' }),
  p('calculo', 'productoria', 'Productoria', '\\prod', 'productoria', { claves: 'producto pi' }),
  s('calculo', '∞', 'Infinito'), s('calculo', '∂', 'Parcial', 'derivada parcial'), s('calculo', '∇', 'Nabla', 'gradiente divergencia rotacional'), s('calculo', '′', 'Prima', 'derivada'),
  s('calculo', '→', 'Tiende a', 'flecha límite'),
  // Matrices y vectores
  p('matrices', 'matriz', 'Matriz', '\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}', 'matriz', { op: { filas: 2, columnas: 2, delimitador: 'p' }, claves: 'arreglo tabla' }),
  p('matrices', 'matriz-3', 'Matriz 3 × 3', '\\begin{bmatrix}\\cdot&\\cdot&\\cdot\\\\\\cdot&\\cdot&\\cdot\\\\\\cdot&\\cdot&\\cdot\\end{bmatrix}', 'matriz', { op: { filas: 3, columnas: 3, delimitador: 'b' }, claves: 'matriz cuadrada' }),
  p('matrices', 'determinante', 'Determinante', '\\begin{vmatrix}a&b\\\\c&d\\end{vmatrix}', 'matriz', { op: { filas: 2, columnas: 2, delimitador: 'v' }, claves: 'det' }),
  p('matrices', 'vector-columna', 'Vector columna', '\\begin{pmatrix}x\\\\y\\end{pmatrix}', 'vector', { op: { forma: 'columna', componentes: 3 }, claves: 'componentes' }),
  p('matrices', 'vector-fila', 'Vector fila', '(x,\\,y)', 'vector', { op: { forma: 'fila', componentes: 3 }, claves: 'punto coordenadas par ordenado' }),
  p('matrices', 'vector-angular', 'Vector ⟨ ⟩', '\\langle x,\\,y\\rangle', 'vector', { op: { forma: 'angular', componentes: 3 }, claves: 'componentes' }),
  p('matrices', 'flecha', 'Vector (flecha)', '\\vec{v}', 'acento', { op: { marca: 'vec' }, claves: 'notación vectorial' }),
  p('matrices', 'unitario', 'Vector unitario', '\\hat{u}', 'acento', { op: { marca: 'hat' }, claves: 'sombrero versor' }),
  p('matrices', 'norma', 'Norma', '\\left\\|v\\right\\|', 'valor-absoluto', { op: { doble: true }, claves: 'módulo magnitud longitud' }),
  p('matrices', 'sistema', 'Sistema de ecuaciones', '\\begin{cases}\\cdot\\\\\\cdot\\end{cases}', 'sistema', { op: { filas: 2 }, claves: 'ecuaciones simultáneas' }),
  p('matrices', 'tramos', 'Función por tramos', 'f(x)=\\begin{cases}\\cdot&\\text{si }\\cdot\\end{cases}', 'tramos', { op: { filas: 2 }, claves: 'partes definida a trozos' }),
  p('matrices', 'transpuesta', 'Transpuesta', 'A^{T}', 'potencia', { valores: { exponente: 'T' }, claves: 'traspuesta' }),
  // Griego
  ...GRIEGO.map(([c, n]) => s('griego', c, n.split(' ')[0]!.replace(/^./, (x) => x.toUpperCase()), n)),
  // Conjuntos y lógica
  s('conjuntos', '∈', 'Pertenece a', 'elemento'), s('conjuntos', '∉', 'No pertenece a'), s('conjuntos', '⊂', 'Subconjunto de', 'incluido'), s('conjuntos', '⊆', 'Subconjunto o igual a'),
  s('conjuntos', '∪', 'Unión'), s('conjuntos', '∩', 'Intersección'), s('conjuntos', '∖', 'Diferencia de conjuntos', 'menos'), s('conjuntos', '∅', 'Conjunto vacío'),
  s('conjuntos', 'ℕ', 'Números naturales'), s('conjuntos', 'ℤ', 'Números enteros'), s('conjuntos', 'ℚ', 'Números racionales'), s('conjuntos', 'ℝ', 'Números reales'),
  s('conjuntos', 'ℂ', 'Números complejos'), s('conjuntos', '∀', 'Para todo', 'cuantificador universal'), s('conjuntos', '∃', 'Existe', 'cuantificador existencial'),
  s('conjuntos', '¬', 'Negación', 'no'), s('conjuntos', '∧', 'Y lógico', 'conjunción and'), s('conjuntos', '∨', 'O lógico', 'disyunción or'), s('conjuntos', '⇒', 'Implica', 'condicional entonces'),
  s('conjuntos', '⇔', 'Si y solo si', 'bicondicional equivalencia'), s('conjuntos', '⊕', 'O exclusivo', 'xor'), s('conjuntos', '⊤', 'Verdadero', 'tautología'), s('conjuntos', '⊥', 'Falso', 'contradicción'),
  s('conjuntos', '∴', 'Por lo tanto'),
  // Relaciones y flechas
  s('relaciones', '≈', 'Aproximadamente igual', 'aproximado'), s('relaciones', '≡', 'Equivalente', 'idéntico congruente'), s('relaciones', '∝', 'Proporcional a'), s('relaciones', '∼', 'Semejante', 'similar'),
  s('relaciones', '≅', 'Congruente'), s('relaciones', '≪', 'Mucho menor que'), s('relaciones', '≫', 'Mucho mayor que'), s('relaciones', '→', 'Flecha a la derecha', 'tiende'),
  s('relaciones', '←', 'Flecha a la izquierda'), s('relaciones', '↔', 'Flecha doble'), s('relaciones', '⇐', 'Es implicado por'), s('relaciones', '↦', 'Se asigna a', 'función mapea'),
  s('relaciones', '∥', 'Paralelo'), s('relaciones', '⟂', 'Perpendicular', 'ortogonal'), s('relaciones', '∠', 'Ángulo'), s('relaciones', '△', 'Triángulo'),
  // Física
  p('fisica', 'vector', 'Vector', '\\vec{F}', 'acento', { op: { marca: 'vec' }, claves: 'fuerza velocidad magnitud vectorial' }),
  p('fisica', 'unitario', 'Vector unitario', '\\hat{\\imath}', 'acento', { op: { marca: 'hat' }, claves: 'versor dirección' }),
  p('fisica', 'modulo', 'Módulo', '\\left|\\vec{v}\\right|', 'valor-absoluto', { claves: 'magnitud' }),
  p('fisica', 'cientifica', 'Notación científica', '\\times10^{n}', 'potencia', { antes: '×10', claves: 'potencia de diez' }),
  p('fisica', 'media', 'Valor medio', '\\overline{x}', 'acento', { op: { marca: 'bar' }, claves: 'promedio barra' }),
  p('fisica', 'punto', 'Derivada temporal', '\\dot{x}', 'acento', { op: { marca: 'dot' }, claves: 'punto velocidad' }),
  p('fisica', 'sub', 'Subíndice', 'v_{0}', 'subindice', { claves: 'inicial índice' }),
  s('fisica', 'Δ', 'Incremento', 'variación delta'), s('fisica', '∇', 'Nabla', 'gradiente'), s('fisica', 'ħ', 'Constante de Planck reducida', 'hbar'),
  s('fisica', 'Ω', 'Ohmio', 'resistencia'), s('fisica', 'μ', 'Micro', 'mu'), s('fisica', 'λ', 'Longitud de onda', 'lambda'), s('fisica', 'ω', 'Velocidad angular', 'omega'),
  s('fisica', 'θ', 'Ángulo', 'theta'), s('fisica', '°', 'Grados'), s('fisica', 'ℓ', 'Longitud', 'ele'),
  // Química (dentro de la fórmula química se escribe la notación de mhchem)
  p('quimica', 'formula', 'Fórmula química', '\\ce{H2O}', 'quimica', { claves: 'compuesto molécula ecuación reacción ce' }),
  s('quimica', '→', 'Produce', 'reacción flecha', '->'), s('quimica', '⇌', 'Equilibrio', 'reversible', '<=>'), s('quimica', '↑', 'Gas que se desprende', 'gas', ' ^'),
  s('quimica', '↓', 'Precipitado', 'sólido', ' v'), s('quimica', '+', 'Más', 'reactivos', ' + '), s('quimica', '·', 'Hidrato', 'agua de cristalización', '*'),
  s('quimica', 'Δ', 'Calor', 'calentamiento'),
];

const INDICE = TECLAS.map((t) => ({ t, texto: sinTildes(`${t.nombre} ${t.claves} ${t.etiqueta}`), nombre: sinTildes(t.nombre) }));

/** Búsqueda por nombre o significado («integral», «pertenece», «alfa», «flujo»); sin tildes y sin mayúsculas. */
export function buscarTeclas(consulta: string, max = 24): Tecla[] {
  const partes = sinTildes(consulta).split(/\s+/).filter(Boolean);
  if (partes.length === 0) return [];
  const vistos = new Set<string>();
  return INDICE.filter((x) => partes.every((p) => x.texto.includes(p)))
    .sort((a, b) => Number(!a.nombre.startsWith(partes[0]!)) - Number(!b.nombre.startsWith(partes[0]!)))
    .map((x) => x.t)
    .filter((t) => {
      // La misma acción en dos categorías («∞» en Básico y Cálculo) aparece una vez.
      const clave = JSON.stringify(t.accion);
      if (vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    })
    .slice(0, max);
}

export const teclaPorId = (id: string) => TECLAS.find((t) => t.id === id) ?? null;
export const teclasDe = (c: Categoria) => TECLAS.filter((t) => t.categoria === c);

/** Recientes: la última primero, sin repetir y con un máximo. */
export const registrarReciente = (lista: readonly string[], id: string, max = 16) => [id, ...lista.filter((x) => x !== id)].slice(0, max);
export const alternarFavorito = (lista: readonly string[], id: string, max = 24) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id].slice(-max));

/**
 * Categoría con la que se abre el teclado: la herramienta activa (una fórmula química, una matriz…) manda; después, la
 * disciplina de la sesión, la última que usó la persona y, al final, el nivel. Ninguna categoría se oculta.
 */
export function categoriaInicial(c: { plantillaActiva?: TipoPlantilla | null; disciplina?: Categoria | null; preferida?: Categoria | null; nivel?: NivelEducativo | null }): Categoria {
  if (c.plantillaActiva === 'quimica') return 'quimica';
  if (c.plantillaActiva === 'matriz' || c.plantillaActiva === 'vector' || c.plantillaActiva === 'sistema' || c.plantillaActiva === 'tramos') return 'matrices';
  if (c.plantillaActiva === 'integral' || c.plantillaActiva === 'limite' || c.plantillaActiva === 'derivada' || c.plantillaActiva === 'parcial') return 'calculo';
  if (c.disciplina) return c.disciplina;
  if (c.preferida) return c.preferida;
  if (c.nivel === 'UNIVERSITARIO') return 'calculo';
  if (c.nivel === 'PREUNIVERSITARIO' || c.nivel === 'SECUNDARIA') return 'algebra';
  return 'basico';
}

/** Atajos documentados (también en la ayuda del editor y en el diseño de interfaces, 16). */
export const ATAJOS: ReadonlyArray<readonly [string, string]> = [
  ['Tab / Mayús + Tab', 'Siguiente o anterior casilla'],
  ['→ / ← en el borde', 'Entrar o salir de una plantilla'],
  ['^', 'Potencia (x^2)'],
  ['_', 'Subíndice (a_1)'],
  ['Ctrl + /', 'Fracción con lo seleccionado'],
  ['\\nombre + espacio', 'Símbolo o plantilla por su nombre LaTeX (\\alpha, \\int, \\frac)'],
  ['Ctrl + Z / Ctrl + Y', 'Deshacer / rehacer'],
  ['Enter', 'Insertar en el mensaje'],
  ['Esc', 'Cerrar sin insertar'],
];
