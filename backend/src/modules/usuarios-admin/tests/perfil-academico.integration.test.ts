import { MongoClient, type Db } from 'mongodb';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearApp, EntornoApp, type InfraestructuraApp } from '../../../app';
import { MemoriaAlmacenObjetos } from '../../cursos-contenidos';
import { asegurarIndicesConversaciones } from '../../tutor-ia-rag';
import { crearConexionBd, type ConexionBd } from '../../../shared/bd/conexion';

// Tipos del puerto del proveedor a través de la composición (la API pública de M6 no expone su dominio, ARQ-01).
type ProveedorIaPort = NonNullable<InfraestructuraApp['proveedorIa']>;
type RutaIa = ReturnType<ProveedorIaPort['rutaPara']>['ruta'];
type SolicitudIa = Parameters<ProveedorIaPort['responder']>[0];

// Perfil académico (RF-100, ADR-095, 02/12/2026): el registro exige nivel y condición de edad; se consultan y cambian
// en /usuarios/me/perfil-academico; el Tutor adapta el prompt al nivel y un menor no usa rutas sin ZDR (R-PRIV-3).
// PostgreSQL y MongoDB locales de Docker Compose; proveedor de IA de prueba; cuentas ficticias (@ejemplo.test).
const base = {
  ENTORNO: 'ci',
  DATABASE_URL: process.env.DATABASE_URL!,
  NEON_WS_PROXY: process.env.NEON_WS_PROXY,
  AUTH_SECRET: 'secreto-solo-para-pruebas-de-integracion-0123456789',
  AUTH_URL: 'http://localhost',
  MONGODB_URL: process.env.MONGODB_URL!,
  MONGODB_DB: 'mentelyx_pruebas',
};
let conexion: ConexionBd;
let mongo: MongoClient;
let db: Db;
const almacen = new MemoriaAlmacenObjetos();

/** Proveedor de prueba que se identifica como `nvidia` (sin ZDR) y guarda la última solicitud recibida. */
const solicitudes: SolicitudIa[] = [];
const ruta: RutaIa = { id: 'explicacion.general', version: 'prueba', proveedor: 'nvidia', modelo: 'prueba-v1', etiqueta: 'Prueba', maxTokensSalida: 500, precio: { entradaUsdPorM: 0, salidaUsdPorM: 0, verificado: 'prueba' } };
const proveedorSinZdr: ProveedorIaPort = {
  proveedor: 'nvidia',
  rutaPara: () => ({ ruta, estandar: ruta }),
  estimarEntrada: () => 200,
  responder: async (s) => {
    solicitudes.push(s);
    return { markdown: 'La fotosíntesis transforma la luz en energía química.', tokensEntrada: 200, tokensSalida: 20, costoUsd: 0, latenciaMs: 1, finalizacion: 'stop' };
  },
};

type R = { estado: number; cuerpo: { ok: boolean; data: any; error?: { code: string; details?: any } }; cookies: string }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function pedir(rutaApi: string, init: RequestInit & { cookie?: string; clave?: string } = {}): Promise<R> {
  const { app } = crearApp(EntornoApp.parse(base), conexion, {
    almacen,
    mongo: async () => db,
    segundoPlano: () => undefined,
    limiteTasa: { consumir: async () => ({ permitido: true as const }) },
    proveedorIa: proveedorSinZdr,
    embeddings: null,
  });
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  headers.set('cf-connecting-ip', '198.51.100.91');
  headers.set('origin', 'http://localhost');
  if (init.cookie) headers.set('cookie', init.cookie);
  if (init.clave) headers.set('idempotency-key', init.clave);
  if (!['GET', 'HEAD'].includes(init.method ?? 'GET')) {
    const csrf = await app.request('http://localhost/api/v1/auth/csrf', { headers });
    const token = (await csrf.json()) as { data: { token: string } };
    const previa = csrf.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    if (previa) headers.set('cookie', [headers.get('cookie'), previa].filter(Boolean).join('; '));
    headers.set('x-csrf-token', token.data.token);
  }
  const r = await app.fetch(new Request(`http://localhost/api/v1${rutaApi}`, { ...init, headers }));
  return { estado: r.status, cuerpo: (await r.json()) as R['cuerpo'], cookies: r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') };
}
const correo = () => `perfil-${crypto.randomUUID().slice(0, 8)}@ejemplo.test`;
const CONTRASENA = 'Mi cuaderno tiene hojas azules';
const registrar = (extra: Record<string, unknown>, nombre = 'Estudiante Ficticia') =>
  pedir('/auth/registro', { method: 'POST', body: JSON.stringify({ nombre, correo: correo(), contrasena: CONTRASENA, ...extra }) });
const put = (cuerpo: unknown, cookie: string) => pedir('/usuarios/me/perfil-academico', { method: 'PUT', body: JSON.stringify(cuerpo), cookie });
const derechoGeneral = async (cookie: string) =>
  (await pedir('/suscripciones/me/derechos', { cookie })).cuerpo.data.recursos.find((x: { recurso: string }) => x.recurso === 'CONSULTA_GENERAL') as { consumido: number; reservado: number };
async function consultar(cookie: string, clave: string) {
  const c = await pedir('/tutor-ia/conversaciones', { method: 'POST', cookie, body: JSON.stringify({ contexto: { superficie: 'TUTOR' } }) });
  expect(c.estado).toBe(201);
  return pedir('/tutor-ia/consultas', { method: 'POST', cookie, clave, body: JSON.stringify({ conversacionId: c.cuerpo.data.id, pregunta: '¿Qué es la fotosíntesis?' }) });
}

beforeAll(async () => {
  conexion = crearConexionBd({ DATABASE_URL: base.DATABASE_URL, NEON_WS_PROXY: base.NEON_WS_PROXY });
  mongo = new MongoClient(base.MONGODB_URL);
  await mongo.connect();
  db = mongo.db(base.MONGODB_DB);
  await asegurarIndicesConversaciones(db);
});
afterAll(async () => {
  await mongo.close();
  await conexion.cerrar();
});

describe('M1 · perfil académico en el registro', () => {
  it('exige nivel educativo y condición de edad válidos', async () => {
    expect((await registrar({})).estado).toBe(400);
    expect((await registrar({ nivelEducativo: 'SECUNDARIA' })).estado).toBe(400);
    expect((await registrar({ nivelEducativo: 'POSGRADO', condicionEdad: 'ADULTO' })).estado).toBe(400);
    expect((await registrar({ nivelEducativo: 'SECUNDARIA', condicionEdad: 'ADOLESCENTE' })).estado).toBe(400);
    // Nunca se acepta una fecha de nacimiento ni otro dato extra (minimización, ADR-095).
    expect((await registrar({ nivelEducativo: 'SECUNDARIA', condicionEdad: 'MENOR', fechaNacimiento: '2012-05-01' })).estado).toBe(400);
  });

  it('guarda el perfil al crear la cuenta y lo devuelve sin la edad exacta', async () => {
    const r = await registrar({ nivelEducativo: 'SECUNDARIA', condicionEdad: 'MENOR' });
    expect(r.estado).toBe(201);
    const p = await pedir('/usuarios/me/perfil-academico', { cookie: r.cookies });
    expect(p.estado).toBe(200);
    expect(p.cuerpo.data).toEqual({ nivelEducativo: 'SECUNDARIA', condicionEdad: 'MENOR', verificada: false, fuente: 'DECLARACION', actualizadoEn: expect.any(String) });
  });
});

describe('M1 · GET y PUT /usuarios/me/perfil-academico', () => {
  it('exige sesión y CSRF', async () => {
    expect((await pedir('/usuarios/me/perfil-academico')).estado).toBe(401);
    expect((await put({ nivelEducativo: 'PRIMARIA', condicionEdad: 'MENOR' }, '')).estado).toBe(401);
  });

  it('cambia el nivel; un cambio de condición sube authz_version y un cambio solo de nivel no', async () => {
    const r = await registrar({ nivelEducativo: 'PREUNIVERSITARIO', condicionEdad: 'MENOR' });
    const usuarioId = r.cuerpo.data.usuarioId as string;
    const version = async () => Number((await conexion.db.execute(sql`select authz_version from m1_users.users where id = ${usuarioId}`)).rows[0]!.authz_version);
    const v0 = await version();

    const nivel = await put({ nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'MENOR' }, r.cookies);
    expect(nivel.estado).toBe(200);
    expect(nivel.cuerpo.data).toMatchObject({ nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'MENOR' });
    expect(await version()).toBe(v0);

    const edad = await put({ nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' }, r.cookies);
    expect(edad.cuerpo.data).toMatchObject({ condicionEdad: 'ADULTO', verificada: false, fuente: 'DECLARACION' });
    expect(await version()).toBe(v0 + 1);

    expect((await put({ nivelEducativo: 'POSGRADO', condicionEdad: 'ADULTO' }, r.cookies)).estado).toBe(400);
    expect((await put({ nivelEducativo: 'PRIMARIA' }, r.cookies)).estado).toBe(400);
  });

  it('devuelve null a una cuenta creada antes del perfil y permite completarlo', async () => {
    const r = await registrar({ nivelEducativo: 'SECUNDARIA', condicionEdad: 'ADULTO' });
    await conexion.db.execute(sql`delete from m1_users.user_academic_profiles where user_id = ${r.cuerpo.data.usuarioId}`);
    expect((await pedir('/usuarios/me/perfil-academico', { cookie: r.cookies })).cuerpo.data).toBeNull();
    expect((await put({ nivelEducativo: 'SECUNDARIA', condicionEdad: 'ADULTO' }, r.cookies)).estado).toBe(200);
  });
});

describe('M6 · el Tutor según el perfil académico', () => {
  it('un adulto usa la ruta sin ZDR y el prompt lleva la guía de su nivel', async () => {
    const r = await registrar({ nivelEducativo: 'PRIMARIA', condicionEdad: 'ADULTO' });
    const consulta = await consultar(r.cookies, 'perfil-adulto-0001');
    expect(consulta.estado).toBe(200);
    expect(solicitudes.at(-1)?.nivel).toBe('PRIMARIA');
  });

  it('un menor recibe 403 FUNCION_NO_DISPONIBLE_PARA_CUENTA sin invocar al proveedor ni reservar recursos', async () => {
    const r = await registrar({ nivelEducativo: 'SECUNDARIA', condicionEdad: 'MENOR' });
    const antes = solicitudes.length;
    const consulta = await consultar(r.cookies, 'perfil-menor-0001');
    expect(consulta.estado).toBe(403);
    expect(consulta.cuerpo.error).toMatchObject({ code: 'FUNCION_NO_DISPONIBLE_PARA_CUENTA', details: { motivo: 'MENOR_SIN_RUTA_ZDR' } });
    expect(solicitudes.length).toBe(antes);
    expect(await derechoGeneral(r.cookies)).toMatchObject({ consumido: 0, reservado: 0 });
  });

  it('una cuenta sin perfil se trata como la condición más protegida y se le pide completarlo', async () => {
    const r = await registrar({ nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' });
    await conexion.db.execute(sql`delete from m1_users.user_academic_profiles where user_id = ${r.cuerpo.data.usuarioId}`);
    const consulta = await consultar(r.cookies, 'perfil-vacio-0001');
    expect(consulta.estado).toBe(403);
    expect(consulta.cuerpo.error?.details).toEqual({ motivo: 'PERFIL_INCOMPLETO' });
  });
});
