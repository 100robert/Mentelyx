import 'katex/dist/katex.min.css';
import { Fragment, type ReactNode } from 'react';
import { FormulaSegura } from '@/features/bloques/components/formula-segura';
import { analizarMarkdown, enLinea, type BloqueMd, type EnLinea } from '../markdown-analisis';

/**
 * Markdown SEGURO de las respuestas del Tutor: el analizador (`markdown-analisis.ts`) reconoce títulos, listas, tablas,
 * citas, código, **negrita**, *cursiva* y fórmulas ($…$, $$…$$, \(…\), \[…\]); aquí se dibuja con nodos de React y las
 * fórmulas con KaTeX en modo seguro (`trust: false`). Nunca interpreta HTML ni usa dangerouslySetInnerHTML.
 * Cada párrafo, título o elemento de lista lleva `data-ancla` para resaltados, notas y selección en la pizarra.
 * Con `alCitar`, cada marcador [n] que corresponde a una cita existente se vuelve un botón que abre su pasaje.
 */
type Opciones = {
  alCitar?: ((n: number) => void) | undefined;
  citas?: number[] | undefined;
  fijadas?: number[] | undefined;
};

function Linea({ h, o }: { h: readonly EnLinea[]; o: Opciones }): ReactNode {
  return h.map((x, i) => {
    switch (x.t) {
      case 'texto':
        return <Fragment key={i}>{x.v}</Fragment>;
      case 'salto':
        return <br key={i} />;
      case 'negrita':
        return (
          <strong key={i}>
            <Linea h={x.h} o={o} />
          </strong>
        );
      case 'cursiva':
        return (
          <em key={i}>
            <Linea h={x.h} o={o} />
          </em>
        );
      case 'codigo':
        return <code key={i}>{x.v}</code>;
      case 'formula':
        return <FormulaSegura key={i} latex={x.v} />;
      case 'cita': {
        if (!(o.alCitar && o.citas?.includes(x.n))) return <Fragment key={i}>[{x.n}]</Fragment>;
        const fijada = o.fijadas?.includes(x.n) ?? false;
        return (
          <button key={i} type="button" className="ref-cita" data-n={x.n} aria-pressed={fijada} onClick={() => o.alCitar?.(x.n)} aria-label={fijada ? `Quitar el pasaje de la cita ${x.n}` : `Ver el pasaje de la cita ${x.n}`}>
            {x.n}
          </button>
        );
      }
    }
  });
}

export function Markdown({
  texto,
  alCitar,
  citas,
  fijadas,
  ancla,
  despues,
  seleccionados,
}: { texto: string; ancla?: string | undefined; despues?: ((ancla: string) => ReactNode) | undefined; seleccionados?: string[] | undefined } & Opciones) {
  const o = { alCitar, citas, fijadas };
  let n = 0;
  const id = () => (ancla ? `${ancla}:${n++}` : undefined);
  const marca = (a: string | undefined) => ({ 'data-ancla': a, 'data-seleccionado': (a && seleccionados?.includes(a)) || undefined });

  const bloque = (b: BloqueMd, i: number): ReactNode => {
    switch (b.t) {
      case 'parrafo': {
        const a = id();
        return (
          <Fragment key={i}>
            <p className="bloque-texto" {...marca(a)}>
              <Linea h={b.h} o={o} />
            </p>
            {a && despues?.(a)}
          </Fragment>
        );
      }
      case 'titulo': {
        const a = id();
        const Titulo = b.nivel <= 2 ? 'h3' : 'h4';
        return (
          <Titulo key={i} className="md-titulo bloque-texto" data-nivel={b.nivel} {...marca(a)}>
            <Linea h={b.h} o={o} />
          </Titulo>
        );
      }
      case 'lista': {
        const Lista = b.ordenada ? 'ol' : 'ul';
        return (
          <Lista key={i} {...(b.ordenada && b.inicio !== 1 ? { start: b.inicio } : {})}>
            {b.items.map((item, j) => {
              const a = id();
              return (
                <li key={j}>
                  <span className="bloque-texto" {...marca(a)}>
                    <Linea h={item} o={o} />
                  </span>
                  {a && despues?.(a)}
                </li>
              );
            })}
          </Lista>
        );
      }
      case 'formula':
        return <FormulaSegura key={i} latex={b.v} bloque />;
      case 'codigo':
        return (
          <pre key={i} className="md-codigo" data-lenguaje={b.lenguaje || undefined}>
            <code>{b.v}</code>
          </pre>
        );
      case 'cita-bloque': {
        const a = id();
        return (
          <blockquote key={i} className="md-cita bloque-texto" {...marca(a)}>
            <Linea h={b.h} o={o} />
          </blockquote>
        );
      }
      case 'tabla':
        return (
          <div key={i} className="md-tabla">
            <table>
              <thead>
                <tr>
                  {b.cabecera.map((c, k) => (
                    <th key={k} scope="col">
                      <Linea h={c} o={o} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.filas.map((f, k) => (
                  <tr key={k}>
                    {f.map((c, m) => (
                      <td key={m}>
                        <Linea h={c} o={o} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case 'separador':
        return <hr key={i} className="md-separador" />;
    }
  };

  return <>{analizarMarkdown(texto).map(bloque)}</>;
}

/**
 * Texto corto con formato en línea (negrita, cursiva, código y fórmulas $…$): pasos, celdas, opciones, pistas y
 * explicaciones de los bloques. Sin párrafos ni listas.
 */
export function MarkdownEnLinea({ texto }: { texto: string }) {
  return <Linea h={enLinea(texto)} o={{}} />;
}
