import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import type { LimiteAutenticacionPort } from '../dominio/limite-autenticacion.port';
import { CONTRASENA_MAX, CONTRASENA_MIN, CondicionEdad, Fallo, NivelEducativo, evaluarContrasena, exito } from '@mentelyx/contratos';
import { ganchoValidacion, responderFallo, responderOk, validarContrasenaNueva, type VariablesBase } from '../../../shared/http';
import { CredencialesInvalidas, RegistroRechazado, type AutenticacionPort, type PerfilAcademicoRepositorio } from '../dominio/autenticacion.port';

// API, secciones 2.1 y 4.2. V1 (ADR-093): una sola cuenta pública, Estudiante. El registro pide el perfil académico
// (RF-01, RF-100, ADR-095): nivel educativo y «¿Eres mayor de edad?», sin fecha de nacimiento.
// Política de contraseñas (ASVS V6.2): longitud, contraseñas comunes, secuencias y datos del propio usuario.
const Registro = z
  .strictObject({
    nombre: z.string().trim().min(2).max(120),
    correo: z.email().max(254),
    contrasena: z.string().min(CONTRASENA_MIN).max(CONTRASENA_MAX),
    nivelEducativo: NivelEducativo,
    condicionEdad: CondicionEdad,
  })
  .superRefine((d, ctx) => validarContrasenaNueva(ctx, 'contrasena', evaluarContrasena(d.contrasena, { correo: d.correo, nombre: d.nombre })));
const Login = z.strictObject({ correo: z.email().max(254), contrasena: z.string().min(1).max(128) });
// API 12.3: la sesión incluye nombre y correo para la cabecera y la configuración (sin consultar otra ruta).
const Sesion = z.strictObject({ usuarioId: z.uuid(), expiraEn: z.iso.datetime(), nombre: z.string(), correo: z.string(), correoVerificado: z.boolean() });
const json = <T extends z.ZodType>(schema: T) => ({ content: { 'application/json': { schema } } });

const rutas = {
  registro: createRoute({
    method: 'post',
    path: '/auth/registro',
    request: { body: { ...json(Registro), required: true } },
    responses: { 201: { description: 'Cuenta creada', ...json(exito(z.strictObject({ usuarioId: z.uuid() }))) }, 400: { description: 'Rechazado', ...json(Fallo) }, 403: { description: 'Origen o CSRF inválido', ...json(Fallo) }, 429: { description: 'Límite de intentos', ...json(Fallo) }, 503: { description: 'Control no disponible', ...json(Fallo) } },
  }),
  login: createRoute({
    method: 'post',
    path: '/auth/login',
    request: { body: { ...json(Login), required: true } },
    responses: { 200: { description: 'Sesión iniciada', ...json(exito(z.strictObject({ usuarioId: z.uuid() }))) }, 401: { description: 'Credenciales inválidas', ...json(Fallo) }, 403: { description: 'Origen o CSRF inválido', ...json(Fallo) }, 429: { description: 'Límite de intentos', ...json(Fallo) }, 503: { description: 'Control no disponible', ...json(Fallo) } },
  }),
  logout: createRoute({ method: 'post', path: '/auth/logout', responses: { 200: { description: 'Sesión cerrada', ...json(exito(z.strictObject({}))) } } }),
  sesion: createRoute({
    method: 'get',
    path: '/auth/sesion',
    responses: { 200: { description: 'Sesión vigente', ...json(exito(Sesion)) }, 401: { description: 'Sin sesión', ...json(Fallo) } },
  }),
};

/** Copia Set-Cookie y demás cabeceras de la biblioteca sin perderlas (seguridad, sección 3.1). */
function copiarCabeceras(origen: Headers, destino: Headers) {
  for (const cookie of origen.getSetCookie()) destino.append('Set-Cookie', cookie);
}

export function crearRutasAuth(auth: AutenticacionPort, limite: LimiteAutenticacionPort, perfiles: PerfilAcademicoRepositorio, ahora: () => Date = () => new Date()) {
  const app = new OpenAPIHono<{ Variables: VariablesBase }>({ defaultHook: ganchoValidacion });

  app.openapi(rutas.registro, async (c) => {
    const { nivelEducativo, condicionEdad, ...datos } = c.req.valid('json');
    await limite.consumir(datos.correo, c.req.header('cf-connecting-ip'));
    try {
      const { usuarioId, cabeceras } = await auth.registrar(datos, c.req.raw.headers);
      // Después de crear la cuenta (Better Auth no comparte transacción). Si fallara, la cuenta queda sin perfil y la
      // interfaz lo pide en Configuración; el Tutor trata la condición desconocida como la más protegida.
      await perfiles.guardar(usuarioId, { nivelEducativo, condicionEdad }, ahora());
      const res = responderOk(c, { usuarioId }, 201);
      copiarCabeceras(cabeceras, res.headers);
      res.headers.set('Cache-Control', 'private, no-store');
      return res as never;
    } catch (e) {
      if (e instanceof RegistroRechazado) return responderFallo(c, 'ENTRADA_INVALIDA', e.message) as never;
      throw e;
    }
  });

  app.openapi(rutas.login, async (c) => {
    const datos = c.req.valid('json');
    await limite.consumir(datos.correo, c.req.header('cf-connecting-ip'));
    try {
      const { usuarioId, cabeceras } = await auth.iniciarSesion(datos, c.req.raw.headers);
      const res = responderOk(c, { usuarioId });
      copiarCabeceras(cabeceras, res.headers);
      res.headers.set('Cache-Control', 'private, no-store');
      return res as never;
    } catch (e) {
      if (e instanceof CredencialesInvalidas) return responderFallo(c, 'NO_AUTENTICADO', e.message) as never;
      throw e;
    }
  });

  app.openapi(rutas.logout, async (c) => {
    const { cabeceras } = await auth.cerrarSesion(c.req.raw.headers);
    const res = responderOk(c, {});
    copiarCabeceras(cabeceras, res.headers);
    return res as never;
  });

  app.openapi(rutas.sesion, async (c) => {
    const sesion = await auth.obtenerSesion(c.req.raw.headers);
    c.header('Cache-Control', 'private, no-store');
    if (!sesion) return responderFallo(c, 'NO_AUTENTICADO', 'No hay una sesión vigente.') as never;
    return responderOk(c, sesion) as never;
  });

  return app;
}
