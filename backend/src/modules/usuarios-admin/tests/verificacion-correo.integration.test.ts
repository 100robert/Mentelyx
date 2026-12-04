import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { crearApp, EntornoApp } from '../../../app';
import { MemoriaAlmacenObjetos } from '../../cursos-contenidos';
import { crearConexionBd, type ConexionBd } from '../../../shared/bd/conexion';
import { EnvioRechazado, type CorreoPort, type MensajeCorreo } from '../dominio/correo.port';
import { ErrorAplicacion } from '../../../shared/errores';

/**
 * Verificación del correo de punta a punta (RF-02; seguridad, sección 3.3; ADR-096) sobre la aplicación completa y el
 * PostgreSQL de Docker: aviso + outbox, relay, consumidor idempotente (inbox de M1), token de un solo uso con vencimiento
 * de 24 h, invalidación al pedir otro, control de reenvíos y fallos transitorios o definitivos del proveedor.
 */
const base = {
  ENTORNO: 'ci',
  DATABASE_URL: process.env.DATABASE_URL!,
  NEON_WS_PROXY: process.env.NEON_WS_PROXY,
  AUTH_SECRET: 'secreto-solo-para-pruebas-de-verificacion-0123456789',
  AUTH_URL: 'https://mentelyx.ejemplo.test/cualquier/ruta',
  MONGODB_URL: process.env.MONGODB_URL!,
};
let conexion: ConexionBd;
const correos: MensajeCorreo[] = [];
/** Proveedor de prueba: por defecto entrega; `fallo` simula un error transitorio o un rechazo definitivo. */
let fallo: 'transitorio' | 'definitivo' | null = null;
const correo: CorreoPort = {
  enviar: async (m) => {
    if (fallo === 'transitorio') throw new ErrorAplicacion('SERVICIO_NO_DISPONIBLE', 'sin red');
    if (fallo === 'definitivo') throw new EnvioRechazado('RESEND_422');
    correos.push(m);
  },
};
let reloj = new Date('2026-12-04T15:00:00.000Z');
/** Tareas en segundo plano (en producción, `waitUntil`): la solicitud dispara el relay sin esperarlo. */
const enCurso: Promise<unknown>[] = [];
const app = () =>
  crearApp(EntornoApp.parse(base), conexion, { almacen: new MemoriaAlmacenObjetos(), mongo: async () => { throw new Error('sin mongo'); }, segundoPlano: (t) => void enCurso.push(t), correo, ahora: () => reloj });
/** Espera el relay disparado por la solicitud y pasa una vez más (como el cron): devuelve el total entregado y fallido. */
async function entregar() {
  const previos = (await Promise.all(enCurso.splice(0))) as ({ publicados: number; fallidos: number } | undefined)[];
  const r = await app().m1.publicarEventos();
  return [...previos, r].reduce<{ publicados: number; fallidos: number }>((a, x) => ({ publicados: a.publicados + (x?.publicados ?? 0), fallidos: a.fallidos + (x?.fallidos ?? 0) }), { publicados: 0, fallidos: 0 });
}

type R = { estado: number; cuerpo: { ok: boolean; data: any; error?: { code: string; details?: any } }; cookies: string; cabeceras: Headers }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function pedir(ruta: string, init: { method?: string; json?: unknown; cookie?: string; ip?: string } = {}): Promise<R> {
  const { app: a } = app();
  const metodo = init.method ?? (init.json !== undefined ? 'POST' : 'GET');
  const headers = new Headers({ origin: 'https://mentelyx.ejemplo.test', 'cf-connecting-ip': init.ip ?? `198.51.100.${Math.floor(Math.random() * 200) + 1}` });
  if (init.cookie) headers.set('cookie', init.cookie);
  if (metodo !== 'GET') {
    const csrf = await a.request('http://localhost/api/v1/auth/csrf', { headers });
    const previa = csrf.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    if (previa) headers.set('cookie', [headers.get('cookie'), previa].filter(Boolean).join('; '));
    headers.set('x-csrf-token', ((await csrf.json()) as { data: { token: string } }).data.token);
  }
  if (init.json !== undefined) headers.set('content-type', 'application/json');
  const r = await a.fetch(new Request(`http://localhost/api/v1${ruta}`, { method: metodo, headers, ...(init.json !== undefined ? { body: JSON.stringify(init.json) } : {}), redirect: 'manual' }));
  const texto = await r.text();
  return { estado: r.status, cuerpo: texto.startsWith('{') ? JSON.parse(texto) : { ok: false, data: null }, cookies: r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '), cabeceras: r.headers };
}

async function cuenta() {
  const correoCuenta = `verif-${crypto.randomUUID().slice(0, 8)}@ejemplo.test`;
  const r = await pedir('/auth/registro', { json: { nombre: 'Lucía Ramos', correo: correoCuenta, contrasena: 'Mi cuaderno tiene hojas azules', nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' } });
  expect(r.estado).toBe(201);
  return { cookie: r.cookies, correo: correoCuenta, id: r.cuerpo.data.usuarioId as string };
}
const solicitar = (cookie: string) => pedir('/auth/correo/verificacion', { method: 'POST', cookie });
const enlaceDe = (m: MensajeCorreo) => new URL(/https?:\/\/\S+/.exec(m.texto)![0]);
const abrir = (enlace: URL) => pedir(`${enlace.pathname.replace('/api/v1', '')}${enlace.search}`);
const ultimoPara = (c: string) => correos.findLast((m) => m.para === c);
const avisos = async (id: string) =>
  (await conexion.db.execute<{ status: string; token_hash: string | null }>(sql`select status, token_hash from m1_users.email_verification_requests where user_id = ${id}::uuid order by created_at`)).rows;
const avanzar = (ms: number) => (reloj = new Date(reloj.getTime() + ms));

beforeAll(() => {
  conexion = crearConexionBd({ DATABASE_URL: base.DATABASE_URL, NEON_WS_PROXY: base.NEON_WS_PROXY });
});
afterAll(async () => {
  await Promise.allSettled(enCurso);
  await conexion.cerrar();
});

describe('M1 · verificación del correo (ADR-096)', () => {
  it('solicitud → outbox → cola → correo; el enlace verifica una sola vez y no se guarda el token', async () => {
    const c = await cuenta();
    const r = await solicitar(c.cookie);
    expect(r.estado).toBe(202);
    expect(r.cuerpo.data).toEqual({ estado: 'SOLICITADO' });
    // La petición no envía: deja el aviso y su evento en el outbox (misma transacción); lo entrega el consumidor.
    const [registrado] = (await conexion.db.execute<{ event_type: string; payload: { avisoId: string } }>(sql`select event_type, payload from m1_users.outbox_events order by created_at desc limit 1`)).rows;
    expect(registrado).toMatchObject({ event_type: 'CorreoVerificacionSolicitado' });
    expect(Object.keys(registrado!.payload)).toEqual(['avisoId']); // ni correo ni token en el evento
    const estadoInicial = await pedir('/auth/correo/verificacion', { cookie: c.cookie });
    expect(['PENDIENTE', 'ENVIADO']).toContain(estadoInicial.cuerpo.data.ultimoAviso.estado);

    await entregar();
    const m = ultimoPara(c.correo)!;
    expect(m.asunto).toBe('Verifica tu correo en Mentelyx');
    expect(m.claveIdempotencia).toMatch(/^verificacion-correo\/[0-9a-f-]{36}\/[0-9a-f]{16}$/);
    const enlace = enlaceDe(m);
    expect(enlace.origin).toBe('https://mentelyx.ejemplo.test');
    expect(enlace.pathname).toBe('/api/v1/auth/correo/verificar');
    const token = enlace.searchParams.get('token')!;
    // En la base solo queda el SHA-256 del token.
    const [fila] = await avisos(c.id);
    expect(fila).toMatchObject({ status: 'ENVIADO' });
    expect(fila!.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(fila!.token_hash).not.toContain(token);

    const ok = await abrir(enlace);
    expect(ok.estado).toBe(302);
    expect(ok.cabeceras.get('location')).toBe('/configuracion?correo=verificado');
    expect(ok.cabeceras.get('referrer-policy')).toBe('no-referrer');
    expect((await pedir('/auth/sesion', { cookie: c.cookie })).cuerpo.data.correoVerificado).toBe(true);
    // Reutilizar el mismo enlace: inválido.
    expect((await abrir(enlace)).cabeceras.get('location')).toBe('/configuracion?correo=enlace-invalido');
    expect((await avisos(c.id))[0]!.status).toBe('USADO');
    // Ya verificado: pedir otro no crea avisos.
    expect((await solicitar(c.cookie)).cuerpo.data).toEqual({ estado: 'YA_VERIFICADO' });
    expect(await avisos(c.id)).toHaveLength(1);
  });

  it('el evento repetido no envía dos correos (inbox) y un token inventado no verifica', async () => {
    const c = await cuenta();
    await solicitar(c.cookie);
    // El relay que dispara la solicitud entrega el evento; la cola puede repetirlo («al menos una vez»).
    expect((await entregar()).publicados).toBeGreaterThanOrEqual(1);
    const [evento] = (await conexion.db.execute<{ id: string; payload: unknown }>(sql`select id, payload from m1_users.outbox_events order by created_at desc limit 1`)).rows;
    const m1 = app().m1;
    expect(await m1.consumirEvento({ id: evento!.id, tipo: 'CorreoVerificacionSolicitado', payload: evento!.payload })).toBe('DUPLICADO');
    expect(await m1.consumirEvento({ id: evento!.id, tipo: 'CorreoVerificacionSolicitado', payload: evento!.payload })).toBe('DUPLICADO');
    // Un evento nuevo (otro id) del mismo aviso ya entregado no reenvía: el aviso dejó de estar PENDIENTE.
    expect(await m1.consumirEvento({ id: crypto.randomUUID(), tipo: 'CorreoVerificacionSolicitado', payload: evento!.payload })).toBe('PROCESADO');
    expect(correos.filter((m) => m.para === c.correo)).toHaveLength(1);
    expect(await m1.consumirEvento({ id: crypto.randomUUID(), tipo: 'FuenteRegistrada', payload: {} })).toBe('IGNORADO');
    for (const t of ['x'.repeat(43), 'corto', 'A'.repeat(200)]) {
      expect((await pedir(`/auth/correo/verificar?token=${t}`)).cabeceras.get('location')).toBe('/configuracion?correo=enlace-invalido');
    }
    expect((await pedir('/auth/sesion', { cookie: c.cookie })).cuerpo.data.correoVerificado).toBe(false);
  });

  it('vence a las 24 h; pedir otro invalida el anterior; un minuto entre envíos y cinco al día', async () => {
    const c = await cuenta();
    await solicitar(c.cookie);
    await entregar();
    const primero = enlaceDe(ultimoPara(c.correo)!);
    // Antes de un minuto: 429 con Retry-After.
    avanzar(30_000);
    const pronto = await solicitar(c.cookie);
    expect(pronto.estado).toBe(429);
    expect(pronto.cuerpo.error?.code).toBe('LIMITE_TASA');
    expect(Number(pronto.cabeceras.get('retry-after'))).toBeGreaterThanOrEqual(29);
    // Pasado el minuto se puede pedir otro, y el primero deja de servir.
    avanzar(31_000);
    expect((await solicitar(c.cookie)).estado).toBe(202);
    await entregar();
    const segundo = enlaceDe(ultimoPara(c.correo)!);
    expect(segundo.searchParams.get('token')).not.toBe(primero.searchParams.get('token'));
    expect((await abrir(primero)).cabeceras.get('location')).toBe('/configuracion?correo=enlace-invalido');
    // El segundo vence a las 24 h.
    avanzar(24 * 60 * 60 * 1000 + 1000);
    expect((await abrir(segundo)).cabeceras.get('location')).toBe('/configuracion?correo=enlace-vencido');
    // Cinco solicitudes en 24 h como máximo.
    for (let i = 0; i < 5; i++) {
      avanzar(61_000);
      expect((await solicitar(c.cookie)).estado).toBe(202);
    }
    avanzar(61_000);
    const tope = await solicitar(c.cookie);
    expect(tope.estado).toBe(429);
    const estado = await pedir('/auth/correo/verificacion', { cookie: c.cookie });
    expect(estado.cuerpo.data.reenvio.permitido).toBe(false);
    expect(estado.cuerpo.data.verificado).toBe(false);
    await entregar();
  });

  it('fallo transitorio de Resend: no confirma nada y el reintento entrega; rechazo definitivo: aviso FALLIDO', async () => {
    const c = await cuenta();
    await solicitar(c.cookie);
    fallo = 'transitorio';
    const r1 = await entregar();
    expect(r1.fallidos).toBeGreaterThanOrEqual(1);
    expect((await avisos(c.id))[0]).toMatchObject({ status: 'PENDIENTE', token_hash: null });
    fallo = null;
    // El relay espera antes de reintentar: se adelanta la fila para la prueba.
    await conexion.db.execute(sql`update m1_users.outbox_events set next_retry_at = now() where status = 'PENDING'`);
    await entregar();
    expect((await avisos(c.id))[0]!.status).toBe('ENVIADO');
    expect(ultimoPara(c.correo)).toBeDefined();

    const otra = await cuenta();
    await solicitar(otra.cookie);
    fallo = 'definitivo';
    await entregar();
    fallo = null;
    expect((await avisos(otra.id))[0]).toMatchObject({ status: 'FALLIDO', token_hash: null });
    const estado = await pedir('/auth/correo/verificacion', { cookie: otra.cookie });
    expect(estado.cuerpo.data.ultimoAviso.estado).toBe('FALLIDO');
    expect(ultimoPara(otra.correo)).toBeUndefined();
  });
});
