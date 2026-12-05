'use client';

import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { FormulaSegura } from '@/features/bloques';
import { buscarTeclas, CATEGORIAS, teclaPorId, teclasDe, type Categoria, type Tecla } from '../teclado';

type Vista = Categoria | 'recientes' | 'favoritos';

/**
 * Teclado científico (especificación 26): búsqueda, recientes, favoritos y categorías. Las teclas no se llevan el foco al
 * pulsarlas con el puntero (el cursor sigue en la casilla); con el teclado se recorren con las flechas.
 */
export function TecladoCientifico(o: {
  categoria: Vista;
  setCategoria: (c: Vista) => void;
  recientes: readonly string[];
  favoritos: readonly string[];
  ultima: Tecla | null;
  enQuimica: boolean;
  alTecla: (t: Tecla) => void;
  alFavorito: (id: string) => void;
}) {
  const id = useId();
  const [consulta, setConsulta] = useState('');
  const resultados = useMemo(() => buscarTeclas(consulta), [consulta]);
  const desdeIds = (ids: readonly string[]) => ids.map(teclaPorId).filter((t): t is Tecla => !!t);
  const vistas: Array<{ id: Vista; nombre: string }> = [
    ...(o.recientes.length ? [{ id: 'recientes' as const, nombre: 'Recientes' }] : []),
    ...(o.favoritos.length ? [{ id: 'favoritos' as const, nombre: 'Favoritos' }] : []),
    ...CATEGORIAS,
  ];
  const activa = vistas.some((v) => v.id === o.categoria) ? o.categoria : 'basico';
  const teclas = consulta.trim() ? resultados : activa === 'recientes' ? desdeIds(o.recientes) : activa === 'favoritos' ? desdeIds(o.favoritos) : teclasDe(activa);

  // Flechas dentro de la cuadrícula (un solo punto de tabulación para todas las teclas).
  const mover = (e: KeyboardEvent<HTMLDivElement>) => {
    const pasos: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 6, ArrowUp: -6, Home: -999, End: 999 };
    const paso = pasos[e.key];
    if (paso === undefined) return;
    const lista = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const k = lista.indexOf(document.activeElement as HTMLButtonElement);
    if (k < 0) return;
    e.preventDefault();
    lista[Math.max(0, Math.min(lista.length - 1, k + paso))]?.focus();
  };

  return (
    <div className="ec-teclado">
      <div className="ec-teclado-cabecera">
        <label htmlFor={`${id}-buscar`} className="visually-hidden">
          Buscar un símbolo o una plantilla
        </label>
        <input
          id={`${id}-buscar`}
          type="search"
          className="ec-buscar"
          value={consulta}
          maxLength={60}
          autoComplete="off"
          placeholder="Buscar: integral, pertenece, alfa…"
          onChange={(e) => setConsulta(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (resultados[0]) o.alTecla(resultados[0]);
            }
          }}
        />
        {!consulta.trim() && (
          <div className="ec-categorias" role="tablist" aria-label="Categorías">
            {vistas.map((v) => (
              <button key={v.id} type="button" role="tab" aria-selected={activa === v.id} aria-controls={`${id}-teclas`} className="ec-categoria" onClick={() => o.setCategoria(v.id)}>
                {v.nombre}
              </button>
            ))}
          </div>
        )}
      </div>
      <div id={`${id}-teclas`} className="ec-teclas" role={consulta.trim() ? 'group' : 'tabpanel'} aria-label={consulta.trim() ? 'Resultados de la búsqueda' : vistas.find((v) => v.id === activa)?.nombre} onKeyDown={mover}>
        {teclas.length === 0 && <p className="ec-vacio">{consulta.trim() ? 'Nada coincide con esa búsqueda.' : 'Aún no hay nada aquí.'}</p>}
        {teclas.map((t, k) => {
          const esPlantilla = 'plantilla' in t.accion;
          const deshabilitada = o.enQuimica && esPlantilla;
          return (
            <button
              key={t.id}
              type="button"
              className={esPlantilla ? 'ec-tecla ec-tecla-plantilla' : 'ec-tecla'}
              title={deshabilitada ? `${t.nombre}: sal de la fórmula química para insertarla` : t.nombre}
              aria-label={t.nombre}
              tabIndex={k === 0 ? 0 : -1}
              disabled={deshabilitada}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => o.alTecla(t)}
            >
              {t.muestra ? <FormulaSegura latex={t.muestra} /> : <span className="ec-tecla-simbolo">{t.etiqueta}</span>}
            </button>
          );
        })}
      </div>
      {o.ultima && (
        <p className="ec-ultima">
          <span className="suave">Última:</span> {o.ultima.nombre}
          <button type="button" className="ec-favorito" aria-pressed={o.favoritos.includes(o.ultima.id)} onPointerDown={(e) => e.preventDefault()} onClick={() => o.alFavorito(o.ultima!.id)}>
            {o.favoritos.includes(o.ultima.id) ? '★ En favoritos' : '☆ Añadir a favoritos'}
          </button>
        </p>
      )}
    </div>
  );
}
