import { OpenAPIHono, createRoute } from '@hono/zod-openapi';
import { Compra, ConfiguracionPagos, CrearCompraRequest, Fallo, exito, z, type TipoCuenta } from '@mentelyx/contratos';
import type { Context } from 'hono';
import { CabeceraIdempotencia, ganchoValidacion, responderFallo, responderOk, type VariablesBase } from '../../../shared/http';
import { registrar } from '../../../shared/registro';
import { exigirActor, exigirClaveIdempotencia, type ResolverActor } from '../../../shared/sesion';
import type { CompradorSesion } from '../dominio/pasarela-pagos.port';

const json = <T extends z.ZodType>(schema: T) => ({ content: { 'application/json': { schema } } });
const fallos = {
  400: { description: 'Entrada inválida, plan de pago ya vigente o plan de otro tipo de cuenta', ...json(Fallo) },
  401: { description: 'Sin sesión', ...json(Fallo) },
  404: { description: 'No encontrado', ...json(Fallo) },
  409: { description: 'Otro pago en proceso', ...json(Fallo) },
  422: { description: 'Idempotency-Key reutilizada con otra compra', ...json(Fallo) },
  503: { description: 'Pagos deshabilitados o proveedor no disponible', ...json(Fallo) },
};

const rutas = {
  configuracion: createRoute({
    method: 'get',
    path: '/pagos/configuracion',
    summary: 'Modo de pagos, llave pública de Culqi y precios vigentes (M5)',
    responses: { 200: { description: 'Configuración pública de pagos', ...json(exito(ConfiguracionPagos)) }, 401: fallos[401] },
  }),
  comprar: createRoute({
    method: 'post',
    path: '/pagos/compras',
    summary: 'Compra de un plan con un token de Culqi (precio fijado por M5)',
    description:
      'El cuerpo solo lleva el producto y el token de Culqi Checkout; el monto lo fija M5. Un rechazo de la tarjeta responde 200 con estado RECHAZADA (la solicitud fue válida). El plan solo se activa si el cargo se verifica con Culqi.',
    request: { headers: CabeceraIdempotencia, body: { ...json(CrearCompraRequest), required: true } },
    responses: { 200: { description: 'Compra registrada (ver estado)', ...json(exito(Compra)) }, ...fallos },
  }),
  compra: createRoute({
    method: 'get',
    path: '/pagos/compras/{id}',
    summary: 'Estado de una compra propia',
    request: { params: z.object({ id: z.uuid() }) },
    responses: { 200: { description: 'Compra', ...json(exito(Compra)) }, 401: fallos[401], 404: fallos[404] },
  }),
};

export function crearRutasPagos(deps: {
  resolverActor: ResolverActor;
  compradorDeSesion: (cabeceras: Headers) => Promise<CompradorSesion | null>;
  configuracion: () => Promise<ConfiguracionPagos>;
  comprar: (cmd: { actorId: string; correo: string; tipoCuenta: TipoCuenta; claveIdempotencia: string; entrada: unknown }) => Promise<Compra>;
  consultar: (actorId: string, compraId: string) => Promise<Compra>;
}) {
  const app = new OpenAPIHono<{ Variables: VariablesBase }>({ defaultHook: ganchoValidacion });
  const sinCache = (c: Context) => c.header('Cache-Control', 'private, no-store');

  app.openapi(rutas.configuracion, async (c) => {
    await exigirActor(deps.resolverActor, c.req.raw.headers);
    sinCache(c);
    return responderOk(c, await deps.configuracion()) as never;
  });
  app.openapi(rutas.comprar, async (c) => {
    const actorId = await exigirActor(deps.resolverActor, c.req.raw.headers);
    const claveIdempotencia = exigirClaveIdempotencia(c.req.raw.headers);
    const comprador = await deps.compradorDeSesion(c.req.raw.headers);
    if (!comprador) return responderFallo(c, 'NO_AUTENTICADO', 'Inicia sesión para continuar.') as never;
    sinCache(c);
    return responderOk(c, await deps.comprar({ actorId, ...comprador, claveIdempotencia, entrada: c.req.valid('json') })) as never;
  });
  app.openapi(rutas.compra, async (c) => {
    const actorId = await exigirActor(deps.resolverActor, c.req.raw.headers);
    sinCache(c);
    return responderOk(c, await deps.consultar(actorId, c.req.valid('param').id)) as never;
  });
  return app;
}

const LIMITE_CUERPO_WEBHOOK = 64 * 1024;

/** Comparación en tiempo constante de dos cadenas (cabecera Basic del webhook). */
function igualesSeguras(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diferencia = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) diferencia |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diferencia === 0;
}

/**
 * Webhook de Culqi: POST /api/v1/webhooks/culqi. Se monta ANTES de los middlewares de Origin y CSRF porque lo llama
 * el servidor de Culqi (sin cookies ni Origin). No confía en el cuerpo: solo extrae el id del cargo y lo vuelve a
 * consultar a Culqi con la llave secreta. Opcionalmente exige autenticación Basic configurada en CulqiPanel.
 */
export function crearRutaWebhookCulqi(deps: {
  conciliar: (cuerpo: unknown) => Promise<{ resultado: string; compraId: string | null }>;
  basic: { usuario: string; clave: string } | null;
}) {
  const app = new OpenAPIHono<{ Variables: VariablesBase }>();
  app.post('/webhooks/culqi', async (c) => {
    if (deps.basic) {
      const esperado = `Basic ${btoa(`${deps.basic.usuario}:${deps.basic.clave}`)}`;
      if (!igualesSeguras(c.req.header('authorization') ?? '', esperado)) return responderFallo(c, 'NO_AUTENTICADO', 'Credenciales del webhook no válidas.');
    }
    const declarado = Number(c.req.header('content-length') ?? '0');
    if (declarado > LIMITE_CUERPO_WEBHOOK) return responderFallo(c, 'ENTRADA_INVALIDA', 'Evento demasiado grande.');
    const crudo = await c.req.text();
    if (crudo.length > LIMITE_CUERPO_WEBHOOK) return responderFallo(c, 'ENTRADA_INVALIDA', 'Evento demasiado grande.');
    let cuerpo: unknown;
    try {
      cuerpo = JSON.parse(crudo);
    } catch {
      return responderFallo(c, 'ENTRADA_INVALIDA', 'Evento ilegible.');
    }
    const r = await deps.conciliar(cuerpo);
    registrar('info', 'pagos.webhook.culqi', { resultado: r.resultado, tipo: typeof (cuerpo as { type?: unknown })?.type === 'string' ? (cuerpo as { type: string }).type.slice(0, 60) : '-' });
    return responderOk(c, { recibido: true });
  });
  return app;
}
