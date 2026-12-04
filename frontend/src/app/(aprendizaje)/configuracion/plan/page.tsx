import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PRODUCTOS_POR_TIPO_CUENTA, ProductoComprable, type ConfiguracionPagos } from '@mentelyx/contratos';
import type { CuentaVista } from '@/features/cuenta';
import { CompraPlan } from '@/features/pagos';
import { apiServidor, sesionActual } from '@/lib/api-servidor';

export const metadata: Metadata = { title: 'Mejorar mi plan' };
export const dynamic = 'force-dynamic';

/**
 * Compra de un plan (M5; ADR-082, ADR-093, ADR-099): cada cuenta ve solo los planes de su tipo (Estudiante o Docente
 * Inicial); M5 lo vuelve a comprobar al cobrar. Solo existe cuando el backend habilita los pagos: con los pagos
 * deshabilitados la ruta no se ofrece (404). Los precios vienen de M5, nunca de esta página.
 */
export default async function MejorarPlan({ searchParams }: { searchParams: Promise<{ plan?: string | string[] }> }) {
  const { plan } = await searchParams;
  // Plan elegido en /planes: solo se resalta; el precio y la compra siguen decidiéndose en M5.
  const elegido = ProductoComprable.safeParse(plan).data;
  const sesion = await sesionActual();
  if (!sesion) redirect(`/auth/ingresar?siguiente=${encodeURIComponent(elegido ? `/configuracion/plan?plan=${elegido}` : '/configuracion/plan')}`);
  const [configuracion, cuenta, derechos] = await Promise.all([
    apiServidor<ConfiguracionPagos>('/pagos/configuracion'),
    apiServidor<CuentaVista>('/cuenta/me'),
    apiServidor<{ producto: string }>('/suscripciones/me/derechos'),
  ]);
  if (!configuracion.datos || configuracion.datos.modo === 'deshabilitado' || !configuracion.datos.llavePublica) notFound();
  const tipo = cuenta.datos?.tipoCuenta;
  if (tipo === 'SUPERADMIN') notFound();
  const docente = tipo === 'DOCENTE';
  const propios: readonly ProductoComprable[] = PRODUCTOS_POR_TIPO_CUENTA[docente ? 'DOCENTE' : 'ESTUDIANTE'];
  const planes = { ...configuracion.datos, planes: configuracion.datos.planes.filter((p) => propios.includes(p.producto)) };
  // Un plan elegido en /planes que no corresponde a esta cuenta no se ofrece: se explica por qué.
  const ajeno = elegido && !propios.includes(elegido);

  return (
    <div className="pagina pagina-modulo pagina-configuracion">
      <header className="pagina-cabecera">
        <h1>Mejorar mi plan</h1>
        <p className="suave">
          {docente ? 'Consultas y almacenamiento documental para tu trabajo docente.' : 'Más consultas, evaluaciones y almacenamiento cada mes.'} Compara los recursos de cada plan en <Link href="/planes">Planes</Link>.
        </p>
      </header>
      <section className="bloque ajustes-bloque" aria-label="Planes disponibles">
        {ajeno && (
          <p className="mensaje mensaje-info">
            {docente ? 'Los planes de aprendizaje son para cuentas de Estudiante. Tu cuenta docente contrata Docente Inicial.' : 'Los planes docentes son para cuentas docentes.'}
          </p>
        )}
        {cuenta.datos && derechos.datos ? (
          <CompraPlan configuracion={planes} correo={cuenta.datos.correo} planActual={derechos.datos.producto} {...(elegido && !ajeno ? { planElegido: elegido } : {})} />
        ) : (
          <p role="alert" className="mensaje mensaje-error">
            No pudimos cargar tu cuenta. Recarga la página.
          </p>
        )}
        <p className="suave">El pago se hace en el formulario seguro de Culqi: Mentelyx no recibe ni guarda los datos de tu tarjeta.</p>
      </section>
      <p>
        <Link href="/configuracion">Volver a Configuración</Link>
      </p>
    </div>
  );
}
