'use client';

import { useEffect, useRef } from 'react';
import type KatexModulo from 'katex';

type Katex = typeof KatexModulo;
let cargaKatex: Promise<Katex> | null = null;
let cargaQuimica: Promise<unknown> | null = null;
const katex = () => (cargaKatex ??= import('katex').then((m) => m.default));
const quimica = () => (cargaQuimica ??= katex().then(() => import('katex/contrib/mhchem')));

/**
 * Expresión dibujada mientras se edita. El LaTeX lo genera el editor (`aLatexEditor`), con el texto de la persona ya
 * escapado: por eso `trust` admite solo `\htmlData`, que marca cada ranura con `data-ranura` para elegirla con el puntero
 * y resaltar la activa (`data-activa`). La lectura para lectores de pantalla va aparte (el dibujo es decorativo).
 * KaTeX y mhchem se cargan al abrir el editor, no con el asistente.
 */
export function VistaEditable({ latex, conQuimica, alElegir, alError }: { latex: string; conQuimica: boolean; alElegir: (ranura: string) => void; alError: (hay: boolean) => void }) {
  const nodo = useRef<HTMLDivElement>(null);
  const aviso = useRef(alError);
  aviso.current = alError;

  useEffect(() => {
    let vivo = true;
    void (conQuimica ? quimica().then(katex) : katex()).then((k) => {
      if (!vivo || !nodo.current) return;
      try {
        k.render(latex, nodo.current, { displayMode: true, output: 'html', throwOnError: true, trust: (c) => c.command === '\\htmlData', strict: 'ignore', maxExpand: 1000, maxSize: 10 });
        aviso.current(false);
      } catch {
        nodo.current.textContent = 'No se puede dibujar esta expresión. Revisa la última parte que escribiste.';
        aviso.current(true);
      }
    });
    return () => {
      vivo = false;
    };
  }, [latex, conQuimica]);

  return (
    <div
      ref={nodo}
      className="ec-vista"
      aria-hidden="true"
      // Elegir una casilla con el puntero no quita el foco del campo: el cursor sigue donde estaba.
      onPointerDown={(e) => {
        const el = (e.target as Element).closest('[data-ranura]');
        if (!el) return;
        e.preventDefault();
        alElegir(el.getAttribute('data-ranura') ?? '');
      }}
    />
  );
}
