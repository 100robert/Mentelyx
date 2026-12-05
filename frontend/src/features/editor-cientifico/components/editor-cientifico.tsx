'use client';

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { NivelEducativo } from '@mentelyx/contratos';
import { Icono } from '@/components/ui/iconos';
import { FormulaSegura } from '@/features/bloques';
import { aLatex, aLatexEditor, atajoLatex, deLatex } from '../latex';
import { aLectura } from '../lectura';
import {
  anterior,
  cambiarOpciones,
  crearPlantilla,
  editarTexto,
  etiquetaDe,
  FICHA,
  insertarPlantilla,
  insertarTexto,
  LIMITES_EDITOR,
  NOMBRE_PLANTILLA,
  nuevaRanura,
  quitarPlantilla,
  siguiente,
  ubicar,
  ubicaciones,
  validar,
  type Delimitador,
  type Edicion,
  type Opciones,
  type Plantilla,
  type Ranura,
} from '../modelo';
import { alternarFavorito, ATAJOS, categoriaInicial, registrarReciente, type Categoria, type Tecla } from '../teclado';
import { TecladoCientifico } from './teclado-cientifico';
import { VistaEditable } from './vista-editable';

type Preferencias = { recientes: string[]; favoritos: string[]; categoria: Categoria | null; teclado: boolean };
const CLAVE = 'mentelyx.editor-cientifico';
/** Recientes, favoritos y la última categoría son comodidades de este navegador: no son trabajo académico. */
function leerPreferencias(): Preferencias {
  try {
    const p = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Preferencias>;
    return {
      recientes: Array.isArray(p.recientes) ? p.recientes.filter((x) => typeof x === 'string').slice(0, 16) : [],
      favoritos: Array.isArray(p.favoritos) ? p.favoritos.filter((x) => typeof x === 'string').slice(0, 24) : [],
      categoria: typeof p.categoria === 'string' ? (p.categoria as Categoria) : null,
      teclado: p.teclado !== false,
    };
  } catch {
    return { recientes: [], favoritos: [], categoria: null, teclado: true };
  }
}
function guardarPreferencias(p: Preferencias) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(p));
  } catch {
    /* Sin almacenamiento (ventana privada): el teclado funciona igual. */
  }
}

const TIPOS_INTEGRAL: Array<{ id: string; nombre: string; op: Opciones }> = [
  { id: 'indefinida', nombre: 'Indefinida', op: { clase: 'indefinida', orden: 1 } },
  { id: 'definida', nombre: 'Definida', op: { clase: 'definida', orden: 1 } },
  { id: 'doble', nombre: 'Doble', op: { clase: 'definida', orden: 2 } },
  { id: 'triple', nombre: 'Triple', op: { clase: 'definida', orden: 3 } },
  { id: 'region', nombre: 'Sobre una región', op: { clase: 'region', orden: 2, cerrada: false } },
  { id: 'superficie-cerrada', nombre: 'De superficie cerrada', op: { clase: 'region', orden: 2, cerrada: true } },
  { id: 'volumen', nombre: 'De volumen', op: { clase: 'region', orden: 3, cerrada: false } },
  { id: 'linea', nombre: 'De línea', op: { clase: 'linea', cerrada: false } },
  { id: 'linea-cerrada', nombre: 'De línea cerrada', op: { clase: 'linea', cerrada: true } },
];
const idIntegral = (op: Opciones) => TIPOS_INTEGRAL.find((t) => t.op.clase === op.clase && (t.op.orden ?? 1) === (op.orden ?? 1) && !!t.op.cerrada === !!op.cerrada)?.id ?? 'definida';
const DELIMITADORES: Array<[Delimitador, string]> = [
  ['p', 'Paréntesis'],
  ['b', 'Corchetes'],
  ['v', 'Barras (determinante)'],
  ['B', 'Llaves'],
  ['V', 'Doble barra'],
  ['', 'Sin delimitador'],
];

/**
 * Editor científico (Entrega 1, diseño de interfaces 16). Panel compacto: la expresión dibujada (cada casilla se elige con
 * el puntero), la casilla activa en un campo nativo, las opciones de la plantilla actual, el teclado y un modo LaTeX para
 * quien lo prefiera. No calcula ni resuelve nada: solo escribe (separación editor / motor / Tutor, especificación 34).
 */
export function EditorCientifico(o: {
  inicial?: Ranura | null;
  titulo: string;
  textoConfirmar: string;
  contexto?: { disciplina?: Categoria | null; nivel?: NivelEducativo | null } | undefined;
  alConfirmar: (r: Ranura) => void;
  alCancelar: () => void;
  className?: string;
}) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const campoLatex = useRef<HTMLTextAreaElement>(null);
  const [raiz, setRaiz] = useState<Ranura>(() => o.inicial ?? nuevaRanura());
  const [activa, setActiva] = useState(() => {
    const r = o.inicial;
    return r ? (ubicaciones(r).find((u) => u.plantilla && u.ranura.texto === '')?.ranura.id ?? r.id) : '';
  });
  const [cursorPendiente, setCursorPendiente] = useState<number | null>(() => (o.inicial ? (ubicar(o.inicial, o.inicial.id)?.ranura.texto.length ?? 0) : 0));
  const historial = useRef<{ pasado: Ranura[]; futuro: Ranura[]; ultimo: number; ranura: string }>({ pasado: [], futuro: [], ultimo: 0, ranura: '' });
  const [modoLatex, setModoLatex] = useState(false);
  const [fuente, setFuente] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorDibujo, setErrorDibujo] = useState(false);
  const [prefs, setPrefs] = useState<Preferencias>({ recientes: [], favoritos: [], categoria: null, teclado: true });
  const [vista, setVista] = useState<Categoria | 'recientes' | 'favoritos'>('basico');
  const [ultima, setUltima] = useState<Tecla | null>(null);
  const raizId = raiz.id;
  const activaReal = ubicar(raiz, activa) ? activa : raizId;
  const u = ubicar(raiz, activaReal)!;
  const plantilla = u.plantilla;
  const enQuimica = plantilla?.tipo === 'quimica';

  // Preferencias de este navegador y categoría inicial según el contexto (se lee una vez, al abrir).
  useEffect(() => {
    const p = leerPreferencias();
    setPrefs(p);
    setVista(categoriaInicial({ plantillaActiva: plantilla?.tipo ?? null, disciplina: o.contexto?.disciplina ?? null, preferida: p.categoria, nivel: o.contexto?.nivel ?? null }));
    // Solo al abrir: después, la categoría la elige la persona.
  }, []);

  // Al pasar al modo LaTeX, el foco va a su campo.
  useEffect(() => {
    if (modoLatex) campoLatex.current?.focus();
  }, [modoLatex]);

  // El cursor se coloca después de que React escribe el valor del campo.
  useLayoutEffect(() => {
    if (cursorPendiente === null || modoLatex) return;
    const c = campo.current;
    if (!c) return;
    c.focus({ preventScroll: true });
    c.setSelectionRange(cursorPendiente, cursorPendiente);
    setCursorPendiente(null);
  }, [cursorPendiente, activaReal, modoLatex]);

  const actualizarPrefs = (f: (p: Preferencias) => Preferencias) =>
    setPrefs((p) => {
      const n = f(p);
      guardarPreferencias(n);
      return n;
    });

  /** Aplica una edición; las estructurales (y la escritura tras una pausa o en otra casilla) dejan un punto para deshacer. */
  function aplicar(e: Edicion, estructural: boolean) {
    const h = historial.current;
    const ahora = Date.now();
    if (estructural || h.ranura !== activaReal || ahora - h.ultimo > 800) {
      h.pasado = [...h.pasado.slice(-49), raiz];
      h.futuro = [];
    }
    h.ultimo = ahora;
    h.ranura = e.activa;
    setRaiz(e.raiz);
    setActiva(e.activa);
    setCursorPendiente(e.cursor);
    setError(null);
  }

  function deshacer(rehacer = false) {
    const h = historial.current;
    const origen = rehacer ? h.futuro : h.pasado;
    const previo = origen.pop();
    if (!previo) return;
    (rehacer ? h.pasado : h.futuro).push(raiz);
    h.ultimo = 0;
    setRaiz(previo);
    const sigue = ubicar(previo, activaReal);
    setActiva(sigue ? activaReal : previo.id);
    setCursorPendiente(sigue ? sigue.ranura.texto.length : previo.texto.length);
  }

  const seleccion = () => {
    const c = campo.current;
    return c ? { inicio: c.selectionStart ?? 0, fin: c.selectionEnd ?? 0 } : { inicio: u.ranura.texto.length, fin: u.ranura.texto.length };
  };

  function insertar(p: Plantilla) {
    const s = seleccion();
    const r = insertarPlantilla(raiz, activaReal, s.inicio, s.fin, p);
    if (!r.ok) return setError(r.mensaje);
    aplicar(r.edicion, true);
  }

  function alTecla(t: Tecla) {
    actualizarPrefs((p) => ({ ...p, recientes: registrarReciente(p.recientes, t.id), categoria: t.categoria }));
    setUltima(t);
    if (modoLatex) return setAviso('El teclado escribe en el editor visual. Vuelve a «Visual» para usarlo.');
    const s = seleccion();
    if ('texto' in t.accion) {
      const texto = enQuimica ? (t.accion.quimica ?? t.accion.texto) : t.accion.texto;
      aplicar(insertarTexto(raiz, activaReal, s.inicio, s.fin, texto), false);
      return;
    }
    const a = t.accion;
    if (a.antes) {
      // «log» y luego el subíndice; «×10» y luego el exponente.
      const e = insertarTexto(raiz, activaReal, s.inicio, s.fin, a.antes);
      const r = insertarPlantilla(e.raiz, e.activa, e.cursor, e.cursor, crearPlantilla(a.plantilla, a.op, a.valores));
      if (!r.ok) return setError(r.mensaje);
      return aplicar(r.edicion, true);
    }
    insertar(crearPlantilla(a.plantilla, a.op, a.valores));
  }

  function alTeclado(e: KeyboardEvent<HTMLInputElement>) {
    const c = e.currentTarget;
    const ini = c.selectionStart ?? 0;
    const fin = c.selectionEnd ?? 0;
    const texto = u.ranura.texto;
    const ir = (d: { activa: string; cursor: number } | null) => {
      if (!d) return false;
      e.preventDefault();
      historial.current.ranura = '';
      setActiva(d.activa);
      setCursorPendiente(d.cursor);
      return true;
    };
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === 'Tab' && !e.altKey && !mod) {
      ir(e.shiftKey ? anterior(raiz, activaReal, ini) : siguiente(raiz, activaReal, fin));
    } else if (e.key === 'ArrowRight' && ini === fin && !e.shiftKey && (ini === texto.length || texto[ini] === FICHA)) {
      ir(siguiente(raiz, activaReal, ini));
    } else if (e.key === 'ArrowLeft' && ini === fin && !e.shiftKey && (ini === 0 || texto[ini - 1] === FICHA)) {
      ir(anterior(raiz, activaReal, ini));
    } else if (e.key === 'Backspace' && ini === 0 && fin === 0 && plantilla) {
      ir(anterior(raiz, activaReal, 0));
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      confirmar();
    } else if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      deshacer(e.shiftKey);
    } else if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      deshacer(true);
    } else if (mod && e.key === '/') {
      e.preventDefault();
      insertar(crearPlantilla('fraccion'));
    }
  }

  function cambiarModo(latex: boolean) {
    setError(null);
    setAviso(null);
    if (latex) {
      setFuente(aLatex(raiz));
      setModoLatex(true);
      return;
    }
    if (fuente.length > LIMITES_EDITOR.latex) return setError(`El LaTeX supera ${LIMITES_EDITOR.latex} caracteres.`);
    const r = deLatex(fuente);
    historial.current.pasado.push(raiz);
    setRaiz(r);
    setActiva(r.id);
    setCursorPendiente(r.texto.length);
    setModoLatex(false);
    if (ubicaciones(r).some((x) => x.ranura.hijos.some((h) => h.tipo === 'latex'))) setAviso('Algunas partes se conservan tal cual en LaTeX: para cambiarlas, vuelve al modo LaTeX.');
  }

  function confirmar() {
    const r = modoLatex ? deLatex(fuente) : raiz;
    if (modoLatex && fuente.length > LIMITES_EDITOR.latex) return setError(`El LaTeX supera ${LIMITES_EDITOR.latex} caracteres.`);
    const v = validar(r);
    if (!v.ok) {
      setError(v.mensaje);
      if (v.ranura && !modoLatex) {
        setActiva(v.ranura);
        setCursorPendiente(0);
      }
      return;
    }
    if (aLatex(r).length > LIMITES_EDITOR.latex) return setError('La expresión es demasiado larga.');
    if (errorDibujo && !modoLatex) return setError('No se puede dibujar esta expresión. Revisa la última parte que escribiste.');
    o.alConfirmar(r);
  }

  // La casilla exterior no se resalta: su caja abarcaría toda la expresión (con una matriz, solo su fila central).
  const latexEditor = useMemo(() => aLatexEditor(raiz, activaReal === raizId ? null : activaReal), [raiz, activaReal, raizId]);
  // Cada ▢ del campo es una plantilla de esa casilla (nombrada en la ayuda), para escribir antes o después de ella.
  const fichas = useMemo(() => {
    const nombres = u.ranura.hijos.map((h) => NOMBRE_PLANTILLA[h.tipo].toLowerCase());
    return nombres.length ? `${FICHA} = ${[...new Set(nombres)].join(', ')}: escribe antes o después; Tab entra en ${nombres.length > 1 ? 'ellas' : 'ella'}.` : null;
  }, [u.ranura.hijos]);
  const lectura = useMemo(() => aLectura(raiz), [raiz]);
  const conQuimica = useMemo(() => ubicaciones(raiz).some((x) => x.plantilla?.tipo === 'quimica'), [raiz]);
  const opciones = plantilla ? opcionesDe(plantilla) : null;

  function opcionesDe(p: Plantilla) {
    const cambiar = (op: Opciones) => {
      const nuevo = cambiarOpciones(raiz, p.id, op);
      const sigue = ubicar(nuevo, activaReal);
      aplicar({ raiz: nuevo, activa: sigue ? activaReal : (ubicaciones(nuevo).find((x) => x.plantilla?.id === p.id)?.ranura.id ?? nuevo.id), cursor: 0 }, true);
    };
    const contador = (nombre: string, valor: number, min: number, max: number, clave: keyof Opciones) => (
      <span className="ec-contador" role="group" aria-label={nombre}>
        <span>{nombre}</span>
        <button type="button" onPointerDown={(e) => e.preventDefault()} disabled={valor <= min} onClick={() => cambiar({ [clave]: valor - 1 })} aria-label={`Quitar: ${nombre.toLowerCase()}`}>
          −
        </button>
        <span className="num" aria-live="polite">
          {valor}
        </span>
        <button type="button" onPointerDown={(e) => e.preventDefault()} disabled={valor >= max} onClick={() => cambiar({ [clave]: valor + 1 })} aria-label={`Agregar: ${nombre.toLowerCase()}`}>
          +
        </button>
      </span>
    );
    const elegir = (nombre: string, valor: string, lista: Array<[string, string]>, alCambiar: (v: string) => void) => (
      <label className="ec-eleccion">
        <span>{nombre}</span>
        <select value={valor} onChange={(e) => alCambiar(e.target.value)}>
          {lista.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </label>
    );
    switch (p.tipo) {
      case 'matriz':
        return (
          <>
            {contador('Filas', p.op.filas ?? 2, 1, LIMITES_EDITOR.filas, 'filas')}
            {contador('Columnas', p.op.columnas ?? 2, 1, LIMITES_EDITOR.columnas, 'columnas')}
            {elegir('Delimitador', p.op.delimitador ?? 'p', DELIMITADORES, (v) => cambiar({ delimitador: v as Delimitador }))}
          </>
        );
      case 'integral':
        return elegir('Tipo', idIntegral(p.op), TIPOS_INTEGRAL.map((t) => [t.id, t.nombre]), (v) => cambiar(TIPOS_INTEGRAL.find((t) => t.id === v)!.op));
      case 'derivada':
      case 'parcial':
        return elegir('Orden', String(p.op.orden ?? 1), [['1', 'Primera'], ['2', 'Segunda'], ['3', 'Tercera']], (v) => cambiar({ orden: Number(v) }));
      case 'sistema':
        return contador('Ecuaciones', p.op.filas ?? 2, 1, LIMITES_EDITOR.ecuaciones, 'filas');
      case 'tramos':
        return contador('Tramos', p.op.filas ?? 2, 1, LIMITES_EDITOR.ecuaciones, 'filas');
      case 'vector':
        return (
          <>
            {contador('Componentes', p.op.componentes ?? 3, 2, LIMITES_EDITOR.componentes, 'componentes')}
            {elegir('Notación', p.op.forma ?? 'columna', [['columna', 'Columna'], ['fila', 'Fila ( , )'], ['angular', 'Ángulos ⟨ , ⟩']], (v) => cambiar({ forma: v as 'columna' }))}
          </>
        );
      case 'acento':
        return elegir('Marca', p.op.marca ?? 'vec', [['vec', 'Vector'], ['hat', 'Unitario'], ['bar', 'Barra'], ['dot', 'Punto']], (v) => cambiar({ marca: v as 'vec' }));
      case 'valor-absoluto':
        return elegir('Tipo', p.op.doble ? 'norma' : 'abs', [['abs', 'Valor absoluto'], ['norma', 'Norma']], (v) => cambiar({ doble: v === 'norma' }));
      case 'agrupacion':
        return elegir('Signo', p.op.signo ?? '(', [['(', '( )'], ['[', '[ ]'], ['{', '{ }']], (v) => cambiar({ signo: v as '(' }));
      default:
        return null;
    }
  }

  return (
    <div
      className={`ec-editor ${o.className ?? ''}`}
      role="dialog"
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-lectura`}
      // Esc cierra sin insertar desde cualquier control del panel (casilla, LaTeX, búsqueda, teclas o botones).
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        e.preventDefault();
        o.alCancelar();
      }}
    >
      <div className="ec-cabecera">
        <h2 id={`${id}-titulo`} className="ec-titulo">
          {o.titulo}
        </h2>
        <div className="ec-modos" role="group" aria-label="Forma de escribir">
          <button type="button" aria-pressed={!modoLatex} onClick={() => modoLatex && cambiarModo(false)}>
            Visual
          </button>
          <button type="button" aria-pressed={modoLatex} onClick={() => !modoLatex && cambiarModo(true)}>
            LaTeX
          </button>
        </div>
        <button type="button" className="ec-cerrar" onClick={o.alCancelar}>
          <Icono nombre="cerrar" tamano={18} />
          <span className="visually-hidden">Cerrar sin insertar</span>
        </button>
      </div>

      <p id={`${id}-lectura`} className="visually-hidden">
        {lectura || 'Expresión vacía'}
      </p>

      {modoLatex ? (
        <div className="ec-latex">
          <label htmlFor={`${id}-latex`} className="ec-etiqueta">
            LaTeX
          </label>
          <textarea
            id={`${id}-latex`}
            className="ec-latex-campo"
            rows={3}
            value={fuente}
            maxLength={LIMITES_EDITOR.latex}
            spellCheck={false}
            autoComplete="off"
            ref={campoLatex}
            onChange={(e) => setFuente(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) confirmar();
            }}
          />
          {fuente.trim() && (
            <div className="ec-vista ec-vista-latex">
              <FormulaSegura latex={fuente} bloque quimica={/\\ce\b/.test(fuente)} />
            </div>
          )}
        </div>
      ) : (
        <>
          <VistaEditable latex={latexEditor} conQuimica={conQuimica} alElegir={(r) => (setActiva(r), setCursorPendiente(ubicar(raiz, r)?.ranura.texto.length ?? 0))} alError={setErrorDibujo} />
          <div className="ec-casilla">
            <label htmlFor={`${id}-campo`} className="ec-etiqueta">
              {etiquetaDe(raiz, activaReal)}
            </label>
            <input
              ref={campo}
              id={`${id}-campo`}
              className="ec-campo"
              value={u.ranura.texto}
              maxLength={LIMITES_EDITOR.textoRanura}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              inputMode="text"
              enterKeyHint="done"
              aria-describedby={`${id}-ayuda ${id}-lectura`}
              placeholder={plantilla ? '' : 'Escribe: 2x + 1, x^2, sen x… o elige una plantilla'}
              onChange={(e) => aplicar(editarTexto(raiz, activaReal, e.target.value, e.target.selectionEnd ?? e.target.value.length, atajoLatex), false)}
              onKeyDown={alTeclado}
            />
          </div>
          {(opciones || plantilla) && (
            <div className="ec-opciones" aria-label={`Opciones: ${plantilla ? NOMBRE_PLANTILLA[plantilla.tipo] : ''}`} role="group">
              {opciones}
              {plantilla && (
                <button
                  type="button"
                  className="ec-quitar"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const q = quitarPlantilla(raiz, plantilla.id);
                    if (q) aplicar(q, true);
                  }}
                >
                  Quitar {NOMBRE_PLANTILLA[plantilla.tipo].toLowerCase()}
                </button>
              )}
            </div>
          )}
        </>
      )}

      <p id={`${id}-ayuda`} className="ec-ayuda">
        {fichas ?? 'Tab: siguiente casilla · ^ potencia · _ subíndice'}
      </p>

      {prefs.teclado && (
        <TecladoCientifico
          categoria={vista}
          setCategoria={setVista}
          recientes={prefs.recientes}
          favoritos={prefs.favoritos}
          ultima={ultima}
          enQuimica={enQuimica}
          alTecla={alTecla}
          alFavorito={(t) => actualizarPrefs((p) => ({ ...p, favoritos: alternarFavorito(p.favoritos, t) }))}
        />
      )}

      {(error || aviso) && (
        <p className={error ? 'ec-mensaje ec-error' : 'ec-mensaje'} role={error ? 'alert' : 'status'}>
          {error ?? aviso}
        </p>
      )}

      <div className="ec-pie">
        <button type="button" className="boton boton-terciario boton-chico" aria-pressed={prefs.teclado} onClick={() => actualizarPrefs((p) => ({ ...p, teclado: !p.teclado }))}>
          {prefs.teclado ? 'Ocultar símbolos' : 'Mostrar símbolos'}
        </button>
        <details className="ec-atajos">
          <summary>Atajos</summary>
          <dl>
            {ATAJOS.map(([k, v]) => (
              <div key={k}>
                <dt>
                  <kbd>{k}</kbd>
                </dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </details>
        <span className="ec-pie-espacio" />
        <button type="button" className="boton boton-terciario boton-chico" onClick={o.alCancelar}>
          Cancelar
        </button>
        <button type="button" className="boton boton-primario boton-chico" onClick={confirmar}>
          {o.textoConfirmar}
        </button>
      </div>
    </div>
  );
}
