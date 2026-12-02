'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Icono } from '@/components/ui/iconos';
import { MODOS, type ModoPedagogico } from '../pedagogia';

/**
 * Modos del Tutor como un botón flotante abajo a la derecha de la pizarra (sobre el zoom). Solo existe en una pizarra
 * numérica: en una conversación de letras el Tutor explica y no hay modos de resolución que elegir.
 */
export function BotonModos({ modo, modos, alElegir }: { modo: ModoPedagogico; modos: ModoPedagogico[]; alElegir: (m: ModoPedagogico) => void }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node) && !boton.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('pointerdown', fuera);
    requestAnimationFrame(() => menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus());
    return () => document.removeEventListener('pointerdown', fuera);
  }, [abierto]);

  const cerrar = () => {
    setAbierto(false);
    boton.current?.focus();
  };

  return (
    <div className="pz-modos">
      {abierto && (
        <div
          ref={menu}
          id={`${id}-menu`}
          className="pz-menu pz-menu-modos-flotante"
          role="menu"
          aria-label="Modo del Tutor"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              cerrar();
            } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              const lista = [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])];
              const k = lista.indexOf(document.activeElement as HTMLButtonElement);
              lista[(k + (e.key === 'ArrowDown' ? 1 : -1) + lista.length) % lista.length]?.focus();
            }
          }}
        >
          <p className="pz-menu-grupo">¿Cómo quieres que te ayude el Tutor?</p>
          {modos.map((m) => (
            <button
              key={m}
              type="button"
              role="menuitemradio"
              aria-checked={modo === m}
              onClick={() => {
                alElegir(m);
                cerrar();
              }}
            >
              <span>
                <span className="pz-menu-nombre">{MODOS[m].nombre}</span>
                <span className="pz-menu-ayuda">{MODOS[m].descripcion}</span>
              </span>
              {modo === m && <Icono nombre="listo" tamano={16} />}
            </button>
          ))}
        </div>
      )}
      <button ref={boton} type="button" className="pz-boton-modos" aria-expanded={abierto} aria-controls={`${id}-menu`} aria-haspopup="menu" title="Cambiar cómo te ayuda el Tutor" onClick={() => setAbierto((v) => !v)}>
        <Icono nombre="ajustes" tamano={18} />
        <span className="pz-boton-modos-texto">{MODOS[modo].nombre}</span>
      </button>
    </div>
  );
}
