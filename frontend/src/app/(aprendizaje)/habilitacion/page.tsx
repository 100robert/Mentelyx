import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type { EstadosHabilitacion, PerfilDocente } from '@mentelyx/contratos';
import { VerificacionCorreo } from '@/features/cuenta';
import { PanelHabilitacion, PerfilDocenteFormulario } from '@/features/docencia';
import { apiServidor, sesionActual } from '@/lib/api-servidor';

export const metadata: Metadata = { title: 'Docencia' };
export const dynamic = 'force-dynamic';

/**
 * Docencia (ADR-099): perfil docente y habilitación para enseñar. También la usa el Estudiante universitario mayor de
 * edad (API 2.4). Los estados vienen del servidor en cada visita; la autorización pendiente se reevalúa al consultarla.
 */
export default async function Habilitacion() {
  const sesion = await sesionActual();
  if (!sesion) redirect('/auth/ingresar?siguiente=/habilitacion');
  const estados = await apiServidor<EstadosHabilitacion>('/habilitacion/me');
  const datos = estados.datos;
  const perfil = datos?.tipoCuenta === 'DOCENTE' ? await apiServidor<PerfilDocente>('/docentes/me/perfil') : null;

  return (
    <div className="pagina pagina-modulo pagina-habilitacion">
      <header className="pagina-cabecera">
        <h1>Docencia</h1>
        <p className="pagina-intro">
          Para enseñar en Mentelyx verificamos tu correo y tu identidad y te damos la autorización para los temas que declares. Son procesos separados: pagar un plan no verifica ni autoriza.
        </p>
      </header>
      {!datos ? (
        <p role="alert" className="mensaje mensaje-error">
          No pudimos cargar tu habilitación. Recarga la página.
        </p>
      ) : !datos.elegible ? (
        <p>La habilitación para enseñar es para cuentas docentes y para estudiantes universitarios mayores de edad.</p>
      ) : (
        <>
          {perfil?.datos && (
            <section className="bloque habilitacion-seccion" aria-labelledby="hab-perfil">
              <h2 id="hab-perfil" className="titulo-bloque">
                Tu perfil docente
              </h2>
              <PerfilDocenteFormulario inicial={perfil.datos} />
            </section>
          )}
          <PanelHabilitacion estados={datos} correo={<VerificacionCorreo verificado={datos.correoVerificado} />} />
        </>
      )}
    </div>
  );
}
