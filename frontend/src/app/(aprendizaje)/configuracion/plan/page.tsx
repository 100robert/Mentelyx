import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ProductoComprable, type ConfiguracionPagos } from '@mentelyx/contratos';
import type { CuentaVista } from '@/features/cuenta';
import { CompraPlan } from '@/features/pagos';
import { apiServidor, sesionActual } from '@/lib/api-servidor';

export const metadata: Metadata = { title: 'Mejorar mi plan' };
export const dynamic = 'force-dynamic';

/**
 * Compra de un plan de Estudiante (M5; ADR-082, ADR-093). Solo existe cuando el backend habilita los pagos: con los
 * pagos deshabilitados la ruta no se ofrece (404). Los precios vienen de M5, nunca de esta página.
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

  return (
    <div className="pagina pagina-modulo pagina-configuracion">
      <header className="pagina-cabecera">
        <h1>Mejorar mi plan</h1>
        <p className="suave">
          Más consultas, evaluaciones y almacenamiento cada mes. Compara los recursos de cada plan en <Link href="/planes">Planes</Link>.
        </p>
      </header>
      <section className="bloque ajustes-bloque" aria-label="Planes disponibles">
        {cuenta.datos && derechos.datos ? (
          <CompraPlan configuracion={configuracion.datos} correo={cuenta.datos.correo} planActual={derechos.datos.producto} {...(elegido ? { planElegido: elegido } : {})} />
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
