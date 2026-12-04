'use client';

import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  CONDICIONES_TUTORIA_VERSION,
  MAX_BYTES_ARCHIVO_HABILITACION,
  NIVELES_EDUCATIVOS,
  NOMBRE_DOCUMENTO,
  NOMBRE_GRADO,
  NOMBRE_MODALIDAD,
  NOMBRE_NIVEL,
  type EstadoSolicitud,
  type EstadosHabilitacion,
  type NivelEducativo,
  type PerfilDocente,
} from '@mentelyx/contratos';
import { Icono } from '@/components/ui/iconos';
import { apiCliente, ErrorApi, mensajeDeError } from '@/lib/api-cliente';

type Aviso = { tipo: 'ok' | 'error'; texto: string } | null;

const ESTADO: Record<EstadoSolicitud, { texto: string; clase: string }> = {
  NO_SOLICITADA: { texto: 'Sin solicitar', clase: '' },
  PENDIENTE: { texto: 'En curso', clase: 'etiqueta-pendiente' },
  SUBSANACION: { texto: 'Requiere corrección', clase: 'etiqueta-pendiente' },
  APROBADA: { texto: 'Aprobada', clase: 'etiqueta-fuentes' },
  RECHAZADA: { texto: 'Rechazada', clase: 'etiqueta-alerta' },
  VENCIDA: { texto: 'Vencida', clase: 'etiqueta-alerta' },
  REVOCADA: { texto: 'Revocada', clase: 'etiqueta-alerta' },
};
const Estado = ({ estado }: { estado: EstadoSolicitud }) => <span className={`etiqueta ${ESTADO[estado].clase}`}>{ESTADO[estado].texto}</span>;
const ACEPTA = 'application/pdf,image/jpeg,image/png';

function mensajeHabilitacion(e: unknown): string {
  if (e instanceof ErrorApi) {
    if (e.code === 'ARCHIVO_DEMASIADO_GRANDE') return 'Cada archivo puede pesar hasta 10 MB.';
    if (e.code === 'TIPO_ARCHIVO_NO_PERMITIDO') return 'Sube el documento en PDF, JPG o PNG.';
  }
  return mensajeDeError(e);
}

function MensajeAviso({ aviso }: { aviso: Aviso }) {
  if (!aviso) return null;
  return (
    <p role={aviso.tipo === 'error' ? 'alert' : 'status'} className={`mensaje ${aviso.tipo === 'error' ? 'mensaje-error' : 'mensaje-exito'}`}>
      <Icono nombre={aviso.tipo === 'error' ? 'aviso' : 'listo'} />
      <span>{aviso.texto}</span>
    </p>
  );
}

/** Envía un formulario y refresca los estados desde el servidor; nada se da por hecho en el navegador. */
function useEnvio() {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);
  const enviar = async (accion: () => Promise<unknown>, exito: string) => {
    setOcupado(true);
    setAviso(null);
    try {
      await accion();
      setAviso({ tipo: 'ok', texto: exito });
      router.refresh();
      return true;
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeHabilitacion(e) });
      return false;
    } finally {
      setOcupado(false);
    }
  };
  return { ocupado, aviso, enviar };
}

function archivosValidos(lista: FileList | null, max: number): string | null {
  if (!lista || lista.length === 0) return 'Adjunta el archivo del documento.';
  if (lista.length > max) return max === 1 ? 'Adjunta un solo archivo.' : `Adjunta hasta ${max} archivos.`;
  for (const f of Array.from(lista)) if (f.size > MAX_BYTES_ARCHIVO_HABILITACION) return 'Cada archivo puede pesar hasta 10 MB.';
  return null;
}

function Seccion({ id, titulo, estado, children }: { id: string; titulo: string; estado?: EstadoSolicitud; children: ReactNode }) {
  return (
    <section className="bloque habilitacion-seccion" aria-labelledby={id}>
      <div className="bloque-cabecera">
        <h2 id={id} className="titulo-bloque">
          {titulo}
        </h2>
        {estado && <Estado estado={estado} />}
      </div>
      {children}
    </section>
  );
}

// --- Perfil docente (RF-19, RF-57) ---

export function PerfilDocenteFormulario({ inicial }: { inicial: PerfilDocente }) {
  const id = useId();
  const { ocupado, aviso, enviar } = useEnvio();
  const libre = inicial.modalidad === 'LIBRE';
  const p = inicial.perfil;
  const lista = (texto: string) =>
    texto
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const cuerpo = libre
      ? { modalidad: 'LIBRE', temas: lista(String(f.get('temas') ?? '')), experiencia: String(f.get('experiencia') ?? '') }
      : { modalidad: 'NIVEL_ACADEMICO', niveles: f.getAll('niveles').map(String), asignaturas: lista(String(f.get('asignaturas') ?? '')), formacionDeclarada: String(f.get('formacion') ?? '') };
    await enviar(() => apiCliente('/docentes/me/perfil', { metodo: 'PUT', cuerpo }), 'Perfil guardado.');
  }

  return (
    <form className="formulario" onSubmit={guardar}>
      <p>
        Modalidad: <strong>{NOMBRE_MODALIDAD[inicial.modalidad]}</strong>.{' '}
        {libre ? 'Enseñas los temas que dominas; esta modalidad no muestra títulos ni grados.' : 'Los títulos que declares solo se mostrarán como verificados cuando los revisemos.'}
      </p>
      {libre ? (
        <>
          <div className="campo">
            <label htmlFor={`${id}-t`}>Temas que enseñas</label>
            <input id={`${id}-t`} name="temas" required maxLength={900} defaultValue={p?.modalidad === 'LIBRE' ? p.temas.join(', ') : ''} aria-describedby={`${id}-ta`} />
            <p id={`${id}-ta`} className="campo-ayuda">
              Sepáralos con comas (hasta 10). Por ejemplo: álgebra, geometría.
            </p>
          </div>
          <div className="campo">
            <label htmlFor={`${id}-e`}>Tu experiencia</label>
            <textarea id={`${id}-e`} name="experiencia" maxLength={1000} rows={4} defaultValue={p?.modalidad === 'LIBRE' ? p.experiencia : ''} />
          </div>
        </>
      ) : (
        <>
          <fieldset className="campo">
            <legend>Niveles que enseñas</legend>
            <div className="opciones-pastilla">
              {NIVELES_EDUCATIVOS.map((n) => (
                <label key={n} className="pastilla">
                  <input type="checkbox" name="niveles" value={n} defaultChecked={p?.modalidad === 'NIVEL_ACADEMICO' && p.niveles.includes(n)} /> {NOMBRE_NIVEL[n]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="campo">
            <label htmlFor={`${id}-a`}>Áreas o asignaturas</label>
            <input id={`${id}-a`} name="asignaturas" required maxLength={900} defaultValue={p?.modalidad === 'NIVEL_ACADEMICO' ? p.asignaturas.join(', ') : ''} aria-describedby={`${id}-aa`} />
            <p id={`${id}-aa`} className="campo-ayuda">
              Sepáralas con comas (hasta 10).
            </p>
          </div>
          <div className="campo">
            <label htmlFor={`${id}-f`}>Formación declarada</label>
            <textarea id={`${id}-f`} name="formacion" maxLength={1000} rows={3} defaultValue={p?.modalidad === 'NIVEL_ACADEMICO' ? p.formacionDeclarada : ''} />
          </div>
        </>
      )}
      <button type="submit" className="boton boton-secundario" disabled={ocupado} aria-busy={ocupado}>
        {ocupado ? 'Guardando…' : 'Guardar el perfil'}
      </button>
      <MensajeAviso aviso={aviso} />
    </form>
  );
}

// --- Verificación de identidad ---

function FormularioIdentidad({ subsanacion }: { subsanacion: boolean }) {
  const id = useId();
  const { ocupado, aviso, enviar } = useEnvio();
  const [error, setError] = useState<string | null>(null);

  async function enviarIdentidad(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const archivos = (form.elements.namedItem('archivo') as HTMLInputElement).files;
    const problema = archivosValidos(archivos, 2);
    setError(problema);
    if (problema) return;
    const f = new FormData(form);
    f.set('declaracionVeracidad', 'true');
    if (await enviar(() => apiCliente('/habilitacion/verificaciones-documentales', { metodo: 'POST', cuerpo: f }), 'Recibimos tu documento. Una persona lo revisará.')) form.reset();
  }

  return (
    <form className="formulario" onSubmit={enviarIdentidad}>
      <div className="habilitacion-columnas">
        <div className="campo">
          <label htmlFor={`${id}-t`}>Tipo de documento</label>
          <select id={`${id}-t`} name="tipoDocumento" required defaultValue="DNI">
            {(Object.keys(NOMBRE_DOCUMENTO) as Array<keyof typeof NOMBRE_DOCUMENTO>).map((t) => (
              <option key={t} value={t}>
                {NOMBRE_DOCUMENTO[t]}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={`${id}-n`}>Número</label>
          <input id={`${id}-n`} name="numeroDocumento" required minLength={6} maxLength={12} autoComplete="off" />
        </div>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-nd`}>Nombre completo, tal como aparece en el documento</label>
        <input id={`${id}-nd`} name="nombreEnDocumento" required minLength={2} maxLength={160} autoComplete="name" />
      </div>
      <div className="campo">
        <label htmlFor={`${id}-a`}>Fotos o PDF del documento (anverso y reverso)</label>
        <input id={`${id}-a`} name="archivo" type="file" accept={ACEPTA} multiple required aria-describedby={`${id}-aa`} />
        <p id={`${id}-aa`} className="campo-ayuda">
          Hasta 2 archivos PDF, JPG o PNG de 10 MB como máximo. Se guardan en un espacio privado y nunca se envían a la inteligencia artificial.
        </p>
      </div>
      <label className="habilitacion-casilla">
        <input type="checkbox" required /> Declaro que los datos y el documento son verdaderos y me pertenecen.
      </label>
      {error && (
        <p role="alert" className="campo-error">
          {error}
        </p>
      )}
      <button type="submit" className="boton boton-primario" disabled={ocupado} aria-busy={ocupado}>
        {ocupado ? 'Enviando…' : subsanacion ? 'Enviar la corrección' : 'Enviar para verificar'}
      </button>
      <MensajeAviso aviso={aviso} />
    </form>
  );
}

// --- Credenciales académicas (solo Docente por nivel académico) ---

function FormularioCredencial({ corrige, alTerminar }: { corrige?: string; alTerminar?: () => void }) {
  const id = useId();
  const { ocupado, aviso, enviar } = useEnvio();
  const [error, setError] = useState<string | null>(null);

  async function enviarCredencial(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const problema = archivosValidos((form.elements.namedItem('archivo') as HTMLInputElement).files, 1);
    setError(problema);
    if (problema) return;
    const f = new FormData(form);
    if (corrige) f.set('solicitudId', corrige);
    if (await enviar(() => apiCliente('/habilitacion/credenciales-academicas', { metodo: 'POST', cuerpo: f }), 'Recibimos tu credencial. Una persona la revisará.')) {
      form.reset();
      alTerminar?.();
    }
  }

  return (
    <form className="formulario habilitacion-subformulario" onSubmit={enviarCredencial}>
      <div className="habilitacion-columnas">
        <div className="campo">
          <label htmlFor={`${id}-g`}>Grado</label>
          <select id={`${id}-g`} name="grado" required defaultValue="LICENCIATURA">
            {(Object.keys(NOMBRE_GRADO) as Array<keyof typeof NOMBRE_GRADO>).map((g) => (
              <option key={g} value={g}>
                {NOMBRE_GRADO[g]}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={`${id}-y`}>Año</label>
          <input id={`${id}-y`} name="anio" type="number" required min={1950} max={2100} inputMode="numeric" />
        </div>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-d`}>Denominación del título</label>
        <input id={`${id}-d`} name="denominacion" required minLength={2} maxLength={160} />
      </div>
      <div className="habilitacion-columnas">
        <div className="campo">
          <label htmlFor={`${id}-i`}>Institución</label>
          <input id={`${id}-i`} name="institucion" required minLength={2} maxLength={160} />
        </div>
        <div className="campo">
          <label htmlFor={`${id}-p`}>País</label>
          <input id={`${id}-p`} name="pais" required minLength={2} maxLength={60} defaultValue="Perú" />
        </div>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-a`}>Diploma o constancia</label>
        <input id={`${id}-a`} name="archivo" type="file" accept={ACEPTA} required />
        <p className="campo-ayuda">Un archivo PDF, JPG o PNG de 10 MB como máximo.</p>
      </div>
      {error && (
        <p role="alert" className="campo-error">
          {error}
        </p>
      )}
      <button type="submit" className="boton boton-secundario" disabled={ocupado} aria-busy={ocupado}>
        {ocupado ? 'Enviando…' : corrige ? 'Enviar la corrección' : 'Registrar la credencial'}
      </button>
      <MensajeAviso aviso={aviso} />
    </form>
  );
}

function Credenciales({ lista }: { lista: EstadosHabilitacion['credencialesAcademicas'] }) {
  const [corrigiendo, setCorrigiendo] = useState<string | null>(null);
  const [nueva, setNueva] = useState(lista.length === 0);
  return (
    <>
      <p>Tus títulos se mostrarán como verificados solo cuando una persona los revise. Declararlos no los acredita.</p>
      {lista.length > 0 && (
        <ul className="habilitacion-lista">
          {lista.map((c) => (
            <li key={c.id}>
              <div>
                <strong>
                  {NOMBRE_GRADO[c.grado]} — {c.denominacion}
                </strong>
                <span className="suave">{c.institucion}</span>
                {c.motivo && c.estado !== 'APROBADA' && <span className="suave">Motivo: {c.motivo}</span>}
              </div>
              <Estado estado={c.estado} />
              {c.estado === 'SUBSANACION' && (
                <button type="button" className="boton boton-secundario" onClick={() => setCorrigiendo(corrigiendo === c.id ? null : c.id)} aria-expanded={corrigiendo === c.id}>
                  Corregir
                </button>
              )}
              {corrigiendo === c.id && <FormularioCredencial corrige={c.id} alTerminar={() => setCorrigiendo(null)} />}
            </li>
          ))}
        </ul>
      )}
      {nueva ? (
        <FormularioCredencial alTerminar={() => setNueva(false)} />
      ) : (
        <button type="button" className="boton boton-secundario" onClick={() => setNueva(true)}>
          Agregar una credencial
        </button>
      )}
    </>
  );
}

// --- Autorización para enseñar ---

/** Condiciones de la autorización (actores, secciones 4 a 6). Su versión viaja con la solicitud. */
const CONDICIONES = [
  'La información que declaro es verdadera.',
  'Enseñaré solo los temas autorizados y no me presentaré con títulos o especialidades que no hayan sido verificados.',
  'Si atiendo a menores de edad, se aplicarán salvaguardas adicionales y una persona revisará mi solicitud.',
  'La autorización es revisable y puede revocarse.',
  'Pagar un plan docente no verifica mi identidad ni me autoriza a enseñar.',
];

const ESPERA: Record<'CORREO' | 'IDENTIDAD' | 'REVISION', string> = {
  CORREO: 'Falta verificar tu correo. Hazlo arriba y tu solicitud continuará sola.',
  IDENTIDAD: 'Falta la verificación de tu identidad. Cuando la aprobemos, tu solicitud continuará sola.',
  REVISION: 'Como atenderás a menores de edad, una persona revisa tu solicitud.',
};

function FormularioAutorizacion() {
  const id = useId();
  const { ocupado, aviso, enviar } = useEnvio();
  const [temas, setTemas] = useState([{ area: '', tema: '', nivel: 'SECUNDARIA' as NivelEducativo }]);

  async function solicitar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await enviar(
      () =>
        apiCliente('/habilitacion/solicitudes-tutoria', {
          metodo: 'POST',
          cuerpo: { temas, experienciaDeclarada: String(f.get('experiencia') ?? ''), atenderaMenores: f.get('menores') === 'si', aceptaCondiciones: { version: CONDICIONES_TUTORIA_VERSION } },
        }),
      'Recibimos tu solicitud.',
    );
  }

  return (
    <form className="formulario" onSubmit={solicitar}>
      <fieldset className="campo">
        <legend>Temas que enseñarás</legend>
        <ul className="habilitacion-temas">
          {temas.map((t, i) => (
            <li key={i} className="habilitacion-columnas">
              <div className="campo">
                <label htmlFor={`${id}-a${i}`}>Área</label>
                <input id={`${id}-a${i}`} required minLength={2} maxLength={80} value={t.area} onChange={(e) => setTemas(temas.map((x, j) => (j === i ? { ...x, area: e.target.value } : x)))} placeholder="Matemática" />
              </div>
              <div className="campo">
                <label htmlFor={`${id}-t${i}`}>Tema</label>
                <input id={`${id}-t${i}`} required minLength={2} maxLength={120} value={t.tema} onChange={(e) => setTemas(temas.map((x, j) => (j === i ? { ...x, tema: e.target.value } : x)))} placeholder="Álgebra" />
              </div>
              <div className="campo">
                <label htmlFor={`${id}-n${i}`}>Nivel</label>
                <select id={`${id}-n${i}`} value={t.nivel} onChange={(e) => setTemas(temas.map((x, j) => (j === i ? { ...x, nivel: e.target.value as NivelEducativo } : x)))}>
                  {NIVELES_EDUCATIVOS.map((n) => (
                    <option key={n} value={n}>
                      {NOMBRE_NIVEL[n]}
                    </option>
                  ))}
                </select>
              </div>
              {temas.length > 1 && (
                <button type="button" className="boton-icono" onClick={() => setTemas(temas.filter((_, j) => j !== i))}>
                  <Icono nombre="borrar" />
                  <span className="visually-hidden">Quitar el tema {i + 1}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
        {temas.length < 10 && (
          <button type="button" className="boton boton-secundario" onClick={() => setTemas([...temas, { area: '', tema: '', nivel: 'SECUNDARIA' }])}>
            Agregar otro tema
          </button>
        )}
      </fieldset>
      <div className="campo">
        <label htmlFor={`${id}-x`}>Tu experiencia enseñando estos temas</label>
        <textarea id={`${id}-x`} name="experiencia" required minLength={20} maxLength={1000} rows={4} />
      </div>
      <fieldset className="campo">
        <legend>¿Atenderás a menores de edad?</legend>
        <div className="opciones-pastilla">
          <label className="pastilla">
            <input type="radio" name="menores" value="no" required defaultChecked /> No
          </label>
          <label className="pastilla">
            <input type="radio" name="menores" value="si" /> Sí
          </label>
        </div>
        <p className="campo-ayuda">Si atenderás a menores, una persona revisará tu solicitud antes de aprobarla.</p>
      </fieldset>
      <fieldset className="campo">
        <legend>Condiciones</legend>
        <ul className="habilitacion-condiciones">
          {CONDICIONES.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <label className="habilitacion-casilla">
          <input type="checkbox" required /> Acepto estas condiciones.
        </label>
      </fieldset>
      <button type="submit" className="boton boton-primario" disabled={ocupado} aria-busy={ocupado}>
        {ocupado ? 'Enviando…' : 'Solicitar la autorización'}
      </button>
      <MensajeAviso aviso={aviso} />
    </form>
  );
}

const PUEDE_SOLICITAR = new Set<EstadoSolicitud>(['NO_SOLICITADA', 'SUBSANACION', 'RECHAZADA', 'REVOCADA', 'VENCIDA']);

/**
 * Habilitación para enseñar (ADR-099; API 2.4 y 4.5). Tres procesos con estados propios: identidad, credenciales
 * académicas (solo Docente por nivel académico) y autorización para enseñar. Cada envío se confirma con el servidor.
 */
export function PanelHabilitacion({ estados, correo }: { estados: EstadosHabilitacion; correo: ReactNode }) {
  const identidad = estados.verificacionDocumental;
  const autorizacion = estados.habilitacionTutoria;
  return (
    <>
      <Seccion id="hab-correo" titulo="1. Tu correo">
        {correo}
      </Seccion>

      <Seccion id="hab-identidad" titulo="2. Verificación de identidad" estado={identidad.estado}>
        {identidad.estado === 'APROBADA' && <p>Tu identidad está verificada.</p>}
        {identidad.estado === 'PENDIENTE' && <p>Recibimos tu documento. Una persona lo revisa: no hay una fuente oficial conectada para confirmarlo automáticamente.</p>}
        {identidad.motivo && (identidad.estado === 'SUBSANACION' || identidad.estado === 'RECHAZADA' || identidad.estado === 'REVOCADA') && (
          <p className="mensaje mensaje-error" role="note">
            <Icono nombre="aviso" />
            <span>Motivo: {identidad.motivo}</span>
          </p>
        )}
        {(identidad.estado === 'NO_SOLICITADA' || identidad.estado === 'SUBSANACION' || identidad.estado === 'RECHAZADA') && <FormularioIdentidad subsanacion={identidad.estado === 'SUBSANACION'} />}
      </Seccion>

      {estados.modalidad === 'NIVEL_ACADEMICO' && (
        <Seccion id="hab-credenciales" titulo="Credenciales académicas">
          <Credenciales lista={estados.credencialesAcademicas} />
        </Seccion>
      )}

      <Seccion id="hab-autorizacion" titulo="3. Autorización para enseñar" estado={autorizacion.estado}>
        {autorizacion.estado === 'APROBADA' && (
          <p>
            Tienes autorización para enseñar: {autorizacion.temas.join('; ')}.
            {autorizacion.controlesMenores === 'APROBADO' && ' Incluye la atención a menores de edad.'}
          </p>
        )}
        {autorizacion.estado === 'PENDIENTE' && autorizacion.esperando && <p>{ESPERA[autorizacion.esperando]}</p>}
        {autorizacion.motivo && autorizacion.estado !== 'APROBADA' && autorizacion.estado !== 'PENDIENTE' && (
          <p className="mensaje mensaje-error" role="note">
            <Icono nombre="aviso" />
            <span>Motivo: {autorizacion.motivo}</span>
          </p>
        )}
        {PUEDE_SOLICITAR.has(autorizacion.estado) && <FormularioAutorizacion />}
      </Seccion>
    </>
  );
}
