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
import { crearRutasAuth, type DepsRutasAuth } from './presentacion/auth.controller';
import type { CorreoPort } from './dominio/correo.port';
import { PostgresCuentas } from './infraestructura/postgres-cuentas.repository';
import { PostgresVerificacionCorreo } from './infraestructura/postgres-verificacion-correo.repository';
import { inboxEvents, outboxEvents } from './infraestructura/schema';
import { crearConfirmarVerificacion, crearEntregarVerificacion, crearEstadoVerificacion, crearSolicitarVerificacion } from './aplicacion/verificacion-correo.use-cases';
import { publicarPendientes, type Entregador } from '../../shared/bd/relay';

/** Raíz de composición de M1 (autenticación con Better Auth; cuentas Estudiante, Docente y Superadministrador). */
export function crearModuloUsuariosAdmin(deps: {
  db: BdDrizzle;
  auth: ConfigAuth;
  correo: CorreoPort;
  alRegistrarDocente: DepsRutasAuth['alRegistrarDocente'];
  /** Publica los eventos del outbox de M1 (en Workers, la cola transversal; en pruebas, el consumidor directo). */
  entregarEventos: Entregador;
  /** Trabajo después de responder (waitUntil en Workers). */
  segundoPlano: (tarea: Promise<unknown>) => void;
  ahora?: () => Date;
}) {
  const autenticacion = new BetterAuthAdapter(crearBetterAuth(deps.db, deps.auth));
  const publicarEventos = () => publicarPendientes(deps.db, { outboxEvents, inboxEvents }, deps.entregarEventos, { modulo: 'M1' });
  const depsVerificacion = { avisos: new PostgresVerificacionCorreo(deps.db), correo: deps.correo, baseURL: deps.auth.baseURL, ahora: deps.ahora ?? (() => new Date()) };
  const solicitar = crearSolicitarVerificacion(depsVerificacion);
  const verificacion = {
    // El cron reintenta lo que no se publique aquí (entrega al menos una vez).
    solicitar: async (usuarioId: string) => {
      const r = await solicitar(usuarioId);
      if (r.estado === 'SOLICITADO') deps.segundoPlano(publicarEventos());
      return r;
    },
    estado: crearEstadoVerificacion(depsVerificacion),
    confirmar: crearConfirmarVerificacion(depsVerificacion),
  };
  const perfiles = new PostgresPerfilAcademico(deps.db);
  const cuentas = new PostgresCuentas(deps.db);
  const resolverActor: ResolverActor = async (cabeceras) => {
    const sesion = await autenticacion.obtenerSesion(cabeceras);
    return sesion ? { actorId: sesion.usuarioId } : null;
  };
  return {
    nombre: 'M1 — Usuarios y Administración',
    rutas: (() => {
      const limite = new PostgresLimiteAutenticacion(deps.db, deps.auth.secret);
      const r = new OpenAPIHono<{ Variables: VariablesBase }>();
      r.route('/', crearRutasAuth(autenticacion, limite, perfiles, { cuentas, verificacion, alRegistrarDocente: deps.alRegistrarDocente }));
      r.route('/', crearRutasCuenta(autenticacion, new PostgresPreferencias(deps.db), limite));
      r.route('/', crearRutasPerfilAcademico(autenticacion, perfiles));
      return r;
    })(),
    /** API pública: actor autenticado según la sesión del servidor. */
    resolverActor,
    /**
     * API pública para M5 (cargo de Culqi y planes por tipo de cuenta): correo y tipo de cuenta de la sesión vigente;
     * nunca se toman del cuerpo de la petición.
     */
    compradorDeSesion: async (cabeceras: Headers) => {
      const s = await autenticacion.obtenerSesion(cabeceras);
      return s ? { correo: s.correo, tipoCuenta: s.tipoCuenta } : null;
    },
    /**
     * API pública para M6 (orquestación, sección 7, paso 4: `consultarCondicionEdad`): nivel y condición de edad.
     * Nunca expone otros datos de la cuenta. `null` si la cuenta aún no tiene perfil.
     */
    perfilAcademico: (actorId: string) => perfiles.condicionEdad(actorId),
    /** API pública para M4/M5: tipo de cuenta, MFA y verificación del correo de la sesión vigente. */
    sesion: async (cabeceras: Headers) => {
      const s = await autenticacion.obtenerSesion(cabeceras);
      return s ? { usuarioId: s.usuarioId, tipoCuenta: s.tipoCuenta, mfa: s.mfa, correoVerificado: s.correoVerificado } : null;
    },
    /** API pública para M4: datos mínimos de una cuenta (revisión de solicitudes). Nunca contraseñas ni sesiones. */
    datosCuenta: (usuarioId: string) => cuentas.datos(usuarioId),
    /** Relay del outbox de M1 (cron y tras cada solicitud). */
    publicarEventos,
    /** Consumidor de la cola para los eventos de M1 (correo de verificación). */
    consumirEvento: crearEntregarVerificacion(depsVerificacion),
  };
}
