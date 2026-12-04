#!/usr/bin/env node
// Verificación del correo SOBRE UN DESPLIEGUE con Resend real (ADR-096):
//   node scripts/correo-verificacion-e2e.mjs <URL> [--json <archivo>]
//
// Usa la dirección de prueba oficial de Resend (`delivered+<etiqueta>@resend.dev`): el envío es real pero no llega a
// ninguna persona ni perjudica la reputación del dominio. Comprueba que la solicitud responde 202 sin esperar al
// proveedor, que la cola entrega el aviso (ENVIADO = Resend aceptó el correo), el control de reenvíos (429 +
// Retry-After) y que un enlace inventado no verifica. El enlace real solo está en el correo: abrirlo exige un buzón.
import { writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const args = process.argv.slice(2);
const BASE = args.find((a) => /^https?:\/\//.test(a))?.replace(/\/$/, '');
if (!BASE) {
  console.error('Uso: node scripts/correo-verificacion-e2e.mjs <URL> [--json <archivo>]');
  process.exit(2);
}
const JSON_SALIDA = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const ORIGEN = new URL(BASE).origin;

const resultados = [];
const paso = async (nombre, fn) => {
  const t = performance.now();
  try {
    const detalle = String((await fn()) ?? '');
    resultados.push({ paso: nombre, resultado: 'OK', ms: Math.round(performance.now() - t), detalle: detalle.slice(0, 160) });
  } catch (e) {
    resultados.push({ paso: nombre, resultado: 'FALLA', ms: Math.round(performance.now() - t), detalle: String(e?.message ?? e).slice(0, 160) });
  }
};
const exigir = (c, m) => {
  if (!c) throw new Error(m);
};

const tarro = new Map();
const guardar = (r) => {
  for (const c of r.headers.getSetCookie()) {
    const par = c.split(';')[0];
    tarro.set(par.split('=')[0], par);
  }
};
const pedir = (ruta, init = {}) =>
  fetch(BASE + ruta, { redirect: 'manual', ...init, headers: { origin: ORIGEN, ...(tarro.size ? { cookie: [...tarro.values()].join('; ') } : {}), ...init.headers } });
const api = async (ruta, { metodo = 'GET', cuerpo } = {}) => {
  const cabeceras = { 'content-type': 'application/json' };
  if (metodo !== 'GET') {
    const c = await pedir('/api/v1/auth/csrf');
    guardar(c);
    cabeceras['x-csrf-token'] = (await c.json()).data.token;
  }
  const r = await pedir(`/api/v1${ruta}`, { method: metodo, headers: cabeceras, ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}) });
  guardar(r);
  return { r, j: await r.json().catch(() => null) };
};

const etiqueta = `mentelyx-${randomUUID().slice(0, 8)}`;
const correo = `delivered+${etiqueta}@resend.dev`;

await paso('registro con la dirección de prueba de Resend', async () => {
  const { r, j } = await api('/auth/registro', {
    metodo: 'POST',
    cuerpo: { nombre: 'Prueba Resend', correo, contrasena: `${randomUUID()}-Aa1`, nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' },
  });
  exigir(r.status === 201, `registro ${r.status} ${j?.error?.code ?? ''}`);
  return `201 ${etiqueta}`;
});

await paso('estado inicial: sin verificar y sin avisos', async () => {
  const { r, j } = await api('/auth/correo/verificacion');
  exigir(r.status === 200 && j.data.verificado === false && j.data.ultimoAviso === null, `estado ${r.status} ${JSON.stringify(j?.data)}`);
  return 'verificado=false, sin avisos';
});

await paso('solicitar el enlace: 202 sin esperar al proveedor', async () => {
  const t = performance.now();
  const { r, j } = await api('/auth/correo/verificacion', { metodo: 'POST' });
  exigir(r.status === 202 && j.data.estado === 'SOLICITADO', `solicitud ${r.status} ${JSON.stringify(j)}`);
  return `202 SOLICITADO en ${Math.round(performance.now() - t)} ms`;
});

await paso('la cola entrega el aviso y Resend lo acepta (ENVIADO)', async () => {
  const limite = Date.now() + 120_000;
  let ultimo;
  while (Date.now() < limite) {
    const { j } = await api('/auth/correo/verificacion');
    ultimo = j?.data?.ultimoAviso;
    if (ultimo && ultimo.estado !== 'PENDIENTE') break;
    await new Promise((res) => setTimeout(res, 3000));
  }
  exigir(ultimo?.estado === 'ENVIADO', `aviso ${JSON.stringify(ultimo)}`);
  const vigencia = (new Date(ultimo.venceEn) - new Date(ultimo.enviadoEn)) / 3_600_000;
  exigir(Math.abs(vigencia - 24) < 0.01, `vigencia ${vigencia} h`);
  return `ENVIADO ${ultimo.enviadoEn}; vence a las ${vigencia} h`;
});

await paso('reenvío inmediato: 429 LIMITE_TASA con Retry-After', async () => {
  const { r, j } = await api('/auth/correo/verificacion', { metodo: 'POST' });
  const espera = Number(r.headers.get('retry-after'));
  exigir(r.status === 429 && j?.error?.code === 'LIMITE_TASA' && espera > 0 && espera <= 60, `reenvío ${r.status} retry-after=${espera}`);
  return `429, Retry-After ${espera} s`;
});

await paso('un enlace inventado no verifica (302 enlace-invalido, sin Referer)', async () => {
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  const r = await pedir(`/api/v1/auth/correo/verificar?token=${token}`);
  exigir(r.status === 302 && r.headers.get('location')?.endsWith('/configuracion?correo=enlace-invalido'), `${r.status} ${r.headers.get('location')}`);
  exigir(r.headers.get('referrer-policy') === 'no-referrer', `referrer-policy ${r.headers.get('referrer-policy')}`);
  return `302 ${r.headers.get('location')}`;
});

await paso('la cuenta sigue sin verificar', async () => {
  const { j } = await api('/auth/sesion');
  exigir(j?.data?.correoVerificado === false, `sesión ${JSON.stringify(j?.data?.correoVerificado)}`);
  return 'correoVerificado=false';
});

const fallas = resultados.filter((r) => r.resultado !== 'OK').length;
for (const r of resultados) console.log(`${r.resultado === 'OK' ? 'OK   ' : 'FALLA'} ${r.paso} (${r.ms} ms) ${r.detalle}`);
console.log(`\n${resultados.length - fallas}/${resultados.length} OK en ${BASE}`);
if (JSON_SALIDA) writeFileSync(JSON_SALIDA, JSON.stringify({ base: BASE, fecha: new Date().toISOString(), resultados }, null, 2));
process.exit(fallas ? 1 : 0);
