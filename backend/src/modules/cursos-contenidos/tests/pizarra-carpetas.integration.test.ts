import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearApp, EntornoApp } from '../../../app';
import { crearConexionBd, type ConexionBd } from '../../../shared/bd/conexion';
import { MemoriaAlmacenObjetos } from '..';

// Tipo de pizarra de las carpetas (02/12/2026): al crear una asignatura se responde «¿Habrá cálculos numéricos?» y la
// pizarra de sus conversaciones se adapta. PostgreSQL real (Docker Compose); sin Mongo ni proveedor de IA. Datos ficticios.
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
const almacen = new MemoriaAlmacenObjetos();

type R = { estado: number; cuerpo: { ok: boolean; data: any; error?: { code: string } }; cookies: string }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function pedir(ruta: string, init: RequestInit & { cookie?: string; clave?: string } = {}): Promise<R> {
  const { app } = crearApp(EntornoApp.parse(base), conexion, {
    almacen,
    mongo: async () => {
      throw new Error('Mongo no se usa en esta prueba');
    },
    segundoPlano: () => undefined,
    limiteTasa: { consumir: async () => ({ permitido: true as const }) },
    embeddings: null,
  });
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  headers.set('cf-connecting-ip', '198.51.100.78');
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
  const r = await app.fetch(new Request(`http://localhost/api/v1${ruta}`, { ...init, headers }));
  return { estado: r.status, cuerpo: (await r.json()) as R['cuerpo'], cookies: r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') };
}
const clave = () => `k${crypto.randomUUID().replaceAll('-', '')}`;
const post = (ruta: string, cuerpo: unknown, cookie: string) => pedir(ruta, { method: 'POST', body: JSON.stringify(cuerpo), cookie, clave: clave() });

async function registrar(nombre: string) {
  const r = await pedir('/auth/registro', { method: 'POST', body: JSON.stringify({ nombre, correo: `pz-${crypto.randomUUID().slice(0, 8)}@ejemplo.test`, contrasena: 'Mi gato come lentejas verdes', nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' }) });
  expect(r.estado).toBe(201);
  return r.cookies;
}

let A: string;
let B: string;
beforeAll(async () => {
  conexion = crearConexionBd({ DATABASE_URL: base.DATABASE_URL, NEON_WS_PROXY: base.NEON_WS_PROXY });
  A = await registrar('Ana Ficticia');
  B = await registrar('Beto Ficticio');
});
afterAll(async () => {
  await conexion.cerrar();
});

describe('Carpetas · tipo de pizarra', () => {
  it('se elige al crear, la subcarpeta lo hereda, se puede cambiar y por omisión es TEXTO', async () => {
    const mate = await post('/carpetas', { modulo: 'APRENDIZAJE', nombre: 'Matemáticas', pizarra: 'NUMERICA' }, A);
    expect(mate.estado).toBe(201);
    expect(mate.cuerpo.data.pizarra).toBe('NUMERICA');
    const sub = await post('/carpetas', { modulo: 'APRENDIZAJE', nombre: 'Álgebra', padreId: mate.cuerpo.data.id }, A);
    expect(sub.cuerpo.data.pizarra).toBe('NUMERICA');
    const historia = await post('/carpetas', { modulo: 'APRENDIZAJE', nombre: 'Historia' }, A);
    expect(historia.cuerpo.data.pizarra).toBe('TEXTO');
    expect((await post('/carpetas', { modulo: 'APRENDIZAJE', nombre: 'Química', pizarra: 'COLORES' }, A)).estado).toBe(400);
    const cambiada = await pedir(`/carpetas/${historia.cuerpo.data.id}`, { method: 'PATCH', body: JSON.stringify({ pizarra: 'NUMERICA' }), cookie: A });
    expect(cambiada.cuerpo.data.pizarra).toBe('NUMERICA');
    const lista = await pedir('/carpetas?modulo=APRENDIZAJE&estado=ACTIVA', { cookie: A });
    expect(lista.cuerpo.data.every((c: { pizarra: string }) => c.pizarra === 'NUMERICA' || c.pizarra === 'TEXTO')).toBe(true);
  });

  it('la pizarra de un tema se resuelve por su carpeta; sin carpeta, null; otra cuenta no la ve', async () => {
    const fisica = await post('/carpetas', { modulo: 'APRENDIZAJE', nombre: 'Física', pizarra: 'NUMERICA' }, A);
    const tema = await post('/espacios', { titulo: 'Caída libre' }, A);
    expect(tema.estado).toBe(201);
    const temaId = tema.cuerpo.data.id as string;
    expect((await pedir(`/carpetas/ubicacion?tipo=TEMA&id=${temaId}`, { cookie: A })).cuerpo.data.carpeta).toBeNull();
    expect((await pedir(`/carpetas/${fisica.cuerpo.data.id}/elementos/${temaId}`, { method: 'PUT', body: JSON.stringify({ tipo: 'TEMA' }), cookie: A })).estado).toBe(200);
    const ubicada = await pedir(`/carpetas/ubicacion?tipo=TEMA&id=${temaId}`, { cookie: A });
    expect(ubicada.cuerpo.data.carpeta.nombre).toBe('Física');
    expect(ubicada.cuerpo.data.carpeta.pizarra).toBe('NUMERICA');
    expect((await pedir(`/carpetas/ubicacion?tipo=TEMA&id=${temaId}`, { cookie: B })).cuerpo.data.carpeta).toBeNull();
    expect((await pedir('/carpetas/ubicacion?tipo=TEMA&id=no-es-uuid', { cookie: A })).estado).toBe(400);
  });
});
