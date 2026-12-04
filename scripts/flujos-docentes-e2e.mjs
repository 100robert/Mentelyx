#!/usr/bin/env node
// Flujos de la cuenta docente SOBRE UN DESPLIEGUE (ADR-099; bloques 1–5 del 04/12/2026):
//   node scripts/flujos-docentes-e2e.mjs <URL> [--json <archivo>]
//
// Registro y sesión de Estudiante y Docente, habilitación (identidad y autorización para enseñar) con documentos
// SINTÉTICOS (bytes mínimos con firma PDF/PNG, nunca documentos reales), autorización por roles de la administración,
// compra de Docente Inicial con Culqi TEST (tarjeta oficial de prueba, tokenizada con la llave pública que publica la
// propia API), persistencia del plan, rechazo de combinaciones cuenta/plan, almacenamiento documental y que pagar no
// habilita para enseñar. Solo cuentas @ejemplo.test con contraseñas aleatorias; no borra datos. Sale con 1 si algo falla.
import { writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const args = process.argv.slice(2);
const BASE = args.find((a) => /^https?:\/\//.test(a))?.replace(/\/$/, '');
if (!BASE) {
  console.error('Uso: node scripts/flujos-docentes-e2e.mjs <URL> [--json <archivo>]');
  process.exit(2);
}
const JSON_SALIDA = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const ORIGEN = new URL(BASE).origin;

const resultados = [];
const paso = async (nombre, fn) => {
  const t = performance.now();
  try {
    const detalle = String((await fn()) ?? '');
    resultados.push({ paso: nombre, resultado: 'OK', ms: Math.round(performance.now() - t), detalle: detalle.slice(0, 140) });
  } catch (e) {
    resultados.push({ paso: nombre, resultado: 'FALLA', ms: Math.round(performance.now() - t), detalle: String(e?.message ?? e).slice(0, 140) });
  }
};
const exigir = (c, m) => {
  if (!c) throw new Error(m);
};

function cliente() {
  const tarro = new Map();
  const guardar = (r) => {
    for (const c of r.headers.getSetCookie()) {
      const par = c.split(';')[0];
      tarro.set(par.split('=')[0], par);
    }
  };
  const pedir = (ruta, init = {}) =>
    fetch(BASE + ruta, { redirect: 'manual', ...init, headers: { origin: ORIGEN, ...(tarro.size ? { cookie: [...tarro.values()].join('; ') } : {}), ...init.headers } });
  const api = async (ruta, { metodo = 'GET', cuerpo, form, clave } = {}) => {
    const cabeceras = form ? {} : { 'content-type': 'application/json' };
    if (!['GET', 'HEAD'].includes(metodo)) {
      const c = await pedir('/api/v1/auth/csrf');
      guardar(c);
      cabeceras['x-csrf-token'] = (await c.json()).data.token;
    }
    if (clave) cabeceras['idempotency-key'] = clave;
    const r = await pedir(`/api/v1${ruta}`, { method: metodo, headers: cabeceras, ...(form ? { body: form } : cuerpo ? { body: JSON.stringify(cuerpo) } : {}) });
    guardar(r);
    return { r, j: await r.json().catch(() => null) };
  };
  return { api, pedir, vaciar: () => tarro.clear() };
}

const sufijo = randomUUID().slice(0, 8);
const nuevaClave = () => `Prueba-${randomUUID().replace(/-/g, '').slice(0, 14)}-Q7`;
const estudiante = { nombre: 'Estudiante Ficticia', correo: `docentes.est+${sufijo}@ejemplo.test`, contrasena: nuevaClave(), nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' };
const docente = { nombre: 'Docente Ficticia', correo: `docentes.doc+${sufijo}@ejemplo.test`, contrasena: nuevaClave(), tipoCuenta: 'DOCENTE', modalidad: 'LIBRE', condicionEdad: 'ADULTO' };
const e = cliente();
const d = cliente();
const anonimo = cliente();
// Archivos sintéticos: solo la firma del formato y bytes aleatorios (no son documentos de nadie).
const PDF = () => new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, ...crypto.getRandomValues(new Uint8Array(24))]);

await paso('Registro de estudiante (universitario adulto)', async () => {
  const { r, j } = await e.api('/auth/registro', { metodo: 'POST', cuerpo: estudiante });
  exigir(r.status === 201, `estado ${r.status} ${j?.error?.code ?? ''}`);
  const s = await e.api('/auth/sesion');
  exigir(s.j?.data?.tipoCuenta === 'ESTUDIANTE' && s.j.data.correoVerificado === false, JSON.stringify(s.j?.data ?? {}).slice(0, 80));
  return '201 · sesión ESTUDIANTE · correo sin verificar';
});
await paso('Registro de docente (modalidad libre)', async () => {
  const { r, j } = await d.api('/auth/registro', { metodo: 'POST', cuerpo: docente });
  exigir(r.status === 201, `estado ${r.status} ${j?.error?.code ?? ''}`);
  const s = await d.api('/auth/sesion');
  exigir(s.j?.data?.tipoCuenta === 'DOCENTE' && s.j.data.mfa === false, JSON.stringify(s.j?.data ?? {}).slice(0, 80));
  const p = await d.api('/docentes/me/perfil');
  exigir(p.r.status === 200 && p.j.data.modalidad === 'LIBRE', `perfil ${p.r.status}`);
  return '201 · sesión DOCENTE · perfil LIBRE';
});
await paso('Registro rechazado: docente menor de edad (422) y SUPERADMIN (400)', async () => {
  const menor = await anonimo.api('/auth/registro', { metodo: 'POST', cuerpo: { ...docente, correo: `docentes.menor+${sufijo}@ejemplo.test`, condicionEdad: 'MENOR' } });
  const admin = await anonimo.api('/auth/registro', { metodo: 'POST', cuerpo: { ...estudiante, correo: `docentes.adm+${sufijo}@ejemplo.test`, tipoCuenta: 'SUPERADMIN' } });
  exigir(menor.r.status === 422 && menor.j?.error?.code === 'EDAD_INSUFICIENTE_DOCENTE', `menor ${menor.r.status}`);
  exigir(admin.r.status === 400 && admin.j?.error?.code === 'TIPO_CUENTA_NO_PERMITIDO', `admin ${admin.r.status}`);
  return 'menor 422 EDAD_INSUFICIENTE_DOCENTE · SUPERADMIN 400';
});
for (const [nombre, c, datos, tipo] of [['estudiante', e, estudiante, 'ESTUDIANTE'], ['docente', d, docente, 'DOCENTE']]) {
  await paso(`Cierre e inicio de sesión del ${nombre}`, async () => {
    exigir((await c.api('/auth/logout', { metodo: 'POST' })).r.status === 200, 'logout');
    c.vaciar();
    const { r, j } = await c.api('/auth/login', { metodo: 'POST', cuerpo: { correo: datos.correo, contrasena: datos.contrasena } });
    exigir(r.status === 200 && !j?.data?.segundoFactor, `login ${r.status}`);
    const s = await c.api('/auth/sesion');
    exigir(s.j?.data?.tipoCuenta === tipo, 'tipo de sesión');
    return `login 200 · ${tipo}`;
  });
}
await paso('Habilitación: elegibilidad de cada cuenta', async () => {
  const he = await e.api('/habilitacion/me');
  const hd = await d.api('/habilitacion/me');
  exigir(he.r.status === 200 && he.j.data.elegible === true, `estudiante ${he.r.status}`);
  exigir(hd.r.status === 200 && hd.j.data.elegible === true && hd.j.data.verificacionDocumental.estado === 'NO_SOLICITADA', `docente ${hd.r.status} ${hd.j?.data?.verificacionDocumental?.estado}`);
  return 'estudiante universitario adulto y docente: elegibles';
});
await paso('Verificación documental con archivo sintético → revisión humana', async () => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ tipoDocumento: 'DNI', numeroDocumento: String(10000000 + Math.floor(Math.random() * 89999999)), nombreEnDocumento: 'DOCENTE FICTICIA', declaracionVeracidad: 'true' })) f.append(k, v);
  f.append('archivo', new File([PDF()], 'sintetico.pdf', { type: 'application/pdf' }));
  const { r, j } = await d.api('/habilitacion/verificaciones-documentales', { metodo: 'POST', form: f });
  exigir(r.status === 201 || r.status === 200 || r.status === 202, `estado ${r.status} ${j?.error?.code ?? ''}`);
  const h = await d.api('/habilitacion/me');
  const estado = h.j.data.verificacionDocumental.estado;
  exigir(estado === 'EN_REVISION' || estado === 'PENDIENTE', `estado ${estado}`);
  return `${r.status} · identidad ${estado} (la autenticidad no se verifica sola)`;
});
await paso('Autorización para enseñar: espera la identidad, no se aprueba sola', async () => {
  const { r, j } = await d.api('/habilitacion/solicitudes-tutoria', {
    metodo: 'POST',
    cuerpo: { temas: [{ area: 'Matemática', tema: 'Álgebra', nivel: 'SECUNDARIA' }], experienciaDeclarada: 'Experiencia ficticia de prueba automatizada.', atenderaMenores: false, aceptaCondiciones: { version: 'habilitacion-2026-12-04' } },
  });
  const h = await d.api('/habilitacion/me');
  const t = h.j.data.habilitacionTutoria;
  exigir(r.status < 300, `solicitud ${r.status} ${j?.error?.code ?? ''}`);
  exigir(t.estado !== 'APROBADA', `estado ${t.estado}`);
  return `${r.status}${j?.error?.code ? ' ' + j.error.code : ''} · tutoría ${t.estado}${t.esperando ? ' (espera ' + t.esperando + ')' : ''}`;
});
await paso('Administración por roles: anónimo 401, estudiante y docente 404', async () => {
  const cola = '/admin/habilitacion/verificaciones-documentales';
  const a = await anonimo.api(cola);
  const re = await e.api(cola);
  const rd = await d.api(cola);
  exigir(a.r.status === 401 && re.r.status === 404 && rd.r.status === 404, `${a.r.status}/${re.r.status}/${rd.r.status}`);
  return '401 · 404 · 404';
});
await paso('Planes publicados: Docente Inicial S/55; Docente Live no se vende', async () => {
  const { j } = await d.api('/pagos/configuracion');
  const doc = j.data.planes.find((p) => p.producto === 'DOC_INICIAL');
  exigir(j.data.modo === 'test' && doc?.montoCentimos === 5500, JSON.stringify(j.data.planes).slice(0, 100));
  exigir(!j.data.planes.some((p) => p.producto === 'DOC_LIVE'), 'DOC_LIVE publicado');
  return `modo test · DOC_INICIAL 5500 · ${j.data.planes.length} planes`;
});
const tokenCulqi = async (correo) => {
  const { j } = await d.api('/pagos/configuracion');
  exigir(/^pk_test_/.test(j.data.llavePublica ?? ''), 'llave pública no es TEST');
  const r = await fetch('https://secure.culqi.com/v2/tokens', {
    method: 'POST',
    headers: { Authorization: `Bearer ${j.data.llavePublica}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ card_number: '4111111111111111', cvv: '123', expiration_month: '09', expiration_year: '2030', email: correo }),
  });
  const t = await r.json();
  exigir(t.id?.startsWith('tkn_test_'), `tokenización ${r.status} ${t.type ?? ''}`);
  return t.id;
};
await paso('Combinaciones incorrectas: estudiante → Docente Inicial y docente → Estándar (400, sin cargo)', async () => {
  const fake = `tkn_test_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const a = await e.api('/pagos/compras', { metodo: 'POST', clave: `e2e-${randomUUID()}`, cuerpo: { producto: 'DOC_INICIAL', token: fake } });
  const b = await d.api('/pagos/compras', { metodo: 'POST', clave: `e2e-${randomUUID()}`, cuerpo: { producto: 'EST_ESTANDAR', token: fake } });
  const c = await d.api('/pagos/compras', { metodo: 'POST', clave: `e2e-${randomUUID()}`, cuerpo: { producto: 'DOC_LIVE', token: fake } });
  exigir(a.r.status === 400 && a.j?.error?.code === 'TIPO_CUENTA_NO_PERMITIDO', `est ${a.r.status}`);
  exigir(b.r.status === 400 && b.j?.error?.code === 'TIPO_CUENTA_NO_PERMITIDO', `doc ${b.r.status}`);
  exigir(c.r.status === 400, `live ${c.r.status}`);
  return 'TIPO_CUENTA_NO_PERMITIDO ×2 · DOC_LIVE 400';
});
let compra;
await paso('Compra Docente Inicial con Culqi TEST (tarjeta oficial de prueba)', async () => {
  const token = await tokenCulqi(docente.correo);
  const { r, j } = await d.api('/pagos/compras', { metodo: 'POST', clave: `e2e-${randomUUID()}`, cuerpo: { producto: 'DOC_INICIAL', token } });
  exigir(r.status === 200, `estado ${r.status} ${j?.error?.code ?? ''}`);
  compra = j.data;
  exigir(compra.estado === 'PAGADA' && compra.montoCentimos === 5500, `${compra.estado} ${compra.mensaje ?? ''}`);
  return `PAGADA · S/55,00 · hasta ${compra.periodo.fin}`;
});
await paso('Plan persistido: derechos DOC_INICIAL tras un nuevo inicio de sesión', async () => {
  d.vaciar();
  exigir((await d.api('/auth/login', { metodo: 'POST', cuerpo: { correo: docente.correo, contrasena: docente.contrasena } })).r.status === 200, 'login');
  const { j } = await d.api('/suscripciones/me/derechos');
  const lim = (c) => j.data.recursos.find((x) => x.recurso === c)?.limite;
  exigir(j.data.producto === 'DOC_INICIAL' && j.data.periodo.fin === compra?.periodo?.fin, `${j.data.producto}`);
  exigir(lim('CONSULTA_GENERAL') === 100 && lim('ALMACENAMIENTO_DOCUMENTAL_BYTES') === 10_000_000_000, 'límites');
  const c = await d.api(`/pagos/compras/${compra.id}`);
  exigir(c.j?.data?.estado === 'PAGADA', 'compra');
  return `DOC_INICIAL hasta ${j.data.periodo.fin} · 100 consultas · 10 GB documentales`;
});
await paso('Almacenamiento documental: una fuente del docente descuenta de los 10 GB', async () => {
  const antes = (await d.api('/suscripciones/me/derechos')).j.data.recursos.find((x) => x.recurso === 'ALMACENAMIENTO_DOCUMENTAL_BYTES');
  const esp = await d.api('/espacios', { metodo: 'POST', cuerpo: { titulo: `Materiales E2E ${sufijo}` } });
  exigir(esp.r.status === 201, `espacio ${esp.r.status}`);
  const contenido = 'Apuntes sintéticos de prueba: la suma de los ángulos interiores de un triángulo es 180 grados.\n'.repeat(20);
  const f = await d.api(`/espacios/${esp.j.data.id}/fuentes`, { metodo: 'POST', clave: `e2e-${randomUUID()}`, cuerpo: { titulo: 'Apuntes de geometría', formato: 'TXT', contenido } });
  exigir(f.r.status === 202, `fuente ${f.r.status} ${f.j?.error?.code ?? ''}`);
  const despues = (await d.api('/suscripciones/me/derechos')).j.data.recursos.find((x) => x.recurso === 'ALMACENAMIENTO_DOCUMENTAL_BYTES');
  const usado = despues.consumido + despues.reservado - (antes.consumido + antes.reservado);
  exigir(usado > 0, `sin descuento (${usado})`);
  return `+${usado} bytes en ALMACENAMIENTO_DOCUMENTAL_BYTES`;
});
await paso('Pagar no habilita para enseñar', async () => {
  const { j } = await d.api('/habilitacion/me');
  exigir(j.data.habilitacionTutoria.estado !== 'APROBADA' && j.data.verificacionDocumental.estado !== 'APROBADA', 'aprobada tras pagar');
  return `tutoría ${j.data.habilitacionTutoria.estado} · identidad ${j.data.verificacionDocumental.estado}`;
});
await paso('Segundo intento en el mismo periodo: no se vuelve a cobrar', async () => {
  const fake = `tkn_test_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const { r, j } = await d.api('/pagos/compras', { metodo: 'POST', clave: `e2e-${randomUUID()}`, cuerpo: { producto: 'DOC_INICIAL', token: fake } });
  exigir(r.status === 400 && j?.error?.details?.motivo === 'PLAN_DE_PAGO_VIGENTE', `estado ${r.status}`);
  return '400 PLAN_DE_PAGO_VIGENTE';
});
await paso('Páginas: /planes, /habilitacion y /configuracion/plan del docente', async () => {
  const planes = await (await anonimo.pedir('/planes')).text();
  exigir(planes.includes('Planes docentes') && planes.includes('Docente Live'), 'planes');
  const hab = await d.pedir('/habilitacion');
  const plan = await d.pedir('/configuracion/plan');
  const html = await plan.text();
  exigir(hab.status === 200 && plan.status === 200, `${hab.status}/${plan.status}`);
  exigir(html.includes('Tu plan de pago está vigente'), 'compra sin plan vigente');
  return '/planes 200 · /habilitacion 200 · /configuracion/plan 200 (plan vigente)';
});

for (const c of [e, d]) await c.api('/auth/logout', { metodo: 'POST' });
console.table(resultados);
if (JSON_SALIDA) writeFileSync(JSON_SALIDA, JSON.stringify({ base: BASE, fecha: new Date().toISOString(), resultados }, null, 2));
process.exit(resultados.some((r) => r.resultado === 'FALLA') ? 1 : 0);
