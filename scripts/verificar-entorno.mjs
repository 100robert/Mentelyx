#!/usr/bin/env node
// Comprobación del entorno local de Mentelyx, sin dependencias nuevas. La usa scripts/levantar-local.sh:
//   node scripts/verificar-entorno.mjs previo   Docker, contenedores, puertos 8787/8788, AUTH_SECRET y migraciones
//   node scripts/verificar-entorno.mjs final    la autenticación responde de extremo a extremo por http://localhost:8788
// Termina con código 1 y explica qué falta y qué comando lo arregla. Nunca imprime secretos ni escribe en las bases.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import net from 'node:net';
import { CONTENEDORES, CONTENEDOR_BUILD, PUERTOS, evaluarContenedor, evaluarDocker, evaluarMigraciones, evaluarPuerto, evaluarSecreto, evaluarSondeoAuth, informe } from './entorno/reglas.mjs';

const docker = (...args) => {
  try {
    return execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 30_000 }).trim();
  } catch {
    return null;
  }
};
const escuchando = (puerto) =>
  new Promise((resolver) => {
    const s = net.connect({ host: '127.0.0.1', port: puerto, timeout: 1500 }, () => (s.destroy(), resolver(true)));
    s.on('error', () => resolver(false)).on('timeout', () => (s.destroy(), resolver(false)));
  });

async function previo() {
  const r = [evaluarDocker(docker('info', '--format', '{{.ServerVersion}}') !== null)];
  if (!r[0].ok) return informe('Comprobación previa', r);
  const estado = (n) => docker('inspect', '-f', '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}', n);
  for (const n of CONTENEDORES) r.push(evaluarContenedor(n, estado(n)));
  const build = estado(CONTENEDOR_BUILD);
  r.push(evaluarContenedor(CONTENEDOR_BUILD, build));
  const buildActivo = build !== null && build.startsWith('running');
  for (const p of PUERTOS) r.push(evaluarPuerto(p, await escuchando(p), buildActivo));
  if (buildActivo) {
    // Solo la longitud y si es el marcador de ejemplo: el valor no sale del contenedor.
    const s = docker('exec', CONTENEDOR_BUILD, 'sh', '-c', "f=/app/backend/.dev.vars; v=$(sed -n 's/^AUTH_SECRET=//p' $f 2>/dev/null | tr -d '\\r\\n'); printf '%s %s' \"${#v}\" \"$(printf '%s' \"$v\" | grep -c '^cambiar-por-')\"");
    const [longitud, marcador] = (s ?? '0 0').split(' ').map(Number);
    r.push(evaluarSecreto(longitud, marcador > 0));
  }
  if (r.find((x) => x.que.startsWith('mentelyx-postgres-1'))?.ok) {
    const archivos = readdirSync(new URL('../backend/drizzle/', import.meta.url)).filter((f) => f.endsWith('.sql')).length;
    const filas = docker('exec', 'mentelyx-postgres-1', 'psql', '-U', 'mentelyx', '-d', 'mentelyx', '-tAc', "select count(*) from drizzle.__drizzle_migrations");
    r.push(evaluarMigraciones(archivos, filas === null || filas === '' ? null : Number(filas)));
  }
  return informe('Comprobación previa', r);
}

async function final() {
  const web = 'http://localhost:8788';
  let estado;
  let codigo = null;
  try {
    const c = await fetch(`${web}/api/v1/auth/csrf`, { headers: { origin: web }, signal: AbortSignal.timeout(30_000) });
    const cookie = c.headers.getSetCookie().map((x) => x.split(';')[0]).join('; ');
    const token = (await c.json())?.data?.token;
    const l = await fetch(`${web}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: web, cookie, 'x-csrf-token': token ?? '' },
      body: JSON.stringify({ correo: 'sondeo-arranque@example.test', contrasena: 'Sondeo-Ficticio-2026' }),
      signal: AbortSignal.timeout(60_000),
    });
    estado = l.status;
    codigo = (await l.json().catch(() => null))?.error?.code ?? null;
  } catch {
    estado = 0;
  }
  return informe('Comprobación final', [evaluarSondeoAuth(estado, codigo)]);
}

const modo = process.argv[2];
if (modo !== 'previo' && modo !== 'final') {
  console.error('Uso: node scripts/verificar-entorno.mjs previo|final');
  process.exit(2);
}
const { ok, texto } = await (modo === 'previo' ? previo() : final());
console.log(texto);
process.exit(ok ? 0 : 1);
