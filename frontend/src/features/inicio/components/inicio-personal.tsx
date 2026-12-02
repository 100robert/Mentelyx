import Link from 'next/link';
import { Suspense } from 'react';
import { EmpezarTema, type Sesion, type Tema } from '@/features/aprendizaje';
import { Preparaciones } from '@/features/examenes';
import { EXPERIENCIAS_DISPONIBLES } from '@/features/experiencias';
import { Icono } from '@/components/ui/iconos';
import { MiniaturaPizarra, type Miniatura } from './miniaturas';

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', timeZone: 'America/Lima' });

/** Galería para explorar (contenido preparado por Mentelyx, rotulado como ejemplo dentro de cada pizarra). */
const GALERIA: Array<{ id: string; titulo: string; texto: string; items: Array<{ clave: string; miniatura: Miniatura }> }> = [
  {
    id: 'ejercicios',
    titulo: 'Ejercicios resueltos',
    texto: 'Paso a paso, con la pizarra y gráficos que puedes mover.',
    items: [
      { clave: 'derivadas', miniatura: 'grafico' },
      { clave: 'documento', miniatura: 'documento' },
    ],
  },
  {
    id: '3d',
    titulo: 'Diseños 3D explicativos',
    texto: 'Gira, separa las piezas y mira cómo funciona por dentro.',
    items: [
      { clave: 'motor', miniatura: 'modelo' },
      { clave: 'galeria', miniatura: 'molecula' },
    ],
  },
  {
    id: 'ilustraciones',
    titulo: 'Ilustraciones',
    texto: 'Obras, líneas de tiempo y esquemas para leer y anotar.',
    items: [
      { clave: 'obra', miniatura: 'obra' },
      { clave: 'turquia', miniatura: 'linea' },
    ],
  },
];

/**
 * Inicio personal, como la pantalla de inicio de Figma o Miro: un campo grande y centrado para empezar (la prioridad),
 * prepararse para un examen siempre a la vista, las pizarras recientes como tarjetas que se abren con un clic (sin
 * botones extra) y una galería para explorar ejercicios resueltos, diseños 3D e ilustraciones.
 */
export function InicioPersonal({ temas, sesiones }: { temas: Tema[]; sesiones: Sesion[] }) {
  const temaDe = (id: string | null) => temas.find((t) => t.id === id);
  const recientes = [...sesiones].sort((a, b) => b.actualizadaEn.localeCompare(a.actualizadaEn)).slice(0, 8);
  const resumen = (clave: string) => EXPERIENCIAS_DISPONIBLES.find((e) => e.clave === clave);

  return (
    <div className="pagina pagina-inicio inicio-lienzos">
      <h1 className="visually-hidden">Tu inicio</h1>
      <section className="inicio-hero" aria-label="Empezar a aprender">
        <Suspense>
          <EmpezarTema
            className="empezar-hero"
            titulo="¿Qué quieres aprender hoy?"
            placeholder="Escribe un tema, una duda o un ejercicio: por ejemplo, cómo funcionan los agujeros negros"
            extra={
              <p className="inicio-hero-acciones">
                <span className="suave">¿Tienes un examen cerca?</span>
                <Link href="/examenes?nueva=1" className="boton boton-secundario">
                  <Icono nombre="examen" tamano={18} />
                  Prepararme para un examen
                </Link>
              </p>
            }
          />
        </Suspense>
      </section>

      {recientes.length > 0 && (
        <section className="inicio-seccion" aria-labelledby="titulo-recientes">
          <div className="inicio-seccion-cabecera">
            <h2 id="titulo-recientes">Tus pizarras recientes</h2>
            <Link href="/aprendizaje" className="enlace-accion">
              Ver el historial
            </Link>
          </div>
          <ul className="lienzos">
            {recientes.map((s, k) => {
              const tema = temaDe(s.espacioId);
              return (
                <li key={s.id}>
                  <Link className="lienzo-tarjeta" href={tema ? `/espacios/${tema.id}?sesion=${s.id}` : `/tutor/${s.id}`}>
                    <MiniaturaPizarra tipo="pizarra-letras" />
                    <span className="lienzo-tarjeta-texto">
                      {k === 0 && <span className="lienzo-etiqueta">Continúa donde lo dejaste</span>}
                      <span className="lienzo-titulo">{s.titulo}</span>
                      <span className="lienzo-meta">
                        {tema ? `${tema.titulo} · ` : ''}
                        {fecha(s.actualizadaEn)}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="inicio-seccion" aria-labelledby="titulo-explorar">
        <div className="inicio-seccion-cabecera">
          <h2 id="titulo-explorar">Explora y aprende</h2>
          <Link href="/aprendizaje/experiencias" className="enlace-accion">
            Ver todo
          </Link>
        </div>
        {GALERIA.map((g) => (
          <div key={g.id} className="galeria-grupo" role="group" aria-labelledby={`galeria-${g.id}`}>
            <div className="galeria-grupo-cabecera">
              <h3 id={`galeria-${g.id}`}>{g.titulo}</h3>
              <p className="suave">{g.texto}</p>
            </div>
            <ul className="lienzos lienzos-galeria">
              {g.items.map((i) => {
                const e = resumen(i.clave);
                if (!e) return null;
                return (
                  <li key={i.clave}>
                    <Link className="lienzo-tarjeta" href={`/aprendizaje/experiencias/${e.clave}`}>
                      <MiniaturaPizarra tipo={i.miniatura} />
                      <span className="lienzo-tarjeta-texto">
                        <span className="lienzo-etiqueta">{e.disciplina}</span>
                        <span className="lienzo-titulo">{e.titulo}</span>
                        <span className="lienzo-meta">{e.descripcion}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>

      <section className="inicio-seccion" aria-labelledby="titulo-examenes">
        <div className="inicio-seccion-cabecera">
          <h2 id="titulo-examenes">Tus exámenes</h2>
        </div>
        <Suspense>
          <Preparaciones compacta />
        </Suspense>
      </section>
    </div>
  );
}
