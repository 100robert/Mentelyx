import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ColaRevision, EstadoSolicitud, NOMBRE_COLA, type SolicitudEnRevision } from '@mentelyx/contratos';
import { ColaAdministracion } from '@/features/docencia';
import { apiServidor, sesionActual } from '@/lib/api-servidor';

export const metadata: Metadata = { title: 'Administración' };
export const dynamic = 'force-dynamic';

const ESTADOS = ['PENDIENTE', 'SUBSANACION', 'APROBADA', 'RECHAZADA', 'REVOCADA'] as const;
const NOMBRE_ESTADO: Record<(typeof ESTADOS)[number], string> = { PENDIENTE: 'Por revisar', SUBSANACION: 'Esperando corrección', APROBADA: 'Aprobadas', RECHAZADA: 'Rechazadas', REVOCADA: 'Revocadas' };

/**
 * Administración de la habilitación (superadministrador con verificación en dos pasos; ADR-099). La API decide el
 * acceso en cada petición: sin MFA responde 403 y aquí se pide activarla; a otras cuentas les responde 404.
 */
export default async function Administracion({ searchParams }: { searchParams: Promise<{ cola?: string; estado?: string }> }) {
  const sesion = await sesionActual();
  if (!sesion) redirect('/auth/ingresar?siguiente=/administracion');
  const q = await searchParams;
  const cola = ColaRevision.safeParse(q.cola).data ?? 'verificaciones-documentales';
  const estado = EstadoSolicitud.exclude(['NO_SOLICITADA']).safeParse(q.estado).data ?? 'PENDIENTE';
  const r = await apiServidor<SolicitudEnRevision[]>(`/admin/habilitacion/${cola}?estado=${estado}`);
  if (r.estado === 404) notFound();
  const enlace = (c: ColaRevision, e: string) => `/administracion?cola=${c}&estado=${e}`;

  return (
    <div className="pagina pagina-modulo pagina-administracion">
      <header className="pagina-cabecera">
        <h1>Administración</h1>
        <p className="pagina-intro">Solicitudes que el sistema no puede verificar por sí solo. Cada decisión queda registrada con su motivo.</p>
      </header>
      {r.error?.code === 'MFA_REQUERIDA' ? (
        <p className="mensaje mensaje-error" role="alert">
          Activa la verificación en dos pasos en <Link href="/configuracion">Configuración</Link> para usar la administración.
        </p>
      ) : (
        <>
          <nav aria-label="Colas de revisión">
            <ul className="admin-colas">
              {ColaRevision.options.map((c) => (
                <li key={c}>
                  <Link href={enlace(c, estado)} aria-current={c === cola ? 'page' : undefined}>
                    {NOMBRE_COLA[c]}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Estado de las solicitudes">
            <ul className="admin-colas">
              {ESTADOS.map((e) => (
                <li key={e}>
                  <Link href={enlace(cola, e)} aria-current={e === estado ? 'page' : undefined}>
                    {NOMBRE_ESTADO[e]}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {r.datos ? (
            <ColaAdministracion cola={cola} solicitudes={r.datos} />
          ) : (
            <p role="alert" className="mensaje mensaje-error">
              No pudimos cargar la cola. Recarga la página.
            </p>
          )}
        </>
      )}
    </div>
  );
}
