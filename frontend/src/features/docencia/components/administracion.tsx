'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { NOMBRE_DOCUMENTO, NOMBRE_GRADO, NOMBRE_MODALIDAD, NOMBRE_NIVEL, type ColaRevision, type Comprobacion, type SolicitudEnRevision } from '@mentelyx/contratos';
import { Icono } from '@/components/ui/iconos';
import { apiCliente, mensajeDeError } from '@/lib/api-cliente';

const RESULTADO: Record<Comprobacion['resultado'], string> = { CORRECTO: 'Correcto', ALERTA: 'Alerta', NO_VERIFICABLE: 'No verificable', PENDIENTE: 'Pendiente' };
const fecha = (iso: string) => new Date(iso).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' });
const kb = (n: number) => `${Math.max(1, Math.round(n / 1000)).toLocaleString('es-PE')} KB`;

/** Detalles legibles de cada tipo de solicitud (sin el número de documento: solo sus 3 últimos dígitos). */
function Detalles({ s }: { s: SolicitudEnRevision }) {
  const d = s.detalles as Record<string, unknown>;
  const filas: Array<[string, string]> = [];
  if (s.tipo === 'VERIFICACION_DOCUMENTAL') {
    filas.push(['Documento', `${NOMBRE_DOCUMENTO[d.tipoDocumento as keyof typeof NOMBRE_DOCUMENTO] ?? String(d.tipoDocumento)} ${String(d.numeroEnmascarado ?? '')}`]);
    filas.push(['Nombre en el documento', String(d.nombreEnDocumento ?? '')]);
  } else if (s.tipo === 'CREDENCIAL_ACADEMICA') {
    filas.push(['Grado', NOMBRE_GRADO[d.grado as keyof typeof NOMBRE_GRADO] ?? String(d.grado)]);
    filas.push(['Denominación', String(d.denominacion ?? '')]);
    filas.push(['Institución', `${String(d.institucion ?? '')} (${String(d.pais ?? '')}, ${String(d.anio ?? '')})`]);
  } else {
    const temas = (d.temas as Array<{ area: string; tema: string; nivel: keyof typeof NOMBRE_NIVEL }> | undefined) ?? [];
    filas.push(['Temas', temas.map((t) => `${t.area}: ${t.tema} (${NOMBRE_NIVEL[t.nivel] ?? t.nivel})`).join('; ')]);
    filas.push(['Experiencia', String(d.experienciaDeclarada ?? '')]);
    filas.push(['Atenderá a menores', d.atenderaMenores ? 'Sí' : 'No']);
  }
  return (
    <dl className="admin-detalles">
      {filas.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Decision({ s, cola }: { s: SolicitudEnRevision; cola: ColaRevision }) {
  const id = useId();
  const router = useRouter();
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendiente = s.estado === 'PENDIENTE' && s.requiereRevision;
  const revocable = s.estado === 'APROBADA' && cola !== 'credenciales-academicas';
  if (!pendiente && !revocable) return null;

  const enviar = async (ruta: string, cuerpo: unknown) => {
    if (motivo.trim().length < 5) return setError('Escribe el motivo (al menos 5 caracteres). La persona lo verá.');
    setOcupado(true);
    setError(null);
    try {
      await apiCliente(ruta, { metodo: 'POST', cuerpo });
      router.refresh();
    } catch (e) {
      setError(mensajeDeError(e));
      setOcupado(false);
    }
  };
  const base = `/admin/habilitacion/${cola}/${s.id}`;
  return (
    <div className="admin-decision">
      <label htmlFor={`${id}-m`}>Motivo de la decisión</label>
      <textarea id={`${id}-m`} rows={2} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      <div className="admin-decision-acciones">
        {pendiente ? (
          <>
            <button type="button" className="boton boton-primario" disabled={ocupado} onClick={() => enviar(`${base}/decision`, { decision: 'APROBAR', motivo })}>
              Aprobar
            </button>
            <button type="button" className="boton boton-secundario" disabled={ocupado} onClick={() => enviar(`${base}/decision`, { decision: 'SOLICITAR_SUBSANACION', motivo })}>
              Pedir corrección
            </button>
            <button type="button" className="boton boton-secundario" disabled={ocupado} onClick={() => enviar(`${base}/decision`, { decision: 'RECHAZAR', motivo })}>
              Rechazar
            </button>
          </>
        ) : (
          <button type="button" className="boton boton-secundario" disabled={ocupado} onClick={() => enviar(`${base}/revocacion`, { motivo })}>
            Revocar la aprobación
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="campo-error">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Cola de revisión del superadministrador (ADR-099: la persona decide solo lo que el sistema no puede verificar). Muestra
 * las comprobaciones automáticas, los documentos (se abren aislados en otra pestaña) y registra cada decisión con su motivo.
 */
export function ColaAdministracion({ cola, solicitudes }: { cola: ColaRevision; solicitudes: SolicitudEnRevision[] }) {
  if (solicitudes.length === 0) return <p>No hay solicitudes en esta cola.</p>;
  return (
    <ul className="admin-solicitudes">
      {solicitudes.map((s) => (
        <li key={s.id} className="admin-solicitud" data-prioridad={s.prioridad}>
          <div className="admin-solicitud-cabeza">
            <h3 className="titulo-sub">
              {s.solicitante.nombre} <span className="suave">· {s.solicitante.correo}</span>
            </h3>
            <span>
              {s.prioridad === 'ALTA' && <span className="etiqueta etiqueta-alerta">Prioridad alta</span>} <span className="suave">{fecha(s.creadaEn)}</span>
            </span>
          </div>
          <p className="suave">
            {s.solicitante.tipoCuenta === 'DOCENTE' ? `Docente · ${s.solicitante.modalidad ? NOMBRE_MODALIDAD[s.solicitante.modalidad] : 'sin modalidad'}` : 'Estudiante universitario'} · correo {s.solicitante.correoVerificado ? 'verificado' : 'sin verificar'}
          </p>
          <Detalles s={s} />
          <ul className="admin-comprobaciones" aria-label="Comprobaciones automáticas">
            {s.comprobaciones.map((c) => (
              <li key={c.codigo}>
                <span className={`etiqueta ${c.resultado === 'ALERTA' ? 'etiqueta-alerta' : c.resultado === 'CORRECTO' ? 'etiqueta-fuentes' : 'etiqueta-pendiente'}`}>{RESULTADO[c.resultado]}</span>
                <span>{c.detalle}</span>
              </li>
            ))}
          </ul>
          {s.documentos.length > 0 && (
            <ul className="admin-documentos">
              {s.documentos.map((d, i) => (
                <li key={d.id}>
                  {d.disponible ? (
                    // Navegación completa a la API: el documento se sirve con CSP propia y sin caché.
                    <a className="boton boton-secundario" href={`/api/v1/admin/habilitacion/documentos/${d.id}`} target="_blank" rel="noopener noreferrer">
                      <Icono nombre="fuente" /> Documento {i + 1} ({d.tipoContenido === 'application/pdf' ? 'PDF' : 'imagen'}, {kb(d.bytes)})
                    </a>
                  ) : (
                    <span className="suave">Documento {i + 1} eliminado (plazo de conservación vencido)</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {s.motivo && (
            <p className="suave">
              {s.decididaPor === 'SISTEMA' ? 'Sistema' : 'Administración'}: {s.motivo}
            </p>
          )}
          <Decision s={s} cola={cola} />
        </li>
      ))}
    </ul>
  );
}
