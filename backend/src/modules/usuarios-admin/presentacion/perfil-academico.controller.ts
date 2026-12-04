import { OpenAPIHono, createRoute, type z } from '@hono/zod-openapi';
import { DatosPerfilAcademico, Fallo, PerfilAcademico, exito } from '@mentelyx/contratos';
import { ErrorAplicacion } from '../../../shared/errores';
import { ganchoValidacion, responderOk, type VariablesBase } from '../../../shared/http';
import type { AutenticacionPort, PerfilAcademicoRepositorio } from '../dominio/autenticacion.port';

/**
 * Perfil académico (diseño de API, sección 2.1 y 4.6; RF-100, ADR-095). La cuenta sale siempre de la sesión del
 * servidor. `data: null` cuando la cuenta se creó antes de que el registro pidiera el perfil: la interfaz lo pide.
 */
const json = <T extends z.ZodType>(schema: T) => ({ content: { 'application/json': { schema } } });
const errores = { 400: { description: 'Entrada inválida', ...json(Fallo) }, 401: { description: 'Sin sesión', ...json(Fallo) }, 403: { description: 'Origen o CSRF inválido', ...json(Fallo) } };

const rutas = {
  obtener: createRoute({
    method: 'get',
    path: '/usuarios/me/perfil-academico',
    responses: { 200: { description: 'Nivel educativo y condición de edad (o null si falta)', ...json(exito(PerfilAcademico.nullable())) }, ...errores },
  }),
  guardar: createRoute({
    method: 'put',
    path: '/usuarios/me/perfil-academico',
    request: { body: { ...json(DatosPerfilAcademico), required: true } },
    responses: { 200: { description: 'Perfil guardado', ...json(exito(PerfilAcademico)) }, ...errores },
  }),
};

export function crearRutasPerfilAcademico(auth: AutenticacionPort, perfiles: PerfilAcademicoRepositorio, ahora: () => Date = () => new Date()) {
  const app = new OpenAPIHono<{ Variables: VariablesBase }>({ defaultHook: ganchoValidacion });
  const exigirSesion = async (h: Headers) => {
    const sesion = await auth.obtenerSesion(h);
    if (!sesion) throw new ErrorAplicacion('NO_AUTENTICADO', 'Inicia sesión para continuar.');
    return sesion;
  };

  app.openapi(rutas.obtener, async (c) => {
    const { usuarioId } = await exigirSesion(c.req.raw.headers);
    c.header('Cache-Control', 'private, no-store');
    return responderOk(c, await perfiles.obtener(usuarioId)) as never;
  });
  app.openapi(rutas.guardar, async (c) => {
    const { usuarioId, tipoCuenta } = await exigirSesion(c.req.raw.headers);
    // El perfil académico es del Estudiante: la cuenta docente ya declaró su mayoría de edad al registrarse (ADR-099).
    if (tipoCuenta !== 'ESTUDIANTE') throw new ErrorAplicacion('TIPO_CUENTA_NO_PERMITIDO', 'El perfil académico es solo para cuentas de estudiante.');
    c.header('Cache-Control', 'private, no-store');
    return responderOk(c, await perfiles.guardar(usuarioId, c.req.valid('json'), ahora())) as never;
  });
  return app;
}
