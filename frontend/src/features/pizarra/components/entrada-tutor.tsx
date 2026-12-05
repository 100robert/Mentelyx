'use client';

import { Suspense, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import type { NivelEducativo } from '@mentelyx/contratos';
import { Icono, type NombreIcono } from '@/components/ui/iconos';
import { FormulaSegura } from '@/features/bloques';
import {
  aLatex,
  aLectura,
  deLatex,
  deserializarMensaje,
  EditorCientifico,
  insertarMarca,
  marca,
  MAX_EXPRESIONES,
  numeroLibre,
  precargarEditor,
  serializarMensaje,
  sincronizar,
  type Categoria,
  type Ranura,
} from '@/features/editor-cientifico';
import { ACCIONES, MODOS, type AccionRapida, type ModoPedagogico } from '../pedagogia';

export type Ficha = { id: string; texto: string; icono: NombreIcono; quitar: () => void; detalle?: string };
export type OpcionMas = { id: string; texto: string; ayuda: string; icono: NombreIcono; elegir: () => void };
export type ErrorEntrada = { texto: string; reintentable: boolean; ingresar: boolean };

/** Editor abierto: la expresión que se edita (o la siguiente libre) y la selección del campo al abrirlo. */
type Edicion = { n: number; inicial: Ranura | null; existente: boolean; desde: number; hasta: number };

/**
 * Entrada del Tutor, abajo de la pizarra: campo amplio, botón «+» (solo lo que funciona de verdad), botón Σ del editor
 * científico, fichas de lo que se envía (contexto elegido, fuentes, texto seleccionado, expresiones) que se pueden quitar,
 * modo pedagógico, acciones rápidas según la actividad, enviar, indicador de proceso y cancelar. Los errores se muestran
 * tal cual, con reintento si sirve.
 *
 * Mensaje compuesto (diseño de interfaces, 16): cada expresión ocupa en el campo una marca (①, ②…) entre el texto; al
 * enviar se escribe como `\(LaTeX\)`. `alEnviar` y `alReintentar` reciben ese texto ya compuesto.
 */
export function EntradaTutor(o: {
  campo: RefObject<HTMLTextAreaElement | null>;
  pregunta: string;
  setPregunta: (t: string) => void;
  enviando: string | null;
  error: ErrorEntrada | null;
  aviso: ReactNode;
  alEnviar: (accion?: AccionRapida, texto?: string) => void;
  alCancelar: () => void;
  alReintentar: (texto: string) => void;
  /** Para abrir el teclado científico en la categoría del tema (cálculo, química…). */
  contextoCientifico?: { disciplina?: Categoria | null; nivel?: NivelEducativo | null };
  modo: ModoPedagogico;
  acciones: AccionRapida[];
  fichas: Ficha[];
  opcionesMas: OpcionMas[];
  info: string;
  estadoProceso: string;
  ultima: ReactNode;
  maximo: number;
  hidratado: boolean;
}) {
  const id = useId();
  const [mas, setMas] = useState(false);
  const menuMas = useRef<HTMLDivElement>(null);
  const botonMas = useRef<HTMLButtonElement>(null);
  // En el móvil las acciones rápidas no ocupan una fila propia: se abren desde un botón junto al «+».
  const [ayuda, setAyuda] = useState(false);
  const menuAyuda = useRef<HTMLDivElement>(null);
  const botonAyuda = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mas) return;
    const fuera = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menuMas.current?.contains(t) && !botonMas.current?.contains(t)) setMas(false);
    };
    document.addEventListener('pointerdown', fuera);
    requestAnimationFrame(() => menuMas.current?.querySelector<HTMLButtonElement>('[role^="menuitem"]')?.focus());
    return () => document.removeEventListener('pointerdown', fuera);
  }, [mas]);

  useEffect(() => {
    if (!ayuda) return;
    const fuera = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menuAyuda.current?.contains(t) && !botonAyuda.current?.contains(t)) setAyuda(false);
    };
    document.addEventListener('pointerdown', fuera);
    requestAnimationFrame(() => menuAyuda.current?.querySelector<HTMLButtonElement>('[role^="menuitem"]')?.focus());
    return () => document.removeEventListener('pointerdown', fuera);
  }, [ayuda]);

  const navegarMenu = (e: React.KeyboardEvent<HTMLElement>, menu: RefObject<HTMLDivElement | null>, cerrar: () => void, boton: RefObject<HTMLButtonElement | null>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cerrar();
      boton.current?.focus();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const lista = [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]') ?? [])];
    const k = lista.indexOf(document.activeElement as HTMLButtonElement);
    lista[(k + (e.key === 'ArrowDown' ? 1 : -1) + lista.length) % lista.length]?.focus();
  };

  /* ----------------------------------------------- expresiones del mensaje */
  const [expresiones, setExpresiones] = useState<Map<number, Ranura>>(() => new Map());
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [avisoExpresion, setAvisoExpresion] = useState<string | null>(null);
  const botonSigma = useRef<HTMLButtonElement>(null);
  // Último texto que puso este componente: cualquier otro valor viene de fuera (pregunta preparada, inicial o vaciada).
  const propio = useRef<string | null>(null);

  const escribir = (texto: string, nuevas: Map<number, Ranura>) => {
    propio.current = texto;
    setExpresiones(nuevas);
    o.setPregunta(texto);
  };

  // Texto que llega de fuera: sus fórmulas `\(…\)` pasan a ser expresiones editables; vaciar el campo las quita.
  useEffect(() => {
    if (o.pregunta === propio.current) return;
    const d = deserializarMensaje(sincronizar(o.pregunta, new Map()).texto);
    propio.current = d.texto;
    setExpresiones(d.expresiones);
    if (d.texto !== o.pregunta) o.setPregunta(d.texto);
    // Solo reacciona al texto; `setPregunta` es estable en quien lo usa.
  }, [o.pregunta]);

  // En escritorio el panel crece hacia arriba: su alto se limita al espacio libre sobre la entrada (hasta el borde del
  // contenedor que recorta), para que su cabecera no quede oculta cuando la entrada lleva avisos o fichas.
  const raizEntrada = useRef<HTMLDivElement>(null);
  const [altoEditor, setAltoEditor] = useState<number | null>(null);
  const abierto = edicion !== null;
  useLayoutEffect(() => {
    if (!abierto) return;
    const medir = () => {
      const el = raizEntrada.current;
      if (!el) return;
      let a = el.parentElement;
      while (a && !/(auto|scroll|hidden|clip)/.test(getComputedStyle(a).overflowY)) a = a.parentElement;
      // El contenido principal empieza bajo la barra superior fija, que se dibuja por encima del panel.
      const principal = el.closest('main');
      const tope = Math.max(0, a ? a.getBoundingClientRect().top : 0, principal ? principal.getBoundingClientRect().top : 0);
      setAltoEditor(Math.floor(el.getBoundingClientRect().top - tope - 8));
    };
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [abierto, avisoExpresion, o.error, o.fichas.length, expresiones.size]);

  const devolverFoco = (desde: number, hasta: number) =>
    requestAnimationFrame(() => {
      const c = o.campo.current;
      if (!c) return;
      c.focus();
      c.setSelectionRange(desde, hasta);
    });

  const abrirEditor = () => {
    setMas(false);
    setAyuda(false);
    setAvisoExpresion(null);
    const c = o.campo.current;
    const desde = c?.selectionStart ?? o.pregunta.length;
    const hasta = c?.selectionEnd ?? desde;
    // Si lo elegido es justo una expresión, se edita; si es texto, se convierte en expresión (x^2 + 1 → potencia).
    const elegido = o.pregunta.slice(desde, hasta).trim();
    const existente = [...expresiones.keys()].find((n) => elegido === marca(n));
    if (existente !== undefined) {
      setEdicion({ n: existente, inicial: expresiones.get(existente) ?? null, existente: true, desde, hasta });
      return;
    }
    const n = numeroLibre(expresiones);
    if (n === null) {
      setAvisoExpresion(`Un mensaje admite hasta ${MAX_EXPRESIONES} expresiones. Envía este o quita alguna.`);
      return;
    }
    const conTexto = elegido && !/[①-⑩]/u.test(elegido) && elegido.length <= 200;
    setEdicion({ n, inicial: conTexto ? deLatex(elegido) : null, existente: false, desde, hasta });
  };

  const editarExpresion = (n: number) => {
    setAvisoExpresion(null);
    const k = o.pregunta.indexOf(marca(n));
    setEdicion({ n, inicial: expresiones.get(n) ?? null, existente: true, desde: k < 0 ? o.pregunta.length : k + 1, hasta: k < 0 ? o.pregunta.length : k + 1 });
  };

  const confirmarExpresion = (r: Ranura) => {
    if (!edicion) return;
    const nuevas = new Map(expresiones).set(edicion.n, r);
    if (edicion.existente) {
      setExpresiones(nuevas);
      setEdicion(null);
      devolverFoco(edicion.desde, edicion.hasta);
      return;
    }
    const { texto, cursor } = insertarMarca(o.pregunta, edicion.desde, edicion.hasta, edicion.n);
    if (texto.length > o.maximo) {
      setAvisoExpresion('No cabe otra expresión: el mensaje llegó a su largo máximo.');
      return;
    }
    escribir(texto, nuevas);
    setEdicion(null);
    devolverFoco(cursor, cursor);
  };

  const cancelarExpresion = () => {
    if (edicion) devolverFoco(edicion.desde, edicion.hasta);
    setEdicion(null);
  };

  const quitarExpresion = (n: number) => {
    const s = sincronizar(o.pregunta.replace(marca(n), ''), new Map([...expresiones].filter(([k]) => k !== n)));
    escribir(s.texto.replace(/ {2,}/g, ' '), s.expresiones);
    if (edicion?.n === n) setEdicion(null);
    o.campo.current?.focus();
  };

  /** Texto que se envía: cada marca como `\(LaTeX\)`; null si se pasa del máximo. */
  const compuesto = (): string | null => {
    const texto = expresiones.size ? serializarMensaje(o.pregunta, expresiones) : o.pregunta;
    if (texto.length > o.maximo) {
      setAvisoExpresion(`Con las fórmulas, el mensaje pasa de ${o.maximo} caracteres. Acorta el texto o alguna expresión.`);
      return null;
    }
    return texto;
  };
  const enviarCompuesto = () => {
    const texto = compuesto();
    if (texto === null) return;
    setAvisoExpresion(null);
    setEdicion(null);
    o.alEnviar(undefined, texto);
  };

  const ocupado = !!o.enviando;
  return (
    <div ref={raizEntrada} className="pz-entrada">
      {o.error && (
        <div role="alert" className="mensaje mensaje-error pz-entrada-error">
          <Icono nombre="aviso" />
          <span>{o.error.texto}</span>
          {o.error.reintentable && (
            <button
              type="button"
              className="boton boton-secundario boton-chico"
              onClick={() => {
                const texto = compuesto();
                if (texto !== null) o.alReintentar(texto);
              }}
              disabled={ocupado}
            >
              <Icono nombre="reintentar" />
              Reintentar
            </button>
          )}
          {o.error.ingresar && (
            <a className="boton boton-secundario boton-chico" href="/auth/ingresar">
              Ingresar
            </a>
          )}
        </div>
      )}
      {o.aviso}
      {avisoExpresion && (
        <p role="alert" className="mensaje mensaje-info pz-entrada-aviso">
          <Icono nombre="aviso" />
          <span>{avisoExpresion}</span>
        </p>
      )}
      {o.acciones.length > 0 && (
        <div className="pz-rapidas" role="group" aria-label="Acciones rápidas del Tutor">
          {o.acciones.map((a) => (
            <button key={a} type="button" className="pz-rapida" disabled={ocupado || !o.hidratado} onClick={() => o.alEnviar(a)}>
              {ACCIONES[a].texto}
            </button>
          ))}
        </div>
      )}
      <form
        className="pz-consulta"
        method="post"
        aria-busy={ocupado}
        onSubmit={(e) => {
          e.preventDefault();
          enviarCompuesto();
        }}
      >
        {o.fichas.length > 0 && (
          <ul className="pz-fichas" aria-label="Se enviará con tu pregunta">
            {o.fichas.map((f) => (
              <li key={f.id} className="pz-ficha" title={f.detalle}>
                <Icono nombre={f.icono} tamano={16} />
                <span className="pz-ficha-texto">{f.texto}</span>
                <button type="button" className="pz-ficha-quitar" onClick={f.quitar}>
                  <Icono nombre="cerrar" tamano={14} />
                  <span className="visually-hidden">Quitar: {f.texto}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {expresiones.size > 0 && (
          <ul className="pz-fichas pz-expresiones" aria-label="Expresiones del mensaje">
            {[...expresiones].map(([n, r]) => (
              <li key={n} className="pz-ficha pz-ficha-expresion">
                <button type="button" className="pz-expresion" aria-pressed={edicion?.n === n} onClick={() => editarExpresion(n)}>
                  <span className="pz-expresion-marca" aria-hidden="true">
                    {marca(n)}
                  </span>
                  <span aria-hidden="true">
                    <FormulaSegura latex={aLatex(r)} />
                  </span>
                  <span className="visually-hidden">
                    Editar la expresión {n}: {aLectura(r)}
                  </span>
                </button>
                <button type="button" className="pz-ficha-quitar" onClick={() => quitarExpresion(n)}>
                  <Icono nombre="cerrar" tamano={14} />
                  <span className="visually-hidden">Quitar la expresión {n}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="pz-consulta-fila">
          <div className="pz-mas">
            <button
              ref={botonMas}
              type="button"
              className="pz-boton-mas"
              aria-expanded={mas}
              aria-controls={`${id}-mas`}
              aria-haspopup="menu"
              disabled={o.opcionesMas.length === 0}
              title="Agregar fuentes, recursos o contenido de la pizarra"
              onClick={() => setMas((v) => !v)}
            >
              <Icono nombre="mas" />
              <span className="visually-hidden">Agregar a la pregunta</span>
            </button>
            {mas && (
              <div ref={menuMas} id={`${id}-mas`} className="pz-menu pz-menu-mas" role="menu" aria-label="Agregar a la pregunta" onKeyDown={(e) => navegarMenu(e, menuMas, () => setMas(false), botonMas)}>
                {o.opcionesMas.map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMas(false);
                      op.elegir();
                    }}
                  >
                    <Icono nombre={op.icono} />
                    <span>
                      <span className="pz-menu-nombre">{op.texto}</span>
                      <span className="pz-menu-ayuda">{op.ayuda}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            ref={botonSigma}
            type="button"
            className="pz-boton-mas pz-boton-sigma"
            aria-expanded={!!edicion}
            aria-controls={edicion ? `${id}-editor` : undefined}
            disabled={!o.hidratado}
            title="Escribir una expresión: fracciones, integrales, matrices, química… (selecciona una expresión o un texto para editarlo)"
            // Al pulsarlo, el campo no pierde la selección que se va a convertir o reemplazar.
            onPointerDown={(e) => e.preventDefault()}
            onPointerEnter={precargarEditor}
            onFocus={precargarEditor}
            onClick={() => (edicion ? cancelarExpresion() : abrirEditor())}
          >
            <Icono nombre="sigma" />
            <span className="visually-hidden">Escribir una expresión matemática o química</span>
          </button>
          {o.acciones.length > 0 && (
            <div className="pz-ayuda">
              <button
                ref={botonAyuda}
                type="button"
                className="pz-boton-mas"
                aria-expanded={ayuda}
                aria-controls={`${id}-ayuda`}
                aria-haspopup="menu"
                disabled={ocupado || !o.hidratado}
                title="Ayuda del Tutor: pista, siguiente paso, otro ejemplo…"
                onClick={() => setAyuda((v) => !v)}
              >
                <Icono nombre="idea" />
                <span className="visually-hidden">Ayuda del Tutor</span>
              </button>
              {ayuda && (
                <div ref={menuAyuda} id={`${id}-ayuda`} className="pz-menu pz-menu-ayuda" role="menu" aria-label="Ayuda del Tutor" onKeyDown={(e) => navegarMenu(e, menuAyuda, () => setAyuda(false), botonAyuda)}>
                  {o.acciones.map((a) => (
                    <button
                      key={a}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAyuda(false);
                        o.alEnviar(a);
                      }}
                    >
                      <span className="pz-menu-nombre">{ACCIONES[a].texto}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <label htmlFor={`${id}-pregunta`} className="visually-hidden">
            Tu pregunta al Tutor
          </label>
          <textarea
            ref={o.campo}
            id={`${id}-pregunta`}
            rows={1}
            maxLength={o.maximo}
            value={o.pregunta}
            onChange={(e) => {
              // Borrar una marca quita su expresión; una marca pegada sin expresión se descarta.
              const s = expresiones.size || /[①-⑩]/u.test(e.target.value) ? sincronizar(e.target.value, expresiones) : null;
              if (s) escribir(s.texto, s.expresiones);
              else {
                propio.current = e.target.value;
                o.setPregunta(e.target.value);
              }
              setAvisoExpresion(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={MODOS[o.modo].api === 'PISTA' ? 'Escribe tu duda…' : 'Pregunta al Tutor…'}
            aria-describedby={`${id}-info`}
          />
          {ocupado ? (
            <button type="button" className="boton boton-secundario pz-enviar" onClick={o.alCancelar}>
              <Icono nombre="detener" />
              <span className="pz-enviar-texto">Cancelar</span>
            </button>
          ) : (
            <button type="submit" className="boton boton-primario pz-enviar" disabled={!o.hidratado || !o.pregunta.trim()}>
              <Icono nombre="enviar" />
              <span className="pz-enviar-texto">Enviar</span>
            </button>
          )}
        </div>
        <div className="pz-consulta-pie" data-ocupado={ocupado || undefined}>
          <p id={`${id}-info`} className="pz-info">
            {ocupado ? (
              <span className="pz-proceso" role="status">
                <span className="girador keep-motion" aria-hidden="true" />
                {o.estadoProceso}
              </span>
            ) : (
              <>
                {o.info} <span className="solo-escritorio">Enter envía · Mayús + Enter, otra línea.</span>
              </>
            )}
          </p>
          {!ocupado && o.ultima}
        </div>
      </form>
      {edicion && (
        <div id={`${id}-editor`} className="pz-editor" style={altoEditor ? ({ '--ec-alto-max': `${altoEditor}px` } as CSSProperties) : undefined}>
          {/* La primera vez se descarga el panel (carga diferida); mientras tanto, un aviso breve en su lugar. */}
          <Suspense
            fallback={
              <p className="ec-editor ec-cargando" role="status">
                Abriendo el editor…
              </p>
            }
          >
            <EditorCientifico
              key={`${edicion.n}-${edicion.existente}`}
              inicial={edicion.inicial}
              titulo={edicion.existente ? `Editar la expresión ${marca(edicion.n)}` : 'Escribir una expresión'}
              textoConfirmar={edicion.existente ? 'Guardar' : 'Insertar'}
              contexto={o.contextoCientifico}
              alConfirmar={confirmarExpresion}
              alCancelar={cancelarExpresion}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
}
