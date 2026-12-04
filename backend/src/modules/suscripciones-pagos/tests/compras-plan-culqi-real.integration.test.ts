import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient, type Db } from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearApp, EntornoApp } from '../../../app';
import { MemoriaAlmacenObjetos } from '../../cursos-contenidos';
import { crearConexionBd, type ConexionBd } from '../../../shared/bd/conexion';
import { PostgresComprasPlan } from '../infraestructura/postgres-compras-plan.repository';

/**
 * Pruebas REALES contra el entorno de pruebas de Culqi (ADR-082): adaptador real, PostgreSQL local y llaves TEST.
 * Se omiten si no existen CULQI_LLAVE_PUBLICA y CULQI_LLAVE_SECRETA (pk_test_/sk_test_) en el entorno. Nunca se
 * imprimen las llaves. Las tarjetas son las de prueba publicadas por Culqi; se tokenizan aquí (solo para la prueba),
 * igual que lo haría Culqi Checkout en el navegador, y no se guardan en ningún lugar.
 * Uso: cargar las variables de backend/.dev.vars en el entorno y ejecutar este archivo con el proyecto «integracion».
 */
const PUBLICA = process.env.CULQI_LLAVE_PUBLICA ?? '';
const SECRETA = process.env.CULQI_LLAVE_SECRETA ?? '';
const HAY_LLAVES = PUBLICA.startsWith('pk_test_') && SECRETA.startsWith('sk_test_');

const base = {
  ENTORNO: 'ci',
  DATABASE_URL: process.env.DATABASE_URL!,
  NEON_WS_PROXY: process.env.NEON_WS_PROXY,
  AUTH_SECRET: 'secreto-solo-para-pruebas-de-integracion-0123456789',
  AUTH_URL: 'http://localhost',
  MONGODB_URL: process.env.MONGODB_URL!,
  MONGODB_DB: 'mentelyx_pruebas',
  PAGOS_MODO: 'test',
  CULQI_LLAVE_PUBLICA: PUBLICA,
  CULQI_LLAVE_SECRETA: SECRETA,
};

/** Tarjetas de prueba de la documentación de Culqi (consultada el 03/12/2026). */
const TARJETAS = {
  exitosa: { card_number: '4111111111111111', expiration_month: '09', expiration_year: '2030', cvv: '123' },
  fondosInsuficientes: { card_number: '4000040000000008', expiration_month: '03', expiration_year: '2030', cvv: '295' },
};

let conexion: ConexionBd;
let mongo: MongoClient;
let db: Db;
const evidencia: Array<Record<string, unknown>> = [];

const app = () =>
  crearApp(EntornoApp.parse(base), conexion, { almacen: new MemoriaAlmacenObjetos(), mongo: async () => db, segundoPlano: () => undefined, embeddings: null, limiteTasa: { consumir: async () => ({ permitido: true as const }) } }).app;

type R = { estado: number; cuerpo: { ok: boolean; data: any; error?: { code: string; details?: any } }; cookies: string; ms: number }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function pedir(ruta: string, init: RequestInit & { cookie?: string; clave?: string } = {}): Promise<R> {
  const a = app();
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  headers.set('cf-connecting-ip', '198.51.100.93');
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
  const t0 = performance.now();
  const r = await a.fetch(new Request(`http://localhost/api/v1${ruta}`, { ...init, headers }));
  const ms = Math.round(performance.now() - t0);
  return { estado: r.status, cuerpo: (await r.json()) as R['cuerpo'], cookies: r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '), ms };
}

async function cuenta(): Promise<{ cookie: string; correo: string }> {
  const correo = `culqi-${crypto.randomUUID().slice(0, 8)}@ejemplo.test`;
  const r = await pedir('/auth/registro', { method: 'POST', body: JSON.stringify({ nombre: 'Estudiante Ficticia', correo, contrasena: 'Mi cuaderno tiene hojas azules', nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' }) });
  expect(r.estado).toBe(201);
  return { cookie: r.cookies, correo };
}

/** Tokeniza una tarjeta de prueba con la llave pública (lo que hace Culqi Checkout en el navegador). */
async function tokenizar(tarjeta: (typeof TARJETAS)[keyof typeof TARJETAS], correo: string): Promise<string> {
  const r = await fetch('https://secure.culqi.com/v2/tokens', {
    method: 'POST',
    headers: { Authorization: `Bearer ${PUBLICA}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...tarjeta, email: correo }),
  });
  const j = (await r.json()) as { object?: string; id?: string; type?: string; merchant_message?: string };
  if (!j.id?.startsWith('tkn_test_')) throw new Error(`Tokenización fallida (${r.status}): ${j.type ?? ''} ${j.merchant_message ?? ''}`);
  return j.id;
}
const derechos = async (cookie: string) => (await pedir('/suscripciones/me/derechos', { cookie })).cuerpo.data as { producto: string };
const comprar = (cookie: string, producto: string, token: string, clave = `real-${crypto.randomUUID()}`) =>
  pedir('/pagos/compras', { method: 'POST', cookie, clave, body: JSON.stringify({ producto, token }) });

beforeAll(async () => {
  if (!HAY_LLAVES) return;
  conexion = crearConexionBd({ DATABASE_URL: base.DATABASE_URL, NEON_WS_PROXY: base.NEON_WS_PROXY });
  mongo = new MongoClient(base.MONGODB_URL);
  await mongo.connect();
  db = mongo.db(base.MONGODB_DB);
});
afterAll(async () => {
  if (!HAY_LLAVES) return;
  const ruta = join(dirname(fileURLToPath(import.meta.url)), '../../../../../docs/05-evaluacion-arquitectonica/evidencias/pagos');
  mkdirSync(ruta, { recursive: true });
  writeFileSync(join(ruta, `culqi-test-${new Date().toISOString().slice(0, 10)}.json`), JSON.stringify({ fecha: new Date().toISOString(), entorno: 'Culqi TEST + PostgreSQL local (Docker)', casos: evidencia }, null, 2) + '\n');
  await mongo.close();
  await conexion.cerrar();
});

describe.skipIf(!HAY_LLAVES)('M5 · Culqi TEST real', () => {
  it('pago exitoso: el cargo se verifica con Culqi y activa el plan; el reintento con la misma clave no cobra de nuevo', async () => {
    const { cookie, correo } = await cuenta();
    const token = await tokenizar(TARJETAS.exitosa, correo);
    const clave = `real-${crypto.randomUUID()}`;
    const r = await comprar(cookie, 'EST_ESTANDAR', token, clave);
    evidencia.push({ caso: 'exitoso', http: r.estado, estado: r.cuerpo.data?.estado, montoCentimos: r.cuerpo.data?.montoCentimos, periodo: r.cuerpo.data?.periodo, ms: r.ms });
    expect(r.cuerpo.data.estado).toBe('PAGADA');
    expect((await derechos(cookie)).producto).toBe('EST_ESTANDAR');
    const repetida = await comprar(cookie, 'EST_ESTANDAR', token, clave);
    evidencia.push({ caso: 'duplicado_misma_clave', http: repetida.estado, mismaCompra: repetida.cuerpo.data?.id === r.cuerpo.data.id, estado: repetida.cuerpo.data?.estado, ms: repetida.ms });
    expect(repetida.cuerpo.data.id).toBe(r.cuerpo.data.id);
    const otra = await comprar(cookie, 'EST_PLUS', await tokenizar(TARJETAS.exitosa, correo));
    evidencia.push({ caso: 'duplicado_otra_clave_mismo_periodo', http: otra.estado, codigo: otra.cuerpo.error?.code, motivo: otra.cuerpo.error?.details?.motivo });
    expect(otra.cuerpo.error?.details?.motivo).toBe('PLAN_DE_PAGO_VIGENTE');
  });

  it('pago rechazado (fondos insuficientes): no activa nada', async () => {
    const { cookie, correo } = await cuenta();
    const r = await comprar(cookie, 'EST_PLUS', await tokenizar(TARJETAS.fondosInsuficientes, correo));
    evidencia.push({ caso: 'rechazado', http: r.estado, estado: r.cuerpo.data?.estado, mensaje: r.cuerpo.data?.mensaje, ms: r.ms });
    expect(r.cuerpo.data.estado).toBe('RECHAZADA');
    expect((await derechos(cookie)).producto).toBe('EST_GRATUITO');
  });

  // Tokens emitidos por Culqi Checkout Custom en Chrome (arnés con la CSP de /configuracion/plan). Opcionales: se
  // generan justo antes porque son de un solo uso y caducan.
  const TOKEN_NAVEGADOR_EXITOSA = process.env.CULQI_TOKEN_NAVEGADOR_EXITOSA ?? '';
  const TOKEN_NAVEGADOR_RECHAZO = process.env.CULQI_TOKEN_NAVEGADOR_RECHAZO ?? '';
  it.skipIf(!TOKEN_NAVEGADOR_EXITOSA || !TOKEN_NAVEGADOR_RECHAZO)('tokens de Checkout Custom (navegador): uno paga y activa Plus; el otro se rechaza', async () => {
    const a = await cuenta();
    const ok = await comprar(a.cookie, 'EST_PLUS', TOKEN_NAVEGADOR_EXITOSA);
    evidencia.push({ caso: 'checkout_navegador_exitoso', http: ok.estado, estado: ok.cuerpo.data?.estado, montoCentimos: ok.cuerpo.data?.montoCentimos, ms: ok.ms });
    expect(ok.cuerpo.data.estado).toBe('PAGADA');
    expect((await derechos(a.cookie)).producto).toBe('EST_PLUS');
    const b = await cuenta();
    const no = await comprar(b.cookie, 'EST_PREMIUM', TOKEN_NAVEGADOR_RECHAZO);
    evidencia.push({ caso: 'checkout_navegador_rechazado', http: no.estado, estado: no.cuerpo.data?.estado, ms: no.ms });
    expect(no.cuerpo.data.estado).toBe('RECHAZADA');
    expect((await derechos(b.cookie)).producto).toBe('EST_GRATUITO');
  });

  it('webhook: un cargo real que Culqi confirmó activa la compra PENDIENTE (evento con la forma documentada)', async () => {
    // Simula la respuesta incierta del POST: la compra queda PENDIENTE y el cargo existe en Culqi con su referencia.
    const { cookie, correo } = await cuenta();
    const sesion = await pedir('/auth/sesion', { cookie });
    const usuarioId = sesion.cuerpo.data.usuarioId as string;
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
    const { compra } = await new PostgresComprasPlan(conexion.db).registrar({
      usuarioId, producto: 'EST_PREMIUM', policyVersion: 'piloto-2026-11-20', montoCentimos: 8990, moneda: 'PEN', huella: 'webhook-real', claveIdempotencia: `webhook-${crypto.randomUUID()}`, hoy,
    });
    const token = await tokenizar(TARJETAS.exitosa, correo);
    const cargo = (await (
      await fetch('https://api.culqi.com/v2/charges', {
        method: 'POST',
        headers: { Authorization: `Bearer ${SECRETA}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: 8990, currency_code: 'PEN', email: correo, source_id: token, capture: true, description: 'Mentelyx Premium mensual', metadata: { compra_id: compra.id } }),
      })
    ).json()) as { id: string };
    expect(cargo.id).toMatch(/^chr_test_/);
    // Forma documentada en la especificación OpenAPI de Culqi (NotifyEvent): `data` es el JSON del recurso, como texto.
    const evento = { object: 'event', id: `evt_test_${crypto.randomUUID().slice(0, 16)}`, type: 'charge.creation.succeeded', creation_date: Date.now(), data: JSON.stringify({ object: 'charge', id: cargo.id }) };
    const t0 = performance.now();
    const w = await app().fetch(new Request('http://localhost/api/v1/webhooks/culqi', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(evento) }));
    const ms = Math.round(performance.now() - t0);
    const final = await pedir(`/pagos/compras/${compra.id}`, { cookie });
    evidencia.push({ caso: 'webhook_cargo_real', http: w.status, estadoCompra: final.cuerpo.data?.estado, ms });
    expect(w.status).toBe(200);
    expect(final.cuerpo.data.estado).toBe('PAGADA');
    expect((await derechos(cookie)).producto).toBe('EST_PREMIUM');
    // Evento repetido: no cambia nada.
    const otra = await app().fetch(new Request('http://localhost/api/v1/webhooks/culqi', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(evento) }));
    evidencia.push({ caso: 'webhook_repetido', http: otra.status });
    expect(otra.status).toBe(200);
  });

  it('token ya usado (segundo cargo con el mismo token): Culqi lo rechaza y no se activa nada', async () => {
    const a = await cuenta();
    const token = await tokenizar(TARJETAS.exitosa, a.correo);
    expect((await comprar(a.cookie, 'EST_ESTANDAR', token)).cuerpo.data.estado).toBe('PAGADA');
    const b = await cuenta();
    const r = await comprar(b.cookie, 'EST_ESTANDAR', token);
    evidencia.push({ caso: 'token_reutilizado', http: r.estado, estado: r.cuerpo.data?.estado, mensaje: r.cuerpo.data?.mensaje });
    expect(r.cuerpo.data.estado).not.toBe('PAGADA');
    expect((await derechos(b.cookie)).producto).toBe('EST_GRATUITO');
  });
});
