import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import type { MiddlewareHandler } from 'hono';
import {
  ColaRevision,
  DatosPerfilDocente,
  DecisionRevision,
  EstadoSolicitud,
  EstadosHabilitacion,
  Fallo,
  MAX_BYTES_ARCHIVO_HABILITACION,
  PerfilDocente,
  Revocacion,
  SolicitudAutorizacionEnsenar,
  SolicitudCredencialAcademica,
  SolicitudEnRevision,
  SolicitudVerificacionIdentidad,
  exito,
} from '@mentelyx/contratos';
import { ErrorAplicacion } from '../../../shared/errores';
import { ganchoValidacion, responderOk, type VariablesBase } from '../../../shared/http';
import type { ArchivoSubido, ServicioHabilitacion } from '../aplicacion/habilitacion.use-cases';
import type { CuentasM4 } from '../dominio/puertos';

/**
 * Habilitación (API, sección 2.4 y 4.5; ADR-099). La cuenta sale siempre de la sesión del servidor. Los documentos
 * llegan en `multipart/form-data` directamente al Worker (no hay URL prefirmada: el bucket no expone credenciales S3)
 * y se guardan en R2 privado; nunca se envían a proveedores de IA.
 */
const json = <T extends z.ZodType>(schema: T) => ({ content: { 'application/json': { schema } } });
const errores = {
  400: { description: 'Entrada inválida', ...json(Fallo) },
  401: { description: 'Sin sesión', ...json(Fallo) },
  403: { description: 'Origen o CSRF inválido, o función no disponible para la cuenta', ...json(Fallo) },
  404: { description: 'No encontrado', ...json(Fallo) },
  409: { description: 'Solicitud en curso o modalidad incompatible', ...json(Fallo) },
};
const erroresArchivo = { 413: { description: 'Archivo demasiado grande', ...json(Fallo) }, 415: { description: 'Tipo de archivo no permitido', ...json(Fallo) } };
const binario = z.any().openapi({ type: 'string', format: 'binary' });
const multipart = <T extends z.ZodType>(schema: T) => ({ content: { 'multipart/form-data': { schema } }, required: true });
const Id = z.object({ id: z.uuid() });
const ParamCola = z.object({ cola: ColaRevision });
const SolicitudCreada = exito(z.object({ id: z.uuid(), estado: EstadoSolicitud }));

/** Corta antes de leer el cuerpo: dos archivos de 10 MB más los campos de texto. */
const limiteCuerpo: MiddlewareHandler = async (c, next) => {
  const largo = Number(c.req.header('content-length') ?? '0');
  if (largo > 2 * MAX_BYTES_ARCHIVO_HABILITACION + 64_000) throw new ErrorAplicacion('ARCHIVO_DEMASIADO_GRANDE', 'Cada archivo puede pesar hasta 10 MB.');
  await next();
};

const rutas = {
  estados: createRoute({ method: 'get', path: '/habilitacion/me', responses: { 200: { description: 'Estados independientes de identidad, credenciales y autorización para enseñar', ...json(exito(EstadosHabilitacion)) }, ...errores } }),
  identidad: createRoute({
    method: 'post',
    path: '/habilitacion/verificaciones-documentales',
    middleware: [limiteCuerpo] as const,
    request: { body: multipart(SolicitudVerificacionIdentidad.extend({ archivo: binario })) },
    responses: { 201: { description: 'Solicitud registrada; la revisa una persona', ...json(SolicitudCreada) }, ...errores, ...erroresArchivo },
  }),
  credencial: createRoute({
    method: 'post',
    path: '/habilitacion/credenciales-academicas',
    middleware: [limiteCuerpo] as const,
    request: { body: multipart(SolicitudCredencialAcademica.extend({ archivo: binario })) },
    responses: { 201: { description: 'Credencial registrada; la confirma una persona', ...json(SolicitudCreada) }, ...errores, ...erroresArchivo },
  }),
  autorizacion: createRoute({
    method: 'post',
    path: '/habilitacion/solicitudes-tutoria',
    request: { body: { ...json(SolicitudAutorizacionEnsenar), required: true } },
    responses: { 201: { description: 'Autorización aprobada por el sistema, pendiente de un requisito o en revisión', ...json(SolicitudCreada) }, ...errores },
  }),
  perfil: createRoute({ method: 'get', path: '/docentes/me/perfil', responses: { 200: { description: 'Perfil docente declarado', ...json(exito(PerfilDocente)) }, ...errores } }),
  guardarPerfil: createRoute({
    method: 'put',
    path: '/docentes/me/perfil',
    request: { body: { ...json(DatosPerfilDocente), required: true } },
    responses: { 200: { description: 'Perfil guardado', ...json(exito(PerfilDocente)) }, ...errores },
  }),
  cola: createRoute({
    method: 'get',
    path: '/admin/habilitacion/{cola}',
    request: { params: ParamCola, query: z.object({ estado: EstadoSolicitud.exclude(['NO_SOLICITADA']).default('PENDIENTE') }) },
    responses: { 200: { description: 'Solicitudes de la cola (máx. 50; prioridad alta primero)', ...json(exito(z.array(SolicitudEnRevision))) }, ...errores },
  }),
  decidir: createRoute({
    method: 'post',
    path: '/admin/habilitacion/{cola}/{id}/decision',
    request: { params: ParamCola.extend(Id.shape), body: { ...json(DecisionRevision), required: true } },
    responses: { 200: { description: 'Decisión registrada', ...json(exito(SolicitudEnRevision)) }, ...errores, 412: { description: 'La solicitud cambió', ...json(Fallo) } },
  }),
  revocar: createRoute({
    method: 'post',
    path: '/admin/habilitacion/{cola}/{id}/revocacion',
    request: { params: ParamCola.extend(Id.shape), body: { ...json(Revocacion), required: true } },
    responses: { 200: { description: 'Aprobación revocada', ...json(exito(SolicitudEnRevision)) }, ...errores, 412: { description: 'La solicitud cambió', ...json(Fallo) } },
  }),
  documento: createRoute({
    method: 'get',
    path: '/admin/habilitacion/documentos/{id}',
    request: { params: Id },
    responses: { 200: { description: 'Documento (PDF, JPG o PNG); solo superadministrador con MFA', content: { 'application/octet-stream': { schema: binario } } }, ...errores },
  }),
};

/** `archivo` puede repetirse (anverso y reverso). Solo se aceptan objetos File. */
async function archivosDe(valor: unknown): Promise<ArchivoSubido[]> {
  const lista = Array.isArray(valor) ? valor : valor === undefined ? [] : [valor];
  if (!lista.every((v): v is File => v instanceof File)) throw new ErrorAplicacion('ENTRADA_INVALIDA', 'Adjunta el documento como archivo.');
  return Promise.all(lista.map(async (f) => ({ bytes: new Uint8Array(await f.arrayBuffer()) })));
}

export function crearRutasHabilitacion(servicio: ServicioHabilitacion, cuentas: CuentasM4) {
  const app = new OpenAPIHono<{ Variables: VariablesBase }>({ defaultHook: ganchoValidacion });
  const privado = (c: { header: (k: string, v: string) => void }) => c.header('Cache-Control', 'private, no-store');
  const sesion = async (h: Headers) => {
    const s = await cuentas.sesion(h);
    if (!s) throw new ErrorAplicacion('NO_AUTENTICADO', 'Inicia sesión para continuar.');
    return s;
  };
  const admin = async (h: Headers) => servicio.exigirAdministrador(await cuentas.sesion(h));

  app.openapi(rutas.estados, async (c) => {
    privado(c);
    return responderOk(c, await servicio.estados(await sesion(c.req.raw.headers))) as never;
  });
  app.openapi(rutas.identidad, async (c) => {
    const { archivo, ...datos } = c.req.valid('form');
    const s = await servicio.solicitarIdentidad(await sesion(c.req.raw.headers), datos, await archivosDe(archivo));
    privado(c);
    return responderOk(c, { id: s.id, estado: s.estado }, 201) as never;
  });
  app.openapi(rutas.credencial, async (c) => {
    const { archivo, ...datos } = c.req.valid('form');
    const s = await servicio.solicitarCredencial(await sesion(c.req.raw.headers), datos, await archivosDe(archivo));
    privado(c);
    return responderOk(c, { id: s.id, estado: s.estado }, 201) as never;
  });
  app.openapi(rutas.autorizacion, async (c) => {
    const s = await servicio.solicitarAutorizacion(await sesion(c.req.raw.headers), c.req.valid('json'));
    privado(c);
    return responderOk(c, { id: s.id, estado: s.estado }, 201) as never;
  });
  app.openapi(rutas.perfil, async (c) => {
    privado(c);
    return responderOk(c, await servicio.perfil(await sesion(c.req.raw.headers))) as never;
  });
  app.openapi(rutas.guardarPerfil, async (c) => {
    privado(c);
    return responderOk(c, await servicio.guardarPerfil(await sesion(c.req.raw.headers), c.req.valid('json'))) as never;
  });

  app.openapi(rutas.cola, async (c) => {
    await admin(c.req.raw.headers);
    privado(c);
    return responderOk(c, await servicio.cola(c.req.valid('param').cola, c.req.valid('query').estado)) as never;
  });
  app.openapi(rutas.decidir, async (c) => {
    const revisor = await admin(c.req.raw.headers);
    const { cola, id } = c.req.valid('param');
    privado(c);
    return responderOk(c, await servicio.decidir(revisor, cola, id, c.req.valid('json'))) as never;
  });
  app.openapi(rutas.revocar, async (c) => {
    const revisor = await admin(c.req.raw.headers);
    const { cola, id } = c.req.valid('param');
    privado(c);
    return responderOk(c, await servicio.revocar(revisor, cola, id, c.req.valid('json').motivo)) as never;
  });
  app.openapi(rutas.documento, async (c) => {
    await admin(c.req.raw.headers);
    const d = await servicio.documento(c.req.valid('param').id);
    // Se muestra en el navegador del administrador, aislado: sin scripts, sin caché, sin adivinar el tipo.
    return new Response(d.cuerpo, {
      headers: {
        'Content-Type': d.tipoContenido,
        'Content-Disposition': 'inline',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        // `sandbox` impediría al visor de PDF del navegador mostrar el archivo; a las imágenes sí se les aplica.
        'Content-Security-Policy': d.tipoContenido === 'application/pdf' ? "default-src 'none'" : "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
        'Referrer-Policy': 'no-referrer',
      },
    }) as never;
  });
  return app;
}
