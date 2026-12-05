import { FICHA, nuevaRanura, type Plantilla, type Ranura } from './modelo';

/**
 * Lectura en español de una expresión (accesibilidad, especificación 42): la usan los lectores de pantalla en la vista
 * previa, en las fórmulas del mensaje y en la descripción del bloque. Describe la estructura, no la resuelve.
 */
const PALABRAS: Record<string, string> = {
  '+': ' más ', '-': ' menos ', '−': ' menos ', '*': ' por ', '·': ' por ', '×': ' por ', '÷': ' entre ', '/': ' entre ', '=': ' igual a ',
  '<': ' menor que ', '>': ' mayor que ', '≤': ' menor o igual que ', '≥': ' mayor o igual que ', '≠': ' distinto de ', '≈': ' aproximadamente ',
  '≡': ' equivalente a ', '∝': ' proporcional a ', '±': ' más o menos ', '∓': ' menos o más ', '→': ' tiende a ', '⇒': ' implica ', '⇔': ' si y solo si ',
  '∈': ' pertenece a ', '∉': ' no pertenece a ', '⊂': ' subconjunto de ', '⊆': ' subconjunto o igual a ', '∪': ' unión ', '∩': ' intersección ',
  '∖': ' menos ', '∅': ' conjunto vacío ', '∀': ' para todo ', '∃': ' existe ', '¬': ' no ', '∧': ' y ', '∨': ' o ', '∞': ' infinito ', '∂': ' parcial ',
  '∇': ' nabla ', '°': ' grados ', '′': ' prima ', "'": ' prima ', '%': ' por ciento ', 'ℝ': ' los reales ', 'ℕ': ' los naturales ', 'ℤ': ' los enteros ',
  'ℚ': ' los racionales ', 'ℂ': ' los complejos ', '(': ' ( ', ')': ' ) ', ',': ', ', ';': '; ',
  α: ' alfa ', β: ' beta ', γ: ' gamma ', δ: ' delta ', ε: ' épsilon ', θ: ' theta ', λ: ' lambda ', μ: ' mu ', π: ' pi ', ρ: ' ro ', σ: ' sigma ',
  τ: ' tau ', φ: ' fi ', ω: ' omega ', Δ: ' delta mayúscula ', Σ: ' sigma mayúscula ', Ω: ' omega mayúscula ',
};

const ORDINAL = ['', '', 'segunda ', 'tercera '];

function ranura(r: Ranura): string {
  let hijo = 0;
  return [...r.texto]
    .map((ch) => {
      if (ch === FICHA) {
        const h = r.hijos[hijo];
        hijo += 1;
        return h ? ` ${plantilla(h)} ` : '';
      }
      return PALABRAS[ch] ?? ch;
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

function plantilla(p: Plantilla): string {
  const R = (rol: string) => ranura(p.ranuras.find((s) => s.rol === rol) ?? nuevaRanura(rol)) || 'vacío';
  const n = p.op.orden ?? 1;
  switch (p.tipo) {
    case 'fraccion':
      return `fracción: ${R('numerador')}, entre ${R('denominador')}, fin de fracción`;
    case 'potencia':
      return `elevado a ${R('exponente')}`;
    case 'subindice':
      return `subíndice ${R('indice')}`;
    case 'raiz':
      return `raíz cuadrada de ${R('radicando')}, fin de raíz`;
    case 'raiz-n':
      return `raíz de índice ${R('indice')} de ${R('radicando')}, fin de raíz`;
    case 'integral': {
      if (p.op.clase === 'linea') return `integral de línea${p.op.cerrada ? ' cerrada' : ''} sobre ${R('curva')} de ${R('integrando')}, diferencial ${R('diferencial')}`;
      if (p.op.clase === 'region') return `integral ${n === 3 ? 'triple' : 'doble'}${p.op.cerrada ? ' cerrada' : ''} sobre ${R('region')} de ${R('integrando')}, diferencial ${R('diferencial')}`;
      const nombre = n === 1 ? 'integral' : n === 2 ? 'integral doble' : 'integral triple';
      const respecto = Array.from({ length: n }, (_, j) => R(`variable-${n - 1 - j}`)).join(', luego ');
      if (p.op.clase === 'indefinida') return `${nombre} de ${R('integrando')}, respecto de ${respecto}`;
      const limites = Array.from({ length: n }, (_, k) => `de ${R(`inferior-${k}`)} a ${R(`superior-${k}`)}`).join(', ');
      return `${nombre} ${limites}, de ${R('integrando')}, respecto de ${respecto}`;
    }
    case 'limite':
      return `límite cuando ${R('variable')} tiende a ${R('tendencia')} de ${R('expresion')}`;
    case 'derivada':
    case 'parcial': {
      const tipo = p.tipo === 'derivada' ? 'derivada' : 'derivada parcial';
      const f = ranura(p.ranuras.find((s) => s.rol === 'funcion') ?? nuevaRanura());
      return `${ORDINAL[n] ?? ''}${tipo}${f ? ` de ${f}` : ''} respecto de ${R('variable')}`;
    }
    case 'sumatoria':
    case 'productoria':
      return `${p.tipo === 'sumatoria' ? 'suma' : 'producto'} desde ${R('indice')} igual a ${R('inicio')} hasta ${R('fin')} de ${R('termino')}`;
    case 'matriz': {
      const f = p.op.filas ?? 2;
      const c = p.op.columnas ?? 2;
      const filas = Array.from({ length: f }, (_, i) => `fila ${i + 1}: ${Array.from({ length: c }, (__, j) => R(`c-${i + 1}-${j + 1}`)).join(', ')}`).join('; ');
      return `${p.op.delimitador === 'v' ? 'determinante' : 'matriz'} de ${f} por ${c}; ${filas}; fin de ${p.op.delimitador === 'v' ? 'determinante' : 'matriz'}`;
    }
    case 'sistema': {
      const f = p.op.filas ?? 2;
      return `sistema de ${f} ecuaciones: ${Array.from({ length: f }, (_, i) => R(`e-${i + 1}`)).join('; ')}`;
    }
    case 'tramos':
      return `función por tramos: ${Array.from({ length: p.op.filas ?? 2 }, (_, i) => `${R(`v-${i + 1}`)} si ${R(`c-${i + 1}`)}`).join('; ')}`;
    case 'vector':
      return `vector de componentes ${Array.from({ length: p.op.componentes ?? 3 }, (_, i) => R(`k-${i + 1}`)).join(', ')}`;
    case 'acento':
      return p.op.marca === 'vec' ? `vector ${R('contenido')}` : p.op.marca === 'hat' ? `${R('contenido')} sombrero` : p.op.marca === 'bar' ? `${R('contenido')} barra` : `${R('contenido')} punto`;
    case 'valor-absoluto':
      return p.op.doble ? `norma de ${R('contenido')}` : `valor absoluto de ${R('contenido')}`;
    case 'agrupacion':
      return `( ${R('contenido')} )`;
    case 'quimica':
      return `fórmula química ${R('formula')}`;
    case 'latex':
      return `LaTeX: ${p.op.fuente ?? ''}`;
  }
}

export const aLectura = (r: Ranura) => ranura(r);
