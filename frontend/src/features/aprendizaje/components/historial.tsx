'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Dialogo, MenuAcciones, type Carpeta, type Elemento, type TipoPizarra } from '@/features/carpetas';
import { crearCarpeta, listarCarpetas, listarElementos, moverElemento, ServicioNoDisponible } from '@/features/carpetas';
import { Icono } from '@/components/ui/iconos';
import { tituloDePregunta } from '@/features/bloques';
import { mensajeDeError } from '@/lib/api-cliente';
import { EmpezarTema } from './empezar-tema';
import type { Sesion, Tema } from '../tipos';

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', timeZone: 'America/Lima' });
export const NOMBRE_PIZARRA: Record<TipoPizarra, string> = { NUMERICA: 'Pizarra numérica', TEXTO: 'Pizarra de letras' };

type Conversacion = { id: string; tipo: 'TEMA' | 'SESION'; titulo: string; href: string; fecha: string; sesiones: number };
type Estado = { carga: 'cargando' | 'listo' | 'no-disponible' | 'error'; carpetas: Carpeta[]; elementos: Map<string, Elemento[]> };

/**
 * Historial de conversaciones: las conversaciones agrupadas por asignatura (carpetas propias, por curso) y las sueltas.
 * Cada tarjeta se abre con un clic. Al crear una asignatura se pregunta si habrá cálculos numéricos: eso define la
 * pizarra de sus conversaciones (numérica o de letras) y se guarda en la carpeta (API 12.1).
 */
export function HistorialConversaciones({ temas, sesiones }: { temas: Tema[]; sesiones: Sesion[] }) {
  const router = useRouter();
  const parametros = useSearchParams();
  const abiertaId = parametros.get('carpeta');
  const [estado, setEstado] = useState<Estado>({ carga: 'cargando', carpetas: [], elementos: new Map() });
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    try {
      const carpetas = await listarCarpetas('APRENDIZAJE', 'ACTIVA');
      const listas = await Promise.all(carpetas.map(async (c) => [c.id, await listarElementos(c.id).catch(() => [] as Elemento[])] as const));
      setEstado({ carga: 'listo', carpetas, elementos: new Map(listas) });
    } catch (e) {
      if (e instanceof ServicioNoDisponible) setEstado((s) => ({ ...s, carga: 'no-disponible' }));
      else {
        setError(mensajeDeError(e));
        setEstado((s) => ({ ...s, carga: 'error' }));
      }
    }
  }, []);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  // Conversaciones: cada tema reúne sus sesiones; las sesiones sin tema van solas.
  const conversaciones = useMemo(() => {
    const porTema = new Map<string, Sesion[]>();
    for (const s of sesiones) if (s.espacioId) porTema.set(s.espacioId, [...(porTema.get(s.espacioId) ?? []), s]);
    const deTemas: Conversacion[] = temas.map((t) => {
      const lista = (porTema.get(t.id) ?? []).sort((a, b) => b.actualizadaEn.localeCompare(a.actualizadaEn));
      return { id: t.id, tipo: 'TEMA', titulo: t.titulo, href: `/espacios/${t.id}`, fecha: lista[0]?.actualizadaEn ?? '', sesiones: lista.length };
    });
    const sueltas: Conversacion[] = sesiones
      .filter((s) => !s.espacioId || !temas.some((t) => t.id === s.espacioId))
      .map((s) => ({ id: s.id, tipo: 'SESION', titulo: s.titulo, href: `/tutor/${s.id}`, fecha: s.actualizadaEn, sesiones: 1 }));
    return [...deTemas, ...sueltas].sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [temas, sesiones]);

  const enCarpeta = useMemo(() => new Set([...estado.elementos.values()].flat().map((e) => e.id)), [estado.elementos]);
  const abierta = estado.carpetas.find((c) => c.id === abiertaId) ?? null;
  const raiz = estado.carpetas.filter((c) => c.padreId === (abierta?.id ?? null));
  const delaCarpeta = abierta ? conversaciones.filter((c) => (estado.elementos.get(abierta.id) ?? []).some((e) => e.id === c.id)) : [];
  const sueltas = conversaciones.filter((c) => !enCarpeta.has(c.id));
  const ir = (id: string | null) => router.push(id ? `/aprendizaje?carpeta=${id}` : '/aprendizaje', { scroll: false });

  const mover = async (c: Conversacion, carpeta: Carpeta) => {
    setError('');
    try {
      await moverElemento(carpeta.id, { id: c.id, tipo: c.tipo });
      await cargar();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  const menuMover = (c: Conversacion) =>
    estado.carpetas.length > 0 ? (
      <MenuAcciones
        etiqueta={`Opciones de «${tituloDePregunta(c.titulo)}»`}
        acciones={estado.carpetas
          .filter((f) => f.id !== abierta?.id)
          .map((f) => ({ texto: `Mover a ${f.nombre}`, icono: 'carpeta' as const, alElegir: () => void mover(c, f) }))}
      />
    ) : null;

  return (
    <div className="pagina historial-conversaciones">
      <header className="historial-cabecera">
        <div>
          {abierta ? (
            <nav aria-label="Migas de pan" className="estudio-migas">
              <ol>
                <li>
                  <Link href="/aprendizaje">Historial de conversaciones</Link>
                </li>
                {estado.carpetas
                  .filter((f) => f.id === abierta.padreId)
                  .map((f) => (
                    <li key={f.id}>
                      <Link href={`/aprendizaje?carpeta=${f.id}`}>{f.nombre}</Link>
                    </li>
                  ))}
                <li>
                  <span aria-current="page">{abierta.nombre}</span>
                </li>
              </ol>
            </nav>
          ) : null}
          <h1>{abierta ? abierta.nombre : 'Historial de conversaciones'}</h1>
          <p className="suave">
            {abierta
              ? `${NOMBRE_PIZARRA[abierta.pizarra]}: ${abierta.pizarra === 'NUMERICA' ? 'cuadrícula, ecuaciones, gráficos y modos de resolución.' : 'lectura, notas, esquemas y líneas de tiempo.'}`
              : 'Tus conversaciones con el Tutor, por asignatura. Crea una carpeta por curso para tenerlas ordenadas.'}
          </p>
        </div>
        <div className="historial-acciones">
          <button type="button" className="boton boton-secundario" onClick={() => setCreando(true)} disabled={estado.carga !== 'listo'}>
            <Icono nombre="carpeta" tamano={18} />
            {abierta ? 'Nueva subcarpeta' : 'Nueva carpeta'}
          </button>
          {!abierta && (
            <Link href="/inicio?empezar=1" className="boton boton-primario">
              <Icono nombre="mas" tamano={18} />
              Nueva conversación
            </Link>
          )}
        </div>
      </header>

      {error && (
        <p role="alert" className="mensaje mensaje-error">
          <Icono nombre="aviso" />
          <span>{error}</span>
        </p>
      )}
      {estado.carga === 'no-disponible' && <p className="mensaje mensaje-info">Las carpetas no están disponibles por ahora: tus conversaciones se muestran sin agrupar.</p>}

      {abierta && (
        <section className="historial-nueva" aria-label={`Nueva conversación en ${abierta.nombre}`}>
          <Suspense>
            <EmpezarTema compacto titulo={`Nueva conversación en ${abierta.nombre}`} carpetaId={abierta.id} placeholder={abierta.pizarra === 'NUMERICA' ? 'Por ejemplo: resolver ecuaciones de segundo grado' : 'Por ejemplo: las causas de la Primera Guerra Mundial'} />
          </Suspense>
        </section>
      )}

      {(raiz.length > 0 || (!abierta && estado.carga === 'listo')) && (
        <section className="historial-seccion" aria-labelledby="titulo-carpetas">
          <h2 id="titulo-carpetas">{abierta ? 'Subcarpetas' : 'Asignaturas'}</h2>
          {raiz.length === 0 ? (
            <button type="button" className="carpeta-vacia" onClick={() => setCreando(true)}>
              <Icono nombre="carpeta" tamano={24} />
              <span>
                <span className="carpeta-vacia-titulo">Crea tu primera carpeta</span>
                <span className="suave">Una por curso: Matemáticas, Historia, Química… Tus conversaciones quedan ordenadas y cada una usa la pizarra adecuada.</span>
              </span>
            </button>
          ) : (
            <ul className="carpetas-tarjetas">
              {raiz.map((c) => (
                <li key={c.id}>
                  <Link className="carpeta-tarjeta" href={`/aprendizaje?carpeta=${c.id}`} data-pizarra={c.pizarra}>
                    <Icono nombre="carpeta" tamano={28} />
                    <span className="carpeta-tarjeta-nombre">{c.nombre}</span>
                    <span className="carpeta-tarjeta-meta">
                      {NOMBRE_PIZARRA[c.pizarra]} · {c.elementos} {c.elementos === 1 ? 'conversación' : 'conversaciones'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="historial-seccion" aria-labelledby="titulo-conversaciones">
        <h2 id="titulo-conversaciones">{abierta ? 'Conversaciones' : estado.carpetas.length ? 'Conversaciones sueltas' : 'Conversaciones'}</h2>
        {(abierta ? delaCarpeta : sueltas).length === 0 ? (
          <p className="suave">{abierta ? 'Aún no hay conversaciones en esta carpeta. Escribe arriba para empezar la primera.' : conversaciones.length ? 'Todas tus conversaciones están en carpetas.' : 'Aún no tienes conversaciones. Empieza una desde Inicio.'}</p>
        ) : (
          <ul className="conversaciones-tarjetas">
            {(abierta ? delaCarpeta : sueltas).map((c) => (
              <li key={c.id} className="conversacion-tarjeta">
                <Link href={c.href} className="conversacion-enlace">
                  <Icono nombre="conversaciones" tamano={20} />
                  <span className="conversacion-texto">
                    <span className="conversacion-titulo">{tituloDePregunta(c.titulo)}</span>
                    <span className="conversacion-meta">
                      {c.fecha ? fecha(c.fecha) : 'Sin preguntas todavía'}
                      {c.tipo === 'TEMA' && c.sesiones > 1 ? ` · ${c.sesiones} sesiones` : ''}
                    </span>
                  </span>
                </Link>
                {menuMover(c)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <DialogoCarpeta abierto={creando} padre={abierta} alCerrar={() => setCreando(false)} alCrear={async (c) => {
        await cargar();
        setCreando(false);
        if (!abierta) ir(c.id);
      }} />
    </div>
  );
}

/** Crear una carpeta (asignatura o curso): nombre y la pregunta que decide la pizarra. */
function DialogoCarpeta({ abierto, padre, alCerrar, alCrear }: { abierto: boolean; padre: Carpeta | null; alCerrar: () => void; alCrear: (c: Carpeta) => Promise<void> }) {
  const id = useId();
  const [nombre, setNombre] = useState('');
  const [numerica, setNumerica] = useState<boolean | null>(padre ? padre.pizarra === 'NUMERICA' : null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  useEffect(() => {
    if (abierto) {
      setNombre('');
      setNumerica(padre ? padre.pizarra === 'NUMERICA' : null);
      setError('');
    }
  }, [abierto, padre]);
  return (
    <Dialogo abierto={abierto} titulo={padre ? `Nueva subcarpeta en ${padre.nombre}` : 'Nueva carpeta'} descripcion="Una carpeta por curso o asignatura." alCerrar={alCerrar}>
      <form
        className="dialogo-cuerpo"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!nombre.trim()) return setError('Escribe el nombre de la carpeta.');
          if (numerica === null) return setError('Indica si habrá cálculos numéricos.');
          setEnviando(true);
          setError('');
          try {
            const c = await crearCarpeta({ modulo: 'APRENDIZAJE', nombre: nombre.trim().slice(0, 80), pizarra: numerica ? 'NUMERICA' : 'TEXTO', ...(padre ? { padreId: padre.id } : {}) });
            await alCrear(c);
          } catch (er) {
            setError(mensajeDeError(er));
          } finally {
            setEnviando(false);
          }
        }}
      >
        <div className="campo">
          <label htmlFor={`${id}-nombre`}>Nombre</label>
          <input id={`${id}-nombre`} value={nombre} maxLength={80} autoFocus placeholder="Por ejemplo: Matemáticas" onChange={(e) => setNombre(e.target.value)} />
        </div>
        <fieldset className="pregunta-pizarra">
          <legend>¿Habrá cálculos numéricos?</legend>
          <label data-elegida={numerica === true || undefined}>
            <input type="radio" name={`${id}-tipo`} checked={numerica === true} onChange={() => setNumerica(true)} />
            <span>
              <span className="pregunta-pizarra-nombre">Sí, con cálculos</span>
              <span className="suave">Pizarra numérica: cuadrícula, ecuaciones, gráficos y modos para resolver paso a paso.</span>
            </span>
          </label>
          <label data-elegida={numerica === false || undefined}>
            <input type="radio" name={`${id}-tipo`} checked={numerica === false} onChange={() => setNumerica(false)} />
            <span>
              <span className="pregunta-pizarra-nombre">No, es de letras</span>
              <span className="suave">Pizarra de letras: lectura, notas, esquemas y líneas de tiempo.</span>
            </span>
          </label>
        </fieldset>
        {error && (
          <p className="campo-error" role="alert">
            {error}
          </p>
        )}
        <div className="acciones">
          <button type="submit" className="boton boton-primario" disabled={enviando}>
            {enviando ? 'Creando…' : 'Crear carpeta'}
          </button>
          <button type="button" className="boton boton-terciario" onClick={alCerrar}>
            Cancelar
          </button>
        </div>
      </form>
    </Dialogo>
  );
}

