#!/usr/bin/env node
// Comprobaciones de extremo a extremo SOBRE UN DESPLIEGUE (complementan a scripts/humo-e2e.mjs, que se conserva):
// perfil académico, inicio y cierre de sesión, CSRF y origen, Tutor IA, persistencia de conversaciones, regla de menores
// (proveedores sin retención), autorización por recurso, rutas protegidas y cabeceras de caché privadas.
//
//   node scripts/flujos-despliegue-e2e.mjs <URL> [--sin-ia] [--limite-tasa] [--json <archivo>]
//
//   --sin-ia       no hace consultas al Tutor (no consume cuota de IA); el resto se comprueba igual.
//   --limite-tasa  añade la prueba del límite de intentos de inicio de sesión (≈31 intentos sobre un correo ficticio).
//   --json         guarda los resultados (pasos, estados y tiempos) como evidencia.
//
// Solo crea cuentas SINTÉTICAS (@ejemplo.test) con contraseñas aleatorias de un solo uso; no contiene credenciales,
// no borra ni modifica datos existentes y cierra las sesiones que abre. Sale con código 1 si algún paso falla.
import { writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const args = process.argv.slice(2);
const BASE = args.find((a) => /^https?:\/\//.test(a))?.replace(/\/$/, '');
if (!BASE) {
  console.error('Uso: node scripts/flujos-despliegue-e2e.mjs <URL> [--sin-ia] [--limite-tasa] [--json <archivo>]');
  process.exit(2);
}
const SIN_IA = args.includes('--sin-ia');
const LIMITE_TASA = args.includes('--limite-tasa');
const JSON_SALIDA = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const ORIGEN = new URL(BASE).origin;

const resultados = [];
const paso = async (nombre, fn) => {
  const t = performance.now();
  try {
    const detalle = String((await fn()) ?? '');
    resultados.push({ paso: nombre, resultado: 'OK', ms: Math.round(performance.now() - t), detalle: detalle.slice(0, 110) });
  } catch (e) {
    resultados.push({ paso: nombre, resultado: 'FALLA', ms: Math.round(performance.now() - t), detalle: String(e?.message ?? e).slice(0, 110) });
  }
};
const omitir = (nombre, motivo) => resultados.push({ paso: nombre, resultado: 'OMITIDO', ms: 0, detalle: motivo });
const exigir = (condicion, mensaje) => {
  if (!condicion) throw new Error(mensaje);
};

/** Cliente con su propio tarro de cookies (cada cuenta usa uno) y protección CSRF como la interfaz. */
function cliente() {
  const tarro = new Map();
  const cookie = () => [...tarro.values()].join('; ');
  const guardar = (r) => {
    for (const c of r.headers.getSetCookie()) {
      const par = c.split(';')[0];
      tarro.set(par.split('=')[0], par);
    }
  };
  const pedir = (ruta, init = {}) =>
    fetch(BASE + ruta, { redirect: 'manual', ...init, headers: { origin: ORIGEN, ...(tarro.size ? { cookie: cookie() } : {}), ...init.headers } });
  const api = async (ruta, { metodo = 'GET', cuerpo, clave, sinCsrf = false, origen } = {}) => {
    const cabeceras = { 'content-type': 'application/json' };
    if (!['GET', 'HEAD'].includes(metodo) && !sinCsrf) {
      const c = await pedir('/api/v1/auth/csrf');
      guardar(c);
      cabeceras['x-csrf-token'] = (await c.json()).data.token;
    }
    if (clave) cabeceras['idempotency-key'] = clave;
    if (origen) cabeceras.origin = origen;
    const r = await pedir(`/api/v1${ruta}`, { method: metodo, headers: cabeceras, ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}) });
    guardar(r);
    return { r, j: await r.json().catch(() => null) };
  };
  return { api, pedir, nombresCookies: () => [...tarro.keys()], vaciar: () => tarro.clear() };
}

const sufijo = randomUUID().slice(0, 8);
// Contraseña aleatoria de un solo uso: no contiene el correo ni el nombre (política de contraseñas del 02/12/2026).
const nuevaClave = () => `Prueba-${randomUUID().replace(/-/g, '').slice(0, 14)}-Q7`;
const adulto = { nombre: 'Persona Adulta Ficticia', correo: `despliegue.adulto+${sufijo}@ejemplo.test`, contrasena: nuevaClave(), nivelEducativo: 'SECUNDARIA', condicionEdad: 'ADULTO' };
const menor = { nombre: 'Persona Menor Ficticia', correo: `despliegue.menor+${sufijo}@ejemplo.test`, contrasena: nuevaClave(), nivelEducativo: 'PRIMARIA', condicionEdad: 'MENOR' };
const a = cliente();
const m = cliente();
const anonimo = cliente();
let conversacionAdulto;

await paso('Salud de la API a través del frontend (service binding)', async () => {
  const { r, j } = await anonimo.api('/salud');
  exigir(r.status === 200 && j?.data?.estado === 'ok', `estado ${r.status}`);
  return `200 · ${j.data.modulos.length} módulos`;
});
await paso('Registro de cuenta adulta con perfil académico', async () => {
  const { r, j } = await a.api('/auth/registro', { metodo: 'POST', cuerpo: adulto });
  exigir(r.status === 201, `estado ${r.status} ${j?.error?.code ?? ''}`);
  return '201';
});
await paso('Perfil académico persistido (GET)', async () => {
  const { r, j } = await a.api('/usuarios/me/perfil-academico');
  exigir(r.status === 200 && j.data?.nivelEducativo === adulto.nivelEducativo && j.data?.condicionEdad === 'ADULTO', `estado ${r.status}`);
  return `${j.data.nivelEducativo} · ${j.data.condicionEdad} · fuente ${j.data.fuente}`;
});
await paso('Validación de entrada: nivel inexistente → 400', async () => {
  const { r, j } = await a.api('/usuarios/me/perfil-academico', { metodo: 'PUT', cuerpo: { nivelEducativo: 'DOCTORADO', condicionEdad: 'ADULTO' } });
  exigir(r.status === 400, `estado ${r.status}`);
  return `400 ${j?.error?.code ?? ''}`;
});
await paso('Cierre de sesión y sesión revocada', async () => {
  const salida = await a.api('/auth/logout', { metodo: 'POST' });
  exigir(salida.r.status === 200, `logout ${salida.r.status}`);
  const s = await a.api('/auth/sesion');
  exigir(s.r.status === 401, `sesión tras logout ${s.r.status}`);
  return 'logout 200 · sesión 401';
});
await paso('Inicio de sesión con contraseña incorrecta → 401', async () => {
  a.vaciar();
  const { r } = await a.api('/auth/login', { metodo: 'POST', cuerpo: { correo: adulto.correo, contrasena: 'Incorrecta-000000-Q7' } });
  exigir(r.status === 401, `estado ${r.status}`);
  return '401';
});
await paso('Inicio de sesión y cookies protegidas', async () => {
  const { r } = await a.api('/auth/login', { metodo: 'POST', cuerpo: { correo: adulto.correo, contrasena: adulto.contrasena } });
  exigir(r.status === 200, `estado ${r.status}`);
  const atributos = r.headers.getSetCookie().find((c) => /session_token=/.test(c)) ?? '';
  exigir(/HttpOnly/i.test(atributos) && /Secure/i.test(atributos) && /SameSite=Lax/i.test(atributos), 'cookie de sesión sin HttpOnly, Secure o SameSite=Lax');
  const s = await a.api('/auth/sesion');
  exigir(s.r.status === 200 && s.j.data.correo === adulto.correo, `sesión ${s.r.status}`);
  return `200 · ${a.nombresCookies().join(', ')} · HttpOnly Secure SameSite=Lax`;
});
await paso('CSRF: mutación sin token → 403', async () => {
  const { r } = await a.api('/usuarios/me/perfil-academico', { metodo: 'PUT', cuerpo: { nivelEducativo: 'SECUNDARIA', condicionEdad: 'ADULTO' }, sinCsrf: true });
  exigir(r.status === 403, `estado ${r.status}`);
  return '403';
});
await paso('Origen ajeno: mutación → 403', async () => {
  const { r } = await a.api('/usuarios/me/perfil-academico', { metodo: 'PUT', cuerpo: { nivelEducativo: 'SECUNDARIA', condicionEdad: 'ADULTO' }, origen: 'https://sitio-ajeno.example' });
  exigir(r.status === 403, `estado ${r.status}`);
  return '403';
});
await paso('Conversación del Tutor creada', async () => {
  const { r, j } = await a.api('/tutor-ia/conversaciones', { metodo: 'POST', cuerpo: { contexto: { superficie: 'TUTOR' } } });
  exigir(r.status === 201, `estado ${r.status} ${j?.error?.code ?? ''}`);
  conversacionAdulto = j.data.id;
  return '201';
});
if (SIN_IA) omitir('Tutor IA · consulta general', '--sin-ia');
else
  await paso('Tutor IA · consulta general', async () => {
    const cuerpo = { conversacionId: conversacionAdulto, pregunta: '¿Qué es una fracción? Explícalo con un ejemplo.' };
    const clave = `despliegue-${sufijo}`;
    const { r, j } = await a.api('/tutor-ia/consultas', { metodo: 'POST', cuerpo, clave });
    exigir(r.status === 200 && j.data.estado === 'RESPONDIDA', `estado ${r.status} ${j?.data?.estado ?? j?.error?.code ?? ''}`);
    const repetida = await a.api('/tutor-ia/consultas', { metodo: 'POST', cuerpo, clave });
    exigir(repetida.j?.data?.mensajeId === j.data.mensajeId, 'el reintento idempotente no devolvió el mismo mensaje');
    const largo = j.data.segmentos.map((s) => s.markdown).join('').length;
    return `${j.data.uso.ruta.proveedor} · ${j.data.uso.ruta.modelo ?? '-'} · ${largo} caracteres · quedan ${j.data.uso.restantesPeriodo} · reintento idempotente`;
  });
await paso('Persistencia de la conversación (MongoDB) y listado', async () => {
  const d = await a.api(`/tutor-ia/conversaciones/${conversacionAdulto}`);
  exigir(d.r.status === 200, `detalle ${d.r.status}`);
  const esperados = SIN_IA ? 0 : 2;
  exigir(d.j.data.listaMensajes.length >= esperados, `${d.j.data.listaMensajes.length} mensajes; se esperaban ${esperados}`);
  const l = await a.api('/tutor-ia/conversaciones');
  exigir(l.r.status === 200 && l.j.data.some((c) => c.id === conversacionAdulto), 'la conversación no aparece en el listado');
  return `${d.j.data.listaMensajes.length} mensajes · listada`;
});
await paso('Respuesta privada sin caché compartida', async () => {
  const { r } = await a.api('/usuarios/me/perfil-academico');
  const cc = r.headers.get('cache-control') ?? '';
  exigir(/no-store/.test(cc) && /private/.test(cc), `cache-control «${cc}»`);
  return cc;
});
await paso('Cuenta menor: registro con perfil MENOR', async () => {
  const { r, j } = await m.api('/auth/registro', { metodo: 'POST', cuerpo: menor });
  exigir(r.status === 201, `estado ${r.status} ${j?.error?.code ?? ''}`);
  return '201';
});
if (SIN_IA) omitir('Cuenta menor: Tutor solo por proveedor sin retención (ZDR)', '--sin-ia');
else
  await paso('Cuenta menor: Tutor solo por proveedor sin retención (ZDR)', async () => {
    const c = await m.api('/tutor-ia/conversaciones', { metodo: 'POST', cuerpo: { contexto: { superficie: 'TUTOR' } } });
    exigir(c.r.status === 201, `conversación ${c.r.status}`);
    const { r, j } = await m.api('/tutor-ia/consultas', { metodo: 'POST', cuerpo: { conversacionId: c.j.data.id, pregunta: '¿Cuánto es 3 por 4?' }, clave: `despliegue-menor-${sufijo}` });
    // Con un proveedor ZDR (workers-ai) responde; con otro, la regla R-PRIV-3 debe devolver 403 antes de consumir cuota.
    if (r.status === 403) {
      exigir(j?.error?.code === 'FUNCION_NO_DISPONIBLE_PARA_CUENTA', `403 con código ${j?.error?.code}`);
      return '403 FUNCION_NO_DISPONIBLE_PARA_CUENTA (proveedor sin ZDR)';
    }
    exigir(r.status === 200 && ['workers-ai', 'simulado'].includes(j.data.uso.ruta.proveedor), `estado ${r.status} · proveedor ${j?.data?.uso?.ruta?.proveedor}`);
    return `200 · ${j.data.uso.ruta.proveedor}`;
  });
await paso('Autorización por recurso: otra cuenta no ve la conversación', async () => {
  const { r } = await m.api(`/tutor-ia/conversaciones/${conversacionAdulto}`);
  exigir(r.status === 404, `estado ${r.status}`);
  return '404';
});
for (const ruta of ['/aprendizaje', '/examenes', '/tutor', '/configuracion']) {
  await paso(`Página protegida sin sesión · ${ruta}`, async () => {
    const r = await anonimo.pedir(ruta);
    exigir([302, 303, 307, 308].includes(r.status) && /\/auth\/ingresar/.test(r.headers.get('location') ?? ''), `${r.status} → ${r.headers.get('location')}`);
    return `${r.status} → /auth/ingresar`;
  });
}
await paso('API privada sin sesión → 401', async () => {
  const { r, j } = await anonimo.api('/usuarios/me/perfil-academico');
  exigir(r.status === 401 && j?.error?.code === 'NO_AUTENTICADO', `estado ${r.status}`);
  return '401 NO_AUTENTICADO';
});
if (!LIMITE_TASA) omitir('Límite de intentos de inicio de sesión', 'usar --limite-tasa');
else
  await paso('Límite de intentos de inicio de sesión → 429 con Retry-After', async () => {
    const intruso = cliente();
    const correo = `despliegue.limite+${sufijo}@ejemplo.test`;
    for (let i = 1; i <= 40; i++) {
      const { r } = await intruso.api('/auth/login', { metodo: 'POST', cuerpo: { correo, contrasena: 'Incorrecta-000000-Q7' } });
      if (r.status === 429) return `429 en el intento ${i} · Retry-After ${r.headers.get('retry-after') ?? '—'} s`;
      exigir(r.status === 401, `intento ${i}: estado ${r.status}`);
    }
    throw new Error('40 intentos sin 429');
  });

await a.api('/auth/logout', { metodo: 'POST' }).catch(() => {});
await m.api('/auth/logout', { metodo: 'POST' }).catch(() => {});

const aprobados = resultados.filter((x) => x.resultado === 'OK');
const fallidos = resultados.filter((x) => x.resultado === 'FALLA');
const tiempos = aprobados.map((x) => x.ms).sort((x, y) => x - y);
const p = (q) => (tiempos.length ? tiempos[Math.min(tiempos.length - 1, Math.floor(q * tiempos.length))] : 0);
console.log(`Flujos de despliegue E2E · ${BASE} · ${new Date().toISOString()}`);
console.table(resultados);
const resumen = { aprobados: aprobados.length, fallidos: fallidos.length, omitidos: resultados.length - aprobados.length - fallidos.length, msMediana: p(0.5), msP90: p(0.9), msMaximo: tiempos.at(-1) ?? 0 };
console.log(`Resumen: ${resumen.aprobados} aprobados · ${resumen.fallidos} fallidos · ${resumen.omitidos} omitidos · mediana ${resumen.msMediana} ms · p90 ${resumen.msP90} ms · máximo ${resumen.msMaximo} ms`);
if (JSON_SALIDA) writeFileSync(JSON_SALIDA, `${JSON.stringify({ base: BASE, fecha: new Date().toISOString(), opciones: { sinIa: SIN_IA, limiteTasa: LIMITE_TASA }, resumen, resultados }, null, 2)}\n`);
console.log(`FLUJOS-DESPLIEGUE-E2E: ${fallidos.length ? 'FALLA' : 'OK'}`);
process.exit(fallidos.length ? 1 : 0);
