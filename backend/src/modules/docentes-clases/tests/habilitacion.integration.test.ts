import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { CONDICIONES_TUTORIA_VERSION } from '@mentelyx/contratos';
import { crearApp, EntornoApp } from '../../../app';
import { MemoriaAlmacenObjetos } from '../../cursos-contenidos';
import type { CorreoPort, MensajeCorreo } from '../../usuarios-admin';
import { MemoriaDocumentos } from '..';
import { crearConexionBd, type ConexionBd } from '../../../shared/bd/conexion';

/**
 * Cuenta docente y habilitación de punta a punta (ADR-099) sobre la aplicación completa: Better Auth real (correo,
 * segundo factor), PostgreSQL de Docker Compose y R2 en memoria. Cuentas sintéticas @ejemplo.test.
 */
const base = {
  ENTORNO: 'ci',
  DATABASE_URL: process.env.DATABASE_URL!,
  NEON_WS_PROXY: process.env.NEON_WS_PROXY,
  AUTH_SECRET: 'secreto-solo-para-pruebas-de-habilitacion-0123456789',
  AUTH_URL: 'http://localhost',
  MONGODB_URL: process.env.MONGODB_URL!,
};
let conexion: ConexionBd;
const documentos = new MemoriaDocumentos();
const correos: MensajeCorreo[] = [];
const correo: CorreoPort = { enviar: async (m) => void correos.push(m) };
let reloj = new Date('2026-12-04T15:00:00.000Z');
/** Tareas en segundo plano (en producción, `waitUntil`). */
const enCurso: Promise<unknown>[] = [];

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 9, 9]);
const CONTRASENA = 'clave-de-prueba-123';

const app = () =>
  crearApp(EntornoApp.parse(base), conexion, { almacen: new MemoriaAlmacenObjetos(), mongo: async () => { throw new Error('sin mongo'); }, segundoPlano: (t) => void enCurso.push(t), documentosHabilitacion: documentos, correo, ahora: () => reloj });

type R = { estado: number; cuerpo: { ok: boolean; data: any; error?: { code: string } }; cookies: string; cabeceras: Headers; bytes: Uint8Array }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function pedir(ruta: string, init: { method?: string; json?: unknown; form?: FormData; cookie?: string } = {}): Promise<R> {
  const { app: a } = app();
  const metodo = init.method ?? (init.json !== undefined || init.form ? 'POST' : 'GET');
  const headers = new Headers({ origin: 'http://localhost', 'cf-connecting-ip': '198.51.100.90' });
  if (init.cookie) headers.set('cookie', init.cookie);
  if (metodo !== 'GET') {
    const csrf = await a.request('http://localhost/api/v1/auth/csrf', { headers });
    const previa = csrf.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    if (previa) headers.set('cookie', [headers.get('cookie'), previa].filter(Boolean).join('; '));
    headers.set('x-csrf-token', ((await csrf.json()) as { data: { token: string } }).data.token);
  }
  if (init.json !== undefined) headers.set('content-type', 'application/json');
  const body = init.form ?? (init.json !== undefined ? JSON.stringify(init.json) : undefined);
  const r = await a.fetch(new Request(`http://localhost/api/v1${ruta}`, { method: metodo, headers, ...(body !== undefined ? { body } : {}), redirect: 'manual' }));
  const bytes = new Uint8Array(await r.arrayBuffer());
  const tipo = r.headers.get('content-type') ?? '';
  return { estado: r.status, cuerpo: tipo.includes('json') ? JSON.parse(new TextDecoder().decode(bytes)) : { ok: false, data: null }, cookies: r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '), cabeceras: r.headers, bytes };
}

async function registrar(datos: Record<string, unknown>) {
  const c = `doc-${crypto.randomUUID().slice(0, 8)}@ejemplo.test`;
  const r = await pedir('/auth/registro', { json: { nombre: 'Ana Quispe Rojas', correo: c, contrasena: CONTRASENA, ...datos } });
  return { r, correo: c, cookie: r.cookies, id: r.cuerpo.data?.usuarioId as string };
}

async function verificarCorreo(cookie: string, correoCuenta: string) {
  expect((await pedir('/auth/correo/verificacion', { method: 'POST', cookie })).estado).toBe(202);
  // Entrega asíncrona (ADR-096): el relay de M1 que dispara la solicitud publica el aviso y su consumidor envía el correo.
  await Promise.all(enCurso.splice(0));
  await app().m1.publicarEventos();
  const m = correos.findLast((x) => x.para === correoCuenta)!;
  const enlace = new URL(/https?:\/\/\S+/.exec(m.texto)![0]);
  const r = await pedir(`${enlace.pathname.replace('/api/v1', '')}${enlace.search}`);
  expect(r.estado).toBe(302);
  expect(r.cabeceras.get('location')).toBe('/configuracion?correo=verificado');
}

function formIdentidad(archivos: Uint8Array[], extra: Record<string, string> = {}) {
  const f = new FormData();
  for (const [k, v] of Object.entries({ tipoDocumento: 'DNI', numeroDocumento: '12345678', nombreEnDocumento: 'ANA QUISPE ROJAS', declaracionVeracidad: 'true', ...extra })) f.append(k, v);
  for (const a of archivos) f.append('archivo', new File([a], 'documento.bin'));
  return f;
}

/** TOTP (RFC 6238; SHA-1, 6 dígitos, 30 s) a partir de la URI otpauth que devuelve la activación. */
async function totp(uri: string, desfase = 0) {
  const secreto = new URL(uri).searchParams.get('secret')!;
  const alfabeto = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of secreto.replace(/=+$/, '').toUpperCase()) bits += alfabeto.indexOf(ch).toString(2).padStart(5, '0');
  const clave = new Uint8Array(Math.floor(bits.length / 8)).map((_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2));
  const contador = new DataView(new ArrayBuffer(8));
  contador.setBigUint64(0, BigInt(Math.floor(Date.now() / 30_000) + desfase));
  const k = await crypto.subtle.importKey('raw', clave, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, contador.buffer));
  const o = h[19]! & 0xf;
  return String((((h[o]! & 0x7f) << 24) | (h[o + 1]! << 16) | (h[o + 2]! << 8) | h[o + 3]!) % 1_000_000).padStart(6, '0');
}

/** Superadministrador sintético: cuenta creada y elevada por SQL (equivale al aprovisionamiento interno) con TOTP real. */
async function superadministrador() {
  const s = await registrar({ nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' });
  await conexion.db.execute(sql`update m1_users.users set account_type = 'SUPERADMIN' where id = ${s.id}`);
  const sinMfa = await pedir('/admin/habilitacion/verificaciones-documentales', { cookie: s.cookie });
  expect(sinMfa.estado).toBe(403);
  expect(sinMfa.cuerpo.error?.code).toBe('MFA_REQUERIDA');
  expect((await pedir('/auth/segundo-factor/activacion', { json: { contrasena: 'incorrecta-123' }, cookie: s.cookie })).estado).toBe(401);
  const act = await pedir('/auth/segundo-factor/activacion', { json: { contrasena: CONTRASENA }, cookie: s.cookie });
  expect(act.estado).toBe(200);
  expect(act.cuerpo.data.codigosRespaldo.length).toBeGreaterThan(0);
  const conf = await pedir('/auth/segundo-factor/confirmacion', { json: { codigo: await totp(act.cuerpo.data.uriTotp) }, cookie: s.cookie });
  expect(conf.estado).toBe(200);
  // Confirmar cierra todas las sesiones: la anterior ya no sirve.
  expect((await pedir('/auth/sesion', { cookie: s.cookie })).estado).toBe(401);
  const login = await pedir('/auth/login', { json: { correo: s.correo, contrasena: CONTRASENA } });
  expect(login.cuerpo.data).toEqual({ segundoFactor: true });
  expect((await pedir('/auth/sesion', { cookie: login.cookies })).estado).toBe(401);
  expect((await pedir('/auth/segundo-factor', { json: { codigo: '000000' }, cookie: login.cookies })).estado).toBe(401);
  const login2 = await pedir('/auth/login', { json: { correo: s.correo, contrasena: CONTRASENA } });
  const sf = await pedir('/auth/segundo-factor', { json: { codigo: await totp(act.cuerpo.data.uriTotp, 1) }, cookie: login2.cookies });
  expect(sf.estado).toBe(200);
  // Un código de respaldo sirve una sola vez.
  const respaldo = act.cuerpo.data.codigosRespaldo[0] as string;
  const login3 = await pedir('/auth/login', { json: { correo: s.correo, contrasena: CONTRASENA } });
  expect((await pedir('/auth/segundo-factor', { json: { codigo: respaldo }, cookie: login3.cookies })).estado).toBe(200);
  const login4 = await pedir('/auth/login', { json: { correo: s.correo, contrasena: CONTRASENA } });
  expect((await pedir('/auth/segundo-factor', { json: { codigo: respaldo }, cookie: login4.cookies })).estado).toBe(401);
  const sesion = await pedir('/auth/sesion', { cookie: sf.cookies });
  expect(sesion.cuerpo.data).toMatchObject({ tipoCuenta: 'SUPERADMIN', mfa: true });
  return { ...s, cookie: sf.cookies };
}

let admin: Awaited<ReturnType<typeof superadministrador>>;

beforeAll(async () => {
  conexion = crearConexionBd({ DATABASE_URL: base.DATABASE_URL, NEON_WS_PROXY: base.NEON_WS_PROXY });
  admin = await superadministrador();
});
afterAll(async () => {
  await Promise.allSettled(enCurso);
  await conexion?.cerrar();
});

describe('M1: registro diferenciado (API 4.2, ADR-099)', () => {
  it('rechaza SUPERADMIN, docente menor de edad y datos de la otra cuenta', async () => {
    expect((await registrar({ tipoCuenta: 'SUPERADMIN', condicionEdad: 'ADULTO', nivelEducativo: 'UNIVERSITARIO' })).r.cuerpo.error?.code).toBe('TIPO_CUENTA_NO_PERMITIDO');
    const menor = await registrar({ tipoCuenta: 'DOCENTE', modalidad: 'LIBRE', condicionEdad: 'MENOR' });
    expect(menor.r.estado).toBe(422);
    expect(menor.r.cuerpo.error?.code).toBe('EDAD_INSUFICIENTE_DOCENTE');
    expect((await registrar({ tipoCuenta: 'DOCENTE', condicionEdad: 'ADULTO' })).r.estado).toBe(400);
    expect((await registrar({ tipoCuenta: 'DOCENTE', modalidad: 'LIBRE', nivelEducativo: 'SECUNDARIA', condicionEdad: 'ADULTO' })).r.estado).toBe(400);
    expect((await registrar({ condicionEdad: 'ADULTO' })).r.estado).toBe(400);
  });

  it('el estudiante sigue registrándose igual y no puede usar el perfil docente', async () => {
    const e = await registrar({ nivelEducativo: 'SECUNDARIA', condicionEdad: 'MENOR' });
    expect(e.r.estado).toBe(201);
    expect((await pedir('/auth/sesion', { cookie: e.cookie })).cuerpo.data).toMatchObject({ tipoCuenta: 'ESTUDIANTE', mfa: false, correoVerificado: false });
    expect((await pedir('/docentes/me/perfil', { cookie: e.cookie })).estado).toBe(403);
    const h = await pedir('/habilitacion/me', { cookie: e.cookie });
    expect(h.cuerpo.data).toMatchObject({ elegible: false, tipoCuenta: 'ESTUDIANTE' });
    expect((await pedir('/habilitacion/verificaciones-documentales', { form: formIdentidad([PNG]), cookie: e.cookie })).estado).toBe(403);
    // Sin superadministrador no hay panel: 404, sin revelar que existe.
    expect((await pedir('/admin/habilitacion/verificaciones-documentales', { cookie: e.cookie })).estado).toBe(404);
  });
});

describe('M4: habilitación de un docente independiente', () => {
  let d: Awaited<ReturnType<typeof registrar>>;
  let identidadId: string;

  it('se registra como docente con modalidad y perfil propio', async () => {
    d = await registrar({ tipoCuenta: 'DOCENTE', modalidad: 'LIBRE', condicionEdad: 'ADULTO' });
    expect(d.r.estado).toBe(201);
    expect((await pedir('/auth/sesion', { cookie: d.cookie })).cuerpo.data).toMatchObject({ tipoCuenta: 'DOCENTE' });
    expect((await pedir('/usuarios/me/perfil-academico', { cookie: d.cookie })).cuerpo.data).toBeNull();
    expect((await pedir('/usuarios/me/perfil-academico', { method: 'PUT', json: { nivelEducativo: 'SECUNDARIA', condicionEdad: 'ADULTO' }, cookie: d.cookie })).cuerpo.error?.code).toBe('TIPO_CUENTA_NO_PERMITIDO');
    expect((await pedir('/docentes/me/perfil', { cookie: d.cookie })).cuerpo.data).toMatchObject({ modalidad: 'LIBRE', perfil: null });
    const p = await pedir('/docentes/me/perfil', { method: 'PUT', json: { modalidad: 'LIBRE', temas: ['Álgebra', 'Geometría'], experiencia: 'Cinco años de clases particulares.' }, cookie: d.cookie });
    expect(p.estado).toBe(200);
    expect((await pedir('/docentes/me/perfil', { method: 'PUT', json: { modalidad: 'NIVEL_ACADEMICO', niveles: ['SECUNDARIA'], asignaturas: ['Física'], formacionDeclarada: '' }, cookie: d.cookie })).estado).toBe(400);
    const credencial = new FormData();
    for (const [k, v] of Object.entries({ grado: 'LICENCIATURA', denominacion: 'Educación', institucion: 'Universidad X', pais: 'Perú', anio: '2015' })) credencial.append(k, v);
    credencial.append('archivo', new File([PDF], 'd.pdf'));
    expect((await pedir('/habilitacion/credenciales-academicas', { form: credencial, cookie: d.cookie })).cuerpo.error?.code).toBe('MODALIDAD_NO_ADMITE_CREDENCIALES');
  });

  it('la autorización espera el correo y luego la identidad, sin entrar a la cola', async () => {
    const temas = [{ area: 'Matemática', tema: 'Álgebra', nivel: 'SECUNDARIA' }];
    const r = await pedir('/habilitacion/solicitudes-tutoria', { json: { temas, experienciaDeclarada: 'Cinco años enseñando álgebra a escolares.', atenderaMenores: false, aceptaCondiciones: { version: CONDICIONES_TUTORIA_VERSION } }, cookie: d.cookie });
    expect(r.cuerpo.data.estado).toBe('PENDIENTE');
    expect((await pedir('/habilitacion/me', { cookie: d.cookie })).cuerpo.data.habilitacionTutoria).toMatchObject({ estado: 'PENDIENTE', esperando: 'CORREO', temas: ['Matemática: Álgebra'] });
    await verificarCorreo(d.cookie, d.correo);
    expect((await pedir('/auth/sesion', { cookie: d.cookie })).cuerpo.data.correoVerificado).toBe(true);
    expect((await pedir('/habilitacion/me', { cookie: d.cookie })).cuerpo.data.habilitacionTutoria).toMatchObject({ estado: 'PENDIENTE', esperando: 'IDENTIDAD' });
    const cola = await pedir('/admin/habilitacion/solicitudes-tutoria', { cookie: admin.cookie });
    expect(cola.cuerpo.data.some((s: { solicitante: { id: string } }) => s.solicitante.id === d.id)).toBe(false);
  });

  it('el documento de identidad se valida por su firma y va a revisión humana', async () => {
    expect((await pedir('/habilitacion/verificaciones-documentales', { form: formIdentidad([new TextEncoder().encode('<svg/>')]), cookie: d.cookie })).cuerpo.error?.code).toBe('TIPO_ARCHIVO_NO_PERMITIDO');
    expect((await pedir('/habilitacion/verificaciones-documentales', { form: formIdentidad([PNG], { declaracionVeracidad: 'false' }), cookie: d.cookie })).estado).toBe(400);
    const r = await pedir('/habilitacion/verificaciones-documentales', { form: formIdentidad([PNG, PDF]), cookie: d.cookie });
    expect(r.estado).toBe(201);
    identidadId = r.cuerpo.data.id;
    expect((await pedir('/habilitacion/verificaciones-documentales', { form: formIdentidad([PNG]), cookie: d.cookie })).cuerpo.error?.code).toBe('SOLICITUD_EN_CURSO');
    const cola = await pedir('/admin/habilitacion/verificaciones-documentales', { cookie: admin.cookie });
    const s = cola.cuerpo.data.find((x: { id: string }) => x.id === identidadId);
    expect(s).toMatchObject({ estado: 'PENDIENTE', requiereRevision: true, detalles: { numeroEnmascarado: '•••678' } });
    expect(JSON.stringify(s)).not.toContain('12345678');
    expect(s.comprobaciones.find((c: { codigo: string }) => c.codigo === 'AUTENTICIDAD_DOCUMENTO').resultado).toBe('NO_VERIFICABLE');
    expect(s.documentos).toHaveLength(2);
    const doc = await pedir(`/admin/habilitacion/documentos/${s.documentos[0].id}`, { cookie: admin.cookie });
    expect(doc.estado).toBe(200);
    expect(doc.cabeceras.get('content-type')).toBe('image/png');
    expect(doc.cabeceras.get('cache-control')).toBe('private, no-store');
    expect(doc.bytes).toEqual(PNG);
    expect((await pedir(`/admin/habilitacion/documentos/${s.documentos[0].id}`, { cookie: d.cookie })).estado).toBe(404);
  });

  it('otra cuenta con el mismo documento recibe prioridad alta', async () => {
    const otro = await registrar({ tipoCuenta: 'DOCENTE', modalidad: 'LIBRE', condicionEdad: 'ADULTO', nombre: 'Pedro Gómez' });
    const r = await pedir('/habilitacion/verificaciones-documentales', { form: formIdentidad([PNG]), cookie: otro.cookie });
    const s = (await pedir('/admin/habilitacion/verificaciones-documentales', { cookie: admin.cookie })).cuerpo.data.find((x: { id: string }) => x.id === r.cuerpo.data.id);
    expect(s.prioridad).toBe('ALTA');
    const alertas = s.comprobaciones.filter((c: { resultado: string }) => c.resultado === 'ALERTA').map((c: { codigo: string }) => c.codigo);
    expect(alertas).toEqual(expect.arrayContaining(['DOCUMENTO_UNICO', 'ARCHIVO_UNICO', 'NOMBRE_COINCIDE']));
  });

  it('al aprobar la identidad, el sistema aprueba la autorización (sin menores)', async () => {
    const dec = await pedir(`/admin/habilitacion/verificaciones-documentales/${identidadId}/decision`, { json: { decision: 'APROBAR', motivo: 'Documento legible y coincide con la cuenta.' }, cookie: admin.cookie });
    expect(dec.estado).toBe(200);
    expect(dec.cuerpo.data).toMatchObject({ estado: 'APROBADA', decididaPor: 'ADMINISTRADOR' });
    expect((await pedir(`/admin/habilitacion/verificaciones-documentales/${identidadId}/decision`, { json: { decision: 'RECHAZAR', motivo: 'Segundo intento.' }, cookie: admin.cookie })).estado).toBe(412);
    const h = (await pedir('/habilitacion/me', { cookie: d.cookie })).cuerpo.data;
    expect(h.verificacionDocumental.estado).toBe('APROBADA');
    expect(h.habilitacionTutoria).toMatchObject({ estado: 'APROBADA', esperando: null, controlesMenores: 'NO_APLICA' });
    const filas = await conexion.db.execute<{ decided_by: string; new_status: string }>(sql`select d.decided_by, d.new_status from m4_classes.accreditation_decisions d join m4_classes.teaching_accreditations t on t.id = d.request_id where t.user_id = ${d.id} order by d.created_at`);
    // Reloj fijo: varias filas comparten la hora, así que se compara el conjunto (bitácora INSERT-only completa).
    expect(filas.rows.map((f) => `${f.decided_by}:${f.new_status}`).sort()).toEqual(['ADMINISTRADOR:APROBADA', 'SISTEMA:APROBADA', 'SISTEMA:PENDIENTE', 'SISTEMA:PENDIENTE', 'SISTEMA:PENDIENTE']);
  });

  it('revocar la identidad revoca también la autorización', async () => {
    const r = await pedir(`/admin/habilitacion/verificaciones-documentales/${identidadId}/revocacion`, { json: { motivo: 'Se detectó una suplantación.' }, cookie: admin.cookie });
    expect(r.cuerpo.data.estado).toBe('REVOCADA');
    const h = (await pedir('/habilitacion/me', { cookie: d.cookie })).cuerpo.data;
    expect(h.verificacionDocumental.estado).toBe('REVOCADA');
    expect(h.habilitacionTutoria.estado).toBe('REVOCADA');
  });

  it('los documentos se eliminan de R2 a los 90 días de la decisión final', async () => {
    const claves = (await conexion.db.execute<{ storage_key: string }>(sql`select storage_key from m4_classes.accreditation_documents where request_id = ${identidadId}`)).rows.map((f) => f.storage_key);
    expect(claves.every((k) => documentos.objetos.has(k))).toBe(true);
    reloj = new Date(reloj.getTime() + 91 * 86_400_000);
    const { m4 } = app();
    expect(await m4.purgarDocumentos()).toBeGreaterThanOrEqual(2);
    expect(claves.some((k) => documentos.objetos.has(k))).toBe(false);
    reloj = new Date('2026-12-04T15:00:00.000Z');
  });
});

describe('M4: docente por nivel académico que atenderá a menores', () => {
  it('credenciales con subsanación y autorización con revisión humana', async () => {
    const d = await registrar({ tipoCuenta: 'DOCENTE', modalidad: 'NIVEL_ACADEMICO', condicionEdad: 'ADULTO', nombre: 'Luis Huamán Torres' });
    await verificarCorreo(d.cookie, d.correo);
    const credencial = (extra: Record<string, string> = {}) => {
      const f = new FormData();
      for (const [k, v] of Object.entries({ grado: 'MAESTRIA', denominacion: 'Educación Matemática', institucion: 'Universidad Y', pais: 'Perú', anio: '2019', ...extra })) f.append(k, v);
      f.append('archivo', new File([new Uint8Array([...PDF, Math.floor(Math.random() * 255)])], 'c.pdf'));
      return f;
    };
    const c = await pedir('/habilitacion/credenciales-academicas', { form: credencial(), cookie: d.cookie });
    expect(c.estado).toBe(201);
    const sub = await pedir(`/admin/habilitacion/credenciales-academicas/${c.cuerpo.data.id}/decision`, { json: { decision: 'SOLICITAR_SUBSANACION', motivo: 'El diploma no se lee completo.' }, cookie: admin.cookie });
    expect(sub.cuerpo.data.estado).toBe('SUBSANACION');
    expect((await pedir('/habilitacion/me', { cookie: d.cookie })).cuerpo.data.credencialesAcademicas[0]).toMatchObject({ estado: 'SUBSANACION', motivo: 'El diploma no se lee completo.' });
    const corr = await pedir('/habilitacion/credenciales-academicas', { form: credencial({ solicitudId: c.cuerpo.data.id }), cookie: d.cookie });
    expect(corr.cuerpo.data).toEqual({ id: c.cuerpo.data.id, estado: 'PENDIENTE' });

    const id = await pedir('/habilitacion/verificaciones-documentales', { form: formIdentidad([new Uint8Array([...PNG, 77])], { numeroDocumento: '87654321', nombreEnDocumento: 'LUIS HUAMAN TORRES' }), cookie: d.cookie });
    await pedir(`/admin/habilitacion/verificaciones-documentales/${id.cuerpo.data.id}/decision`, { json: { decision: 'APROBAR', motivo: 'Documento válido.' }, cookie: admin.cookie });
    const a = await pedir('/habilitacion/solicitudes-tutoria', { json: { temas: [{ area: 'Matemática', tema: 'Fracciones', nivel: 'PRIMARIA' }], experienciaDeclarada: 'Diez años como docente de primaria y secundaria.', atenderaMenores: true, aceptaCondiciones: { version: CONDICIONES_TUTORIA_VERSION } }, cookie: d.cookie });
    expect(a.cuerpo.data.estado).toBe('PENDIENTE');
    expect((await pedir('/habilitacion/me', { cookie: d.cookie })).cuerpo.data.habilitacionTutoria).toMatchObject({ esperando: 'REVISION', controlesMenores: 'PENDIENTE' });
    const cola = await pedir('/admin/habilitacion/solicitudes-tutoria', { cookie: admin.cookie });
    expect(cola.cuerpo.data.find((s: { id: string }) => s.id === a.cuerpo.data.id)).toMatchObject({ requiereRevision: true, solicitante: { modalidad: 'NIVEL_ACADEMICO', correoVerificado: true } });
    const ok = await pedir(`/admin/habilitacion/solicitudes-tutoria/${a.cuerpo.data.id}/decision`, { json: { decision: 'APROBAR', motivo: 'Controles para menores revisados.' }, cookie: admin.cookie });
    expect(ok.cuerpo.data.estado).toBe('APROBADA');
    expect((await pedir('/habilitacion/me', { cookie: d.cookie })).cuerpo.data.habilitacionTutoria).toMatchObject({ estado: 'APROBADA', controlesMenores: 'APROBADO' });
  });

  it('un estudiante universitario mayor de edad puede solicitar la habilitación', async () => {
    const e = await registrar({ nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO', nombre: 'Rosa Mamani' });
    const h = (await pedir('/habilitacion/me', { cookie: e.cookie })).cuerpo.data;
    expect(h).toMatchObject({ elegible: true, tipoCuenta: 'ESTUDIANTE', modalidad: null, credencialesAcademicas: [] });
  });
});
