import type { BdDrizzle } from '../../shared/bd/conexion';
import type { ResolverActor } from '../../shared/sesion';
import { BetterAuthAdapter, crearBetterAuth, type ConfigAuth } from './infraestructura/better-auth.adapter';
import { PostgresLimiteAutenticacion } from './infraestructura/postgres-limite-autenticacion.adapter';
import { PostgresPreferencias } from './infraestructura/postgres-preferencias.repository';
import { PostgresPerfilAcademico } from './infraestructura/postgres-perfil-academico.repository';
import { crearRutasCuenta } from './presentacion/cuenta.controller';
import { crearRutasPerfilAcademico } from './presentacion/perfil-academico.controller';
import { OpenAPIHono } from '@hono/zod-openapi';
import type { VariablesBase } from '../../shared/http';
import { crearRutasAuth } from './presentacion/auth.controller';

/** Raíz de composición de M1 (I-0: prototipo de autenticación con Better Auth). */
export function crearModuloUsuariosAdmin(deps: { db: BdDrizzle; auth: ConfigAuth }) {
  const autenticacion = new BetterAuthAdapter(crearBetterAuth(deps.db, deps.auth));
  const perfiles = new PostgresPerfilAcademico(deps.db);
  const resolverActor: ResolverActor = async (cabeceras) => {
    const sesion = await autenticacion.obtenerSesion(cabeceras);
    return sesion ? { actorId: sesion.usuarioId } : null;
  };
  return {
    nombre: 'M1 — Usuarios y Administración',
    rutas: (() => {
      const limite = new PostgresLimiteAutenticacion(deps.db, deps.auth.secret);
      const r = new OpenAPIHono<{ Variables: VariablesBase }>();
      r.route('/', crearRutasAuth(autenticacion, limite, perfiles));
      r.route('/', crearRutasCuenta(autenticacion, new PostgresPreferencias(deps.db), limite));
      r.route('/', crearRutasPerfilAcademico(autenticacion, perfiles));
      return r;
    })(),
    /** API pública: actor autenticado según la sesión del servidor. */
    resolverActor,
    /** API pública para M5 (cargo de Culqi): correo de la sesión vigente; nunca se toma del cuerpo de la petición. */
    correoDeSesion: async (cabeceras: Headers) => (await autenticacion.obtenerSesion(cabeceras))?.correo ?? null,
    /**
     * API pública para M6 (orquestación, sección 7, paso 4: `consultarCondicionEdad`): nivel y condición de edad.
     * Nunca expone otros datos de la cuenta. `null` si la cuenta aún no tiene perfil.
     */
    perfilAcademico: async (actorId: string) => {
      const p = await perfiles.obtener(actorId);
      return p ? { nivelEducativo: p.nivelEducativo, condicionEdad: p.condicionEdad } : null;
    },
  };
}
