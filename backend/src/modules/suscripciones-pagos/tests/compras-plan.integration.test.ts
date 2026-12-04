import { MongoClient, type Db } from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearApp, EntornoApp } from '../../../app';
import { MemoriaAlmacenObjetos } from '../../cursos-contenidos';
import { crearConexionBd, type ConexionBd } from '../../../shared/bd/conexion';
import type { PasarelaPagosPort, ResultadoCargo } from '../index';

// Compra de planes con Culqi en modo TEST (ADR-082, ADR-093), con una pasarela de prueba en lugar de Culqi: valida
// precio desde el backend, idempotencia, protección contra cobros duplicados, activación solo tras verificar el cargo
// y el webhook con consulta de estado. Las pruebas reales contra la API TEST de Culqi están en scripts/ (requieren llaves).
// PostgreSQL y MongoDB locales de Docker Compose; cuentas ficticias (@ejemplo.test).
const base = {
  ENTORNO: 'ci',
  DATABASE_URL: process.env.DATABASE_URL!,
  NEON_WS_PROXY: process.env.NEON_WS_PROXY,
  AUTH_SECRET: 'secreto-solo-para-pruebas-de-integracion-0123456789',
  AUTH_URL: 'http://localhost',
  MONGODB_URL: process.env.MONGODB_URL!,
  MONGODB_DB: 'mentelyx_pruebas',
  PAGOS_MODO: 'test',
};

/** Pasarela de prueba: el sufijo del token decide el resultado. Guarda los cargos para `consultarCargo`. */
class PasarelaDePrueba implements PasarelaPagosPort {
  cargosCreados = 0;
  readonly cargos = new Map<string, ResultadoCargo>();
  /** Si se define, el cargo aprobado informa este monto (simula un cargo que no corresponde a la compra). */
  montoForzado: number | null = null;

  async crearCargo(cmd: Parameters<PasarelaPagosPort['crearCargo']>[0]): Promise<ResultadoCargo> {
    this.cargosCreados++;
    await new Promise((r) => setTimeout(r, 30));
    const id = `chr_test_${crypto.randomUUID().replaceAll('-', '').slice(0, 16)}`;
    if (cmd.token.includes('rechazo')) {
      return { tipo: 'RECHAZADO', codigo: 'insufficient_funds', mensajeUsuario: 'Tu tarjeta no tiene fondos suficientes.', cargoId: null };
    }
    if (cmd.token.includes('tresds')) return { tipo: 'REQUIERE_AUTENTICACION' };
    const aprobado: ResultadoCargo = { tipo: 'APROBADO', cargoId: id, montoCentimos: this.montoForzado ?? cmd.montoCentimos, moneda: cmd.moneda, referencia: cmd.referencia };
    this.cargos.set(id, aprobado);
    if (cmd.token.includes('incierto')) return { tipo: 'INCIERTO', detalle: 'timeout' };
    return aprobado;
  }
  async consultarCargo(cargoId: string) {
    return this.cargos.get(cargoId) ?? null;
  }
}

let conexion: ConexionBd;
let mongo: MongoClient;
let db: Db;
const almacen = new MemoriaAlmacenObjetos();
let pasarela = new PasarelaDePrueba();

type R = { estado: number; cuerpo: { ok: boolean; data: any; error?: { code: string; details?: any } }; cookies: string }; // eslint-disable-line @typescript-eslint/no-explicit-any
const crear = (entorno: Record<string, unknown> = {}) =>
  crearApp(EntornoApp.parse({ ...base, ...entorno }), conexion, {
    almacen,
    mongo: async () => db,
    segundoPlano: () => undefined,
    limiteTasa: { consumir: async () => ({ permitido: true as const }) },
    embeddings: null,
    pasarelaPagos: pasarela,
  });
const app = (entorno: Record<string, unknown> = {}) => crear(entorno).app;

async function pedir(ruta: string, init: RequestInit & { cookie?: string; clave?: string } = {}): Promise<R> {
  const a = app();
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  headers.set('cf-connecting-ip', '198.51.100.92');
  headers.set('origin', 'http://localhost');
  if (init.cookie) headers.set('cookie', init.cookie);
  if (init.clave) headers.set('idempotency-key', init.clave);
  if (!['GET', 'HEAD'].includes(init.method ?? 'GET')) {
    const csrf = await a.request('http://localhost/api/v1/auth/csrf', { headers });
    const token = (await csrf.json()) as { data: { token: string } };
    const previa = csrf.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    if (previa) headers.set('cookie', [headers.get('cookie'), previa].filter(Boolean).join('; '));
    headers.set('x-csrf-token', token.data.token);
  }
  const r = await a.fetch(new Request(`http://localhost/api/v1${ruta}`, { ...init, headers }));
  return { estado: r.status, cuerpo: (await r.json()) as R['cuerpo'], cookies: r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') };
}

/** El servidor de Culqi llama sin cookies, sin Origin y sin token CSRF. */
async function webhook(cuerpo: unknown, entorno: Record<string, unknown> = {}, cabeceras: Record<string, string> = {}) {
  const r = await app(entorno).fetch(
    new Request('http://localhost/api/v1/webhooks/culqi', { method: 'POST', headers: { 'content-type': 'application/json', ...cabeceras }, body: JSON.stringify(cuerpo) }),
  );
  return { estado: r.status, cuerpo: (await r.json()) as R['cuerpo'] };
}

async function cuenta(): Promise<string> {
  const r = await pedir('/auth/registro', {
    method: 'POST',
    body: JSON.stringify({ nombre: 'Estudiante Ficticia', correo: `pago-${crypto.randomUUID().slice(0, 8)}@ejemplo.test`, contrasena: 'Mi cuaderno tiene hojas azules', nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' }),
  });
  expect(r.estado).toBe(201);
  return r.cookies;
}
/** Cuenta Docente (ADR-099): registro diferenciado, sin nivel educativo. */
async function cuentaDocente(): Promise<{ cookie: string; usuarioId: string }> {
  const r = await pedir('/auth/registro', {
    method: 'POST',
    body: JSON.stringify({ nombre: 'Docente Ficticia', correo: `doc-${crypto.randomUUID().slice(0, 8)}@ejemplo.test`, contrasena: 'Mi cuaderno tiene hojas azules', tipoCuenta: 'DOCENTE', modalidad: 'LIBRE', condicionEdad: 'ADULTO' }),
  });
  expect(r.estado).toBe(201);
  return { cookie: r.cookies, usuarioId: r.cuerpo.data.usuarioId };
}
const clave = () => `compra-${crypto.randomUUID()}`;
const token = (tipo = 'exito') => `tkn_test_${tipo}${crypto.randomUUID().replaceAll('-', '').slice(0, 12)}`;
const comprar = (cookie: string, producto: string, tk: string, k = clave()) =>
  pedir('/pagos/compras', { method: 'POST', cookie, clave: k, body: JSON.stringify({ producto, token: tk }) });
const derechos = async (cookie: string) => (await pedir('/suscripciones/me/derechos', { cookie })).cuerpo.data as { producto: string; periodo: { inicio: string; fin: string }; recursos: { recurso: string; limite: number; consumido: number }[] };
const limiteGeneral = (d: Awaited<ReturnType<typeof derechos>>) => d.recursos.find((x) => x.recurso === 'CONSULTA_GENERAL')!.limite;

beforeAll(async () => {
  conexion = crearConexionBd({ DATABASE_URL: base.DATABASE_URL, NEON_WS_PROXY: base.NEON_WS_PROXY });
  mongo = new MongoClient(base.MONGODB_URL);
  await mongo.connect();
  db = mongo.db(base.MONGODB_DB);
});
afterAll(async () => {
  await mongo.close();
  await conexion.cerrar();
});

describe('M5 · compra de planes (Culqi TEST, pasarela de prueba)', () => {
  it('publica los precios vigentes leídos de M5 y exige sesión', async () => {
    expect((await pedir('/pagos/configuracion')).estado).toBe(401);
    const cookie = await cuenta();
    const r = await pedir('/pagos/configuracion', { cookie });
    expect(r.estado).toBe(200);
    expect(r.cuerpo.data.modo).toBe('test');
    expect(r.cuerpo.data.planes).toEqual([
      { producto: 'EST_ESTANDAR', montoCentimos: 3990, moneda: 'PEN', periodicidad: 'MENSUAL' },
      { producto: 'EST_PLUS', montoCentimos: 5990, moneda: 'PEN', periodicidad: 'MENSUAL' },
      { producto: 'EST_PREMIUM', montoCentimos: 8990, moneda: 'PEN', periodicidad: 'MENSUAL' },
      { producto: 'DOC_INICIAL', montoCentimos: 5500, moneda: 'PEN', periodicidad: 'MENSUAL' },
    ]);
  });

  it('pago exitoso: verifica el cargo, activa el plan y conserva lo consumido; un reintento no cobra dos veces', async () => {
    pasarela = new PasarelaDePrueba();
    const cookie = await cuenta();
    expect((await derechos(cookie)).producto).toBe('EST_GRATUITO');
    const k = clave();
    const tk = token();
    const r = await comprar(cookie, 'EST_ESTANDAR', tk, k);
    expect(r.estado).toBe(200);
    expect(r.cuerpo.data).toMatchObject({ producto: 'EST_ESTANDAR', montoCentimos: 3990, moneda: 'PEN', estado: 'PAGADA', mensaje: null });
    expect(r.cuerpo.data.periodo.fin > r.cuerpo.data.periodo.inicio).toBe(true);
    const d = await derechos(cookie);
    expect(d.producto).toBe('EST_ESTANDAR');
    expect(limiteGeneral(d)).toBe(250);
    expect(d.periodo.fin).toBe(r.cuerpo.data.periodo.fin);

    // Mismo Idempotency-Key y mismo cuerpo: misma compra, sin otro cargo.
    const repetida = await comprar(cookie, 'EST_ESTANDAR', tk, k);
    expect(repetida.cuerpo.data.id).toBe(r.cuerpo.data.id);
    expect(pasarela.cargosCreados).toBe(1);
    // Misma clave con otro cuerpo: 422.
    expect((await comprar(cookie, 'EST_PLUS', token(), k)).cuerpo.error?.code).toBe('CLAVE_IDEMPOTENCIA_REUTILIZADA');
    // Otra clave en el mismo periodo pagado: no se vuelve a cobrar.
    const otra = await comprar(cookie, 'EST_PREMIUM', token());
    expect(otra.estado).toBe(400);
    expect(otra.cuerpo.error?.details?.motivo).toBe('PLAN_DE_PAGO_VIGENTE');
    expect(pasarela.cargosCreados).toBe(1);
    // La compra solo es visible para su dueña.
    expect((await pedir(`/pagos/compras/${r.cuerpo.data.id}`, { cookie })).cuerpo.data.estado).toBe('PAGADA');
    expect((await pedir(`/pagos/compras/${r.cuerpo.data.id}`, { cookie: await cuenta() })).estado).toBe(404);
  });

  it('pago rechazado: no activa nada y permite reintentar con otra tarjeta', async () => {
    pasarela = new PasarelaDePrueba();
    const cookie = await cuenta();
    const r = await comprar(cookie, 'EST_PLUS', token('rechazo'));
    expect(r.estado).toBe(200);
    expect(r.cuerpo.data).toMatchObject({ estado: 'RECHAZADA', mensaje: 'Tu tarjeta no tiene fondos suficientes.', periodo: null });
    expect((await derechos(cookie)).producto).toBe('EST_GRATUITO');
    const ok = await comprar(cookie, 'EST_PLUS', token());
    expect(ok.cuerpo.data.estado).toBe('PAGADA');
    expect(limiteGeneral(await derechos(cookie))).toBe(450);
  });

  it('3D Secure (pendiente): no cobra ni activa', async () => {
    pasarela = new PasarelaDePrueba();
    const cookie = await cuenta();
    const r = await comprar(cookie, 'EST_ESTANDAR', token('tresds'));
    expect(r.cuerpo.data.estado).toBe('REQUIERE_AUTENTICACION');
    expect((await derechos(cookie)).producto).toBe('EST_GRATUITO');
  });

  it('el precio no viaja del cliente y no se aceptan tokens LIVE en modo TEST', async () => {
    const cookie = await cuenta();
    const conMonto = await pedir('/pagos/compras', { method: 'POST', cookie, clave: clave(), body: JSON.stringify({ producto: 'EST_PREMIUM', token: token(), montoCentimos: 100 }) });
    expect(conMonto.estado).toBe(400);
    expect((await comprar(cookie, 'EST_PREMIUM', 'tkn_live_abcdefghijkl')).estado).toBe(400);
    expect((await comprar(cookie, 'DOC_LIVE', token())).estado).toBe(400);
    expect((await pedir('/pagos/compras', { method: 'POST', cookie, body: JSON.stringify({ producto: 'EST_PLUS', token: token() }) })).cuerpo.error?.code).toBe('CLAVE_IDEMPOTENCIA_REQUERIDA');
  });

  it('cada tipo de cuenta compra solo sus planes: Docente Inicial para docentes, Estudiante para estudiantes', async () => {
    pasarela = new PasarelaDePrueba();
    const estudiante = await comprar(await cuenta(), 'DOC_INICIAL', token());
    expect(estudiante.estado).toBe(400);
    expect(estudiante.cuerpo.error?.code).toBe('TIPO_CUENTA_NO_PERMITIDO');
    const { cookie } = await cuentaDocente();
    const docente = await comprar(cookie, 'EST_ESTANDAR', token());
    expect(docente.estado).toBe(400);
    expect(docente.cuerpo.error?.code).toBe('TIPO_CUENTA_NO_PERMITIDO');
    expect(pasarela.cargosCreados).toBe(0);
  });

  it('Docente Inicial (S/55): activa sus recursos y el almacenamiento se descuenta del documental', async () => {
    pasarela = new PasarelaDePrueba();
    const { cookie, usuarioId } = await cuentaDocente();
    expect((await derechos(cookie)).producto).toBe('EST_GRATUITO');
    const r = await comprar(cookie, 'DOC_INICIAL', token());
    expect(r.cuerpo.data).toMatchObject({ producto: 'DOC_INICIAL', montoCentimos: 5500, estado: 'PAGADA' });
    const d = await derechos(cookie);
    // Se informa el plan pagado aunque sigan filas del gratuito que el plan docente no incluye (hasta fin de mes).
    expect(d.producto).toBe('DOC_INICIAL');
    expect(d.periodo.fin).toBe(r.cuerpo.data.periodo.fin);
    const limite = (c: string) => d.recursos.find((x) => x.recurso === c)?.limite;
    expect([limite('DOCUMENTO_EQUIVALENTE'), limite('CONSULTA_GENERAL'), limite('CONSULTA_TECNICA'), limite('RAZONAMIENTO_PROFUNDO'), limite('ILUSTRACION_ESTANDAR')]).toEqual([30, 100, 50, 10, 30]);
    expect(limite('ALMACENAMIENTO_DOCUMENTAL_BYTES')).toBe(10_000_000_000);

    // M2 pide ALMACENAMIENTO_BYTES; con el plan docente vigente se descuenta de los 10 GB documentales.
    const recursos = crear().m5.recursosDePlan('M2');
    const operationKey = `m2:prueba:${crypto.randomUUID()}`;
    const cmd = { actorId: usuarioId, recurso: 'ALMACENAMIENTO_BYTES', cantidad: 2_000_000, operationKey };
    const reserva = await recursos.reservarRecursoPlan(cmd);
    expect(reserva).toMatchObject({ estado: 'RESERVADO', disponibles: 10_000_000_000 - 2_000_000, repetida: false });
    expect(await recursos.reservarRecursoPlan(cmd)).toMatchObject({ estado: 'RESERVADO', situacion: 'PENDIENTE', repetida: true });
    await recursos.confirmarRecursoPlan({ operationKey });
    const tras = await derechos(cookie);
    expect(tras.recursos.find((x) => x.recurso === 'ALMACENAMIENTO_DOCUMENTAL_BYTES')!.consumido).toBe(2_000_000);
    expect(tras.recursos.find((x) => x.recurso === 'ALMACENAMIENTO_BYTES')?.consumido ?? 0).toBe(0);
  });

  it('dos compras simultáneas con claves distintas: un solo cargo', async () => {
    pasarela = new PasarelaDePrueba();
    const cookie = await cuenta();
    await derechos(cookie);
    const rs = await Promise.all([comprar(cookie, 'EST_ESTANDAR', token()), comprar(cookie, 'EST_PLUS', token()), comprar(cookie, 'EST_PREMIUM', token())]);
    const pagadas = rs.filter((r) => r.cuerpo.data?.estado === 'PAGADA');
    expect(pagadas).toHaveLength(1);
    expect(rs.filter((r) => r.estado === 409 || r.cuerpo.error?.details?.motivo === 'PLAN_DE_PAGO_VIGENTE')).toHaveLength(2);
    expect(pasarela.cargosCreados).toBe(1);
  });

  it('respuesta incierta: queda PENDIENTE, bloquea otra compra y el webhook la confirma consultando a Culqi', async () => {
    pasarela = new PasarelaDePrueba();
    const cookie = await cuenta();
    const r = await comprar(cookie, 'EST_PREMIUM', token('incierto'));
    expect(r.cuerpo.data.estado).toBe('PENDIENTE');
    expect((await comprar(cookie, 'EST_PLUS', token())).cuerpo.error?.code).toBe('OPERACION_EN_CURSO');
    expect((await derechos(cookie)).producto).toBe('EST_GRATUITO');
    const [cargoId] = [...pasarela.cargos.keys()];

    // Un evento sin cargo o con un cargo que Culqi no conoce no cambia nada (el cuerpo nunca se cree).
    expect((await webhook({ type: 'charge.creation.succeeded', data: '{"id":"chr_test_inventado123456"}' })).estado).toBe(200);
    expect((await webhook({ hola: 'mundo' })).estado).toBe(200);
    expect((await pedir(`/pagos/compras/${r.cuerpo.data.id}`, { cookie })).cuerpo.data.estado).toBe('PENDIENTE');

    // Evento real (el `data` de Culqi llega como JSON serializado): sin cookies, Origin ni CSRF.
    const w = await webhook({ object: 'event', type: 'charge.creation.succeeded', data: JSON.stringify({ object: 'charge', id: cargoId }) });
    expect(w.estado).toBe(200);
    expect((await pedir(`/pagos/compras/${r.cuerpo.data.id}`, { cookie })).cuerpo.data.estado).toBe('PAGADA');
    expect((await derechos(cookie)).producto).toBe('EST_PREMIUM');
    // Evento repetido: idempotente.
    expect((await webhook({ type: 'charge.creation.succeeded', data: { id: cargoId } })).estado).toBe(200);
    expect(pasarela.cargosCreados).toBe(1);
  });

  it('un cargo aprobado que no coincide con la compra queda en revisión y no activa el plan', async () => {
    pasarela = new PasarelaDePrueba();
    pasarela.montoForzado = 100;
    const cookie = await cuenta();
    const r = await comprar(cookie, 'EST_ESTANDAR', token());
    expect(r.cuerpo.data.estado).toBe('ERROR');
    expect((await derechos(cookie)).producto).toBe('EST_GRATUITO');
  });

  it('webhook con autenticación Basic configurada rechaza credenciales ajenas', async () => {
    const entorno = { CULQI_WEBHOOK_USUARIO: 'culqi', CULQI_WEBHOOK_CLAVE: 'clave-de-prueba-0123456789' };
    expect((await webhook({ type: 'x' }, entorno)).estado).toBe(401);
    expect((await webhook({ type: 'x' }, entorno, { authorization: `Basic ${btoa('culqi:otra-clave-0123456789')}` })).estado).toBe(401);
    expect((await webhook({ type: 'x' }, entorno, { authorization: `Basic ${btoa('culqi:clave-de-prueba-0123456789')}` })).estado).toBe(200);
  });

  it('con pagos deshabilitados no se cobra nada', async () => {
    const a = crearApp(EntornoApp.parse({ ...base, PAGOS_MODO: 'deshabilitado' }), conexion, { almacen, mongo: async () => db, segundoPlano: () => undefined, embeddings: null }).app;
    const r = await a.fetch(new Request('http://localhost/api/v1/webhooks/culqi', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"data":{"id":"chr_test_abcdefabcdef"}}' }));
    expect(r.status).toBe(200);
  });
});
