import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import type { LimiteAutenticacionPort } from '../dominio/limite-autenticacion.port';
import { CONTRASENA_MAX, CONTRASENA_MIN, CondicionEdad, Fallo, ModalidadDocente, NivelEducativo, TipoCuenta, evaluarContrasena, exito } from '@mentelyx/contratos';
import { ganchoValidacion, responderFallo, responderOk, validarContrasenaNueva, type VariablesBase } from '../../../shared/http';
import { CredencialesInvalidas, RegistroRechazado, type AutenticacionPort, type CuentasRepositorio, type PerfilAcademicoRepositorio } from '../dominio/autenticacion.port';

// API, secciones 2.1 y 4.2; ADR-099. Dos cuentas públicas: Estudiante (nivel educativo y «¿Eres mayor de edad?»,
// ADR-095) o Docente (modalidad; exige mayoría de edad). SUPERADMIN nunca se registra (400 TIPO_CUENTA_NO_PERMITIDO).
// Política de contraseñas (ASVS V6.2): longitud, contraseñas comunes, secuencias y datos del propio usuario.
const Registro = z
  .strictObject({
    tipoCuenta: TipoCuenta.default('ESTUDIANTE'),
    nombre: z.string().trim().min(2).max(120),
    correo: z.email().max(254),
    contrasena: z.string().min(CONTRASENA_MIN).max(CONTRASENA_MAX),
    nivelEducativo: NivelEducativo.optional(),
    modalidad: ModalidadDocente.optional(),
    condicionEdad: CondicionEdad,
  })
  .superRefine((d, ctx) => {
    if (d.tipoCuenta === 'ESTUDIANTE' && (!d.nivelEducativo || d.modalidad)) ctx.addIssue({ code: 'custom', path: ['nivelEducativo'], message: 'Elige tu nivel educativo.' });
    if (d.tipoCuenta === 'DOCENTE' && (!d.modalidad || d.nivelEducativo)) ctx.addIssue({ code: 'custom', path: ['modalidad'], message: 'Elige cómo presentarás tu actividad de enseñanza.' });
    validarContrasenaNueva(ctx, 'contrasena', evaluarContrasena(d.contrasena, { correo: d.correo, nombre: d.nombre }));
  });
const Login = z.strictObject({ correo: z.email().max(254), contrasena: z.string().min(1).max(128) });
const SegundoFactor = z.strictObject({ codigo: z.string().regex(/^\d{6}$/) });
/** Al iniciar sesión: el código TOTP o un código de respaldo. */
const CodigoIngreso = z.strictObject({ codigo: z.string().trim().regex(/^(\d{6}|[A-Za-z0-9-]{8,32})$/) });
// API 12.3: la sesión incluye nombre y correo para la cabecera y la configuración (sin consultar otra ruta).
const Sesion = z.strictObject({ usuarioId: z.uuid(), expiraEn: z.iso.datetime(), nombre: z.string(), correo: z.string(), correoVerificado: z.boolean(), tipoCuenta: TipoCuenta, mfa: z.boolean() });
const json = <T extends z.ZodType>(schema: T) => ({ content: { 'application/json': { schema } } });
const EstadoVerificacionCorreo = z.strictObject({
  verificado: z.boolean(),
  ultimoAviso: z.strictObject({ estado: z.enum(['PENDIENTE', 'ENVIADO', 'USADO', 'INVALIDADO', 'FALLIDO']), creadoEn: z.iso.datetime(), enviadoEn: z.iso.datetime().nullable(), venceEn: z.iso.datetime().nullable() }).nullable(),
  reenvio: z.union([z.strictObject({ permitido: z.literal(true) }), z.strictObject({ permitido: z.literal(false), reintentarEnSegundos: z.number().int().nonnegative() })]),
});

const rutas = {
  registro: createRoute({
    method: 'post',
    path: '/auth/registro',
    request: { body: { ...json(Registro), required: true } },
    responses: { 201: { description: 'Cuenta creada', ...json(exito(z.strictObject({ usuarioId: z.uuid() }))) }, 400: { description: 'Rechazado', ...json(Fallo) }, 403: { description: 'Origen o CSRF inválido', ...json(Fallo) }, 422: { description: 'Cuenta docente para menor de edad', ...json(Fallo) }, 429: { description: 'Límite de intentos', ...json(Fallo) }, 503: { description: 'Control no disponible', ...json(Fallo) } },
  }),
  login: createRoute({
    method: 'post',
    path: '/auth/login',
    request: { body: { ...json(Login), required: true } },
    responses: {
      200: { description: 'Sesión iniciada, o `segundoFactor: true` si la cuenta exige el código TOTP', ...json(exito(z.union([z.strictObject({ usuarioId: z.uuid() }), z.strictObject({ segundoFactor: z.literal(true) })]))) },
      401: { description: 'Credenciales inválidas', ...json(Fallo) },
      403: { description: 'Origen o CSRF inválido', ...json(Fallo) },
      429: { description: 'Límite de intentos', ...json(Fallo) },
      503: { description: 'Control no disponible', ...json(Fallo) },
    },
  }),
  segundoFactor: createRoute({
    method: 'post',
    path: '/auth/segundo-factor',
    request: { body: { ...json(CodigoIngreso), required: true } },
    responses: { 200: { description: 'Sesión iniciada con el segundo factor', ...json(exito(z.strictObject({ usuarioId: z.uuid() }))) }, 401: { description: 'Código inválido o vencido', ...json(Fallo) }, 403: { description: 'Origen o CSRF inválido', ...json(Fallo) } },
  }),
  activarSegundoFactor: createRoute({
    method: 'post',
    path: '/auth/segundo-factor/activacion',
    request: { body: { ...json(z.strictObject({ contrasena: z.string().min(1).max(128) })), required: true } },
    responses: {
      200: { description: 'Secreto TOTP y códigos de respaldo (se muestran una sola vez); aún no está activo', ...json(exito(z.strictObject({ uriTotp: z.string(), codigosRespaldo: z.array(z.string()) }))) },
      401: { description: 'Sin sesión o contraseña incorrecta', ...json(Fallo) },
      403: { description: 'Origen o CSRF inválido', ...json(Fallo) },
      429: { description: 'Límite de intentos', ...json(Fallo) },
    },
  }),
  confirmarSegundoFactor: createRoute({
    method: 'post',
    path: '/auth/segundo-factor/confirmacion',
    request: { body: { ...json(SegundoFactor), required: true } },
    responses: { 200: { description: 'Segundo factor activo; todas las sesiones se cerraron', ...json(exito(z.strictObject({ sesionesCerradas: z.literal(true) }))) }, 401: { description: 'Sin sesión o código inválido', ...json(Fallo) }, 403: { description: 'Origen o CSRF inválido', ...json(Fallo) } },
  }),
  enviarVerificacion: createRoute({
    method: 'post',
    path: '/auth/correo/verificacion',
    responses: {
      202: { description: 'Aviso registrado: el correo se entrega en segundo plano (o el correo ya estaba verificado)', ...json(exito(z.strictObject({ estado: z.enum(['SOLICITADO', 'YA_VERIFICADO']) }))) },
      401: { description: 'Sin sesión', ...json(Fallo) },
      429: { description: 'LIMITE_TASA: un enlace por minuto y cinco en 24 h (con Retry-After)', ...json(Fallo) },
    },
  }),
  estadoVerificacion: createRoute({
    method: 'get',
    path: '/auth/correo/verificacion',
    responses: { 200: { description: 'Estado de la verificación y del último aviso (sin el enlace)', ...json(exito(EstadoVerificacionCorreo)) }, 401: { description: 'Sin sesión', ...json(Fallo) } },
  }),
  verificarCorreo: createRoute({
    method: 'get',
    path: '/auth/correo/verificar',
    request: { query: z.object({ token: z.string().min(1).max(256) }) },
    responses: { 302: { description: 'Redirige a Configuración con el resultado (verificado, enlace-invalido o enlace-vencido)' } },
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

export type DepsRutasAuth = {
  cuentas: CuentasRepositorio;
  /** Verificación del correo propia de M1 (token de un solo uso; entrega por outbox y cola, ADR-096). */
  verificacion: {
    solicitar: (usuarioId: string) => Promise<{ estado: 'SOLICITADO' | 'YA_VERIFICADO' }>;
    estado: (usuarioId: string) => Promise<z.infer<typeof EstadoVerificacionCorreo>>;
    confirmar: (token: string) => Promise<'verificado' | 'enlace-invalido' | 'enlace-vencido'>;
  };
  /** M4 crea el perfil docente con la modalidad elegida (enlace de composición; M1 no importa M4). */
  alRegistrarDocente: (usuarioId: string, modalidad: ModalidadDocente) => Promise<void>;
};

export function crearRutasAuth(auth: AutenticacionPort, limite: LimiteAutenticacionPort, perfiles: PerfilAcademicoRepositorio, deps: DepsRutasAuth, ahora: () => Date = () => new Date()) {
  const app = new OpenAPIHono<{ Variables: VariablesBase }>({ defaultHook: ganchoValidacion });

  app.openapi(rutas.registro, async (c) => {
    const { tipoCuenta, nivelEducativo, modalidad, condicionEdad, ...datos } = c.req.valid('json');
    if (tipoCuenta === 'SUPERADMIN') return responderFallo(c, 'TIPO_CUENTA_NO_PERMITIDO', 'Ese tipo de cuenta no se puede crear desde el registro.') as never;
    if (tipoCuenta === 'DOCENTE' && condicionEdad !== 'ADULTO') return responderFallo(c, 'EDAD_INSUFICIENTE_DOCENTE', 'Para crear una cuenta docente debes ser mayor de edad.') as never;
    await limite.consumir(datos.correo, c.req.header('cf-connecting-ip'));
    try {
      const { usuarioId, cabeceras } = await auth.registrar(datos, c.req.raw.headers);
      // Después de crear la cuenta (Better Auth no comparte transacción). Si fallara, la cuenta queda sin perfil y la
      // interfaz lo pide; el Tutor trata la condición desconocida como la más protegida.
      if (tipoCuenta === 'DOCENTE') {
        await deps.cuentas.convertirEnDocente(usuarioId, ahora());
        await deps.alRegistrarDocente(usuarioId, modalidad!);
      } else {
        await perfiles.guardar(usuarioId, { nivelEducativo: nivelEducativo!, condicionEdad }, ahora());
      }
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
      const r = await auth.iniciarSesion(datos, c.req.raw.headers);
      const res = responderOk(c, 'segundoFactor' in r ? { segundoFactor: true as const } : { usuarioId: r.usuarioId });
      copiarCabeceras(r.cabeceras, res.headers);
      res.headers.set('Cache-Control', 'private, no-store');
      return res as never;
    } catch (e) {
      if (e instanceof CredencialesInvalidas) return responderFallo(c, 'NO_AUTENTICADO', e.message) as never;
      throw e;
    }
  });

  app.openapi(rutas.segundoFactor, async (c) => {
    try {
      const { usuarioId, cabeceras } = await auth.verificarSegundoFactor(c.req.valid('json').codigo, c.req.raw.headers);
      const res = responderOk(c, { usuarioId });
      copiarCabeceras(cabeceras, res.headers);
      res.headers.set('Cache-Control', 'private, no-store');
      return res as never;
    } catch (e) {
      if (e instanceof CredencialesInvalidas) return responderFallo(c, 'NO_AUTENTICADO', 'El código no es válido o venció. Vuelve a intentarlo.') as never;
      throw e;
    }
  });

  app.openapi(rutas.activarSegundoFactor, async (c) => {
    const sesion = await auth.obtenerSesion(c.req.raw.headers);
    if (!sesion) return responderFallo(c, 'NO_AUTENTICADO', 'Inicia sesión para continuar.') as never;
    await limite.consumir(sesion.correo, c.req.header('cf-connecting-ip'));
    try {
      const r = await auth.iniciarActivacionSegundoFactor(c.req.raw.headers, c.req.valid('json').contrasena);
      c.header('Cache-Control', 'private, no-store');
      return responderOk(c, r) as never;
    } catch (e) {
      if (e instanceof CredencialesInvalidas) return responderFallo(c, 'NO_AUTENTICADO', 'La contraseña no es correcta.') as never;
      throw e;
    }
  });

  app.openapi(rutas.confirmarSegundoFactor, async (c) => {
    if (!(await auth.obtenerSesion(c.req.raw.headers))) return responderFallo(c, 'NO_AUTENTICADO', 'Inicia sesión para continuar.') as never;
    try {
      const { cabeceras } = await auth.confirmarSegundoFactor(c.req.raw.headers, c.req.valid('json').codigo);
      const res = responderOk(c, { sesionesCerradas: true as const });
      copiarCabeceras(cabeceras, res.headers);
      res.headers.set('Cache-Control', 'private, no-store');
      return res as never;
    } catch (e) {
      if (e instanceof CredencialesInvalidas) return responderFallo(c, 'NO_AUTENTICADO', 'El código no es válido. Revisa la hora de tu teléfono y vuelve a intentarlo.') as never;
      throw e;
    }
  });

  app.openapi(rutas.enviarVerificacion, async (c) => {
    const sesion = await auth.obtenerSesion(c.req.raw.headers);
    if (!sesion) return responderFallo(c, 'NO_AUTENTICADO', 'Inicia sesión para continuar.') as never;
    // Mismo límite que el ingreso (por correo e IP) además del de reenvíos por cuenta: evita enviar correos en masa.
    await limite.consumir(sesion.correo, c.req.header('cf-connecting-ip'));
    const r = await deps.verificacion.solicitar(sesion.usuarioId);
    c.header('Cache-Control', 'private, no-store');
    return responderOk(c, { estado: r.estado }, 202) as never;
  });

  app.openapi(rutas.estadoVerificacion, async (c) => {
    const sesion = await auth.obtenerSesion(c.req.raw.headers);
    if (!sesion) return responderFallo(c, 'NO_AUTENTICADO', 'Inicia sesión para continuar.') as never;
    c.header('Cache-Control', 'private, no-store');
    return responderOk(c, await deps.verificacion.estado(sesion.usuarioId)) as never;
  });

  app.openapi(rutas.verificarCorreo, async (c) => {
    const resultado = await deps.verificacion.confirmar(c.req.valid('query').token);
    c.header('Cache-Control', 'private, no-store');
    // El token va en la URL: que no salga en el Referer de la página siguiente (seguridad, sección 3.3).
    c.header('Referrer-Policy', 'no-referrer');
    return c.redirect(`/configuracion?correo=${resultado}`, 302) as never;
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
