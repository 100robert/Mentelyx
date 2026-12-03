// E2E de evaluaciones (preparación de exámenes) sobre un despliegue: cuenta sintética @ejemplo.test, banco, práctica,
// simulacro con calificación oficial en el servidor, resultados y aislamiento entre cuentas. No imprime cookies ni tokens.
//   node scripts/flujos-evaluaciones-e2e.mjs <URL> [--json archivo]
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const BASE = process.argv[2].replace(/\/$/, '');
const SALIDA = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const ORIGEN = new URL(BASE).origin;
const API = `${BASE}/api/v1`;
const resultados = [];
const paso = async (nombre, fn) => {
  const t = performance.now();
  try { const d = String((await fn()) ?? ''); resultados.push({ paso: nombre, resultado: 'OK', ms: Math.round(performance.now() - t), detalle: d.slice(0, 110) }); }
  catch (e) { resultados.push({ paso: nombre, resultado: 'FALLA', ms: Math.round(performance.now() - t), detalle: String(e?.message ?? e).slice(0, 110) }); }
};
const exigir = (c, m) => { if (!c) throw new Error(m); };

function cliente() {
  const jar = new Map();
  const guardar = (r) => r.headers.getSetCookie().forEach((c) => { const [p] = c.split(';'); const i = p.indexOf('='); jar.set(p.slice(0, i), p.slice(i + 1)); });
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  return async (ruta, { metodo = 'GET', cuerpo, idem = false } = {}) => {
    const h = { cookie: cookie(), origin: ORIGEN, 'sec-fetch-site': 'same-origin' };
    if (metodo !== 'GET') {
      const c = await fetch(`${API}/auth/csrf`, { headers: { cookie: cookie() } }); guardar(c);
      h['x-csrf-token'] = (await c.json()).data.token; h.cookie = cookie(); h['content-type'] = 'application/json';
      if (idem) h['idempotency-key'] = `k${randomUUID().replaceAll('-', '')}`;
    }
    const r = await fetch(`${API}${ruta}`, { method: metodo, headers: h, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
    guardar(r);
    return { estado: r.status, cuerpo: await r.json().catch(() => null) };
  };
}

const sufijo = randomUUID().slice(0, 8);
const clave = () => `Ev-${randomUUID()}-9a!`;
const A = cliente(); const B = cliente();
const ids = {};
const PREGUNTAS = [
  { id: 'p1', version: 1, tipo: 'opcion-unica', tema: 'Derivadas', dificultad: 'basica', enunciado: '¿Derivada de x²?', origen: 'persona', opciones: [{ id: 'a', texto: '2x' }, { id: 'b', texto: 'x' }], correcta: 'a' },
  { id: 'p2', version: 1, tipo: 'verdadero-falso', tema: 'Derivadas', dificultad: 'basica', enunciado: 'La derivada de una constante es 0.', origen: 'persona', correcta: true },
  { id: 'p3', version: 1, tipo: 'numerica', tema: 'Límites', dificultad: 'media', enunciado: 'lím x→2 de x²', origen: 'persona', respuesta: 4, tolerancia: { tipo: 'absoluta', valor: 0.01 } },
];

await paso('Registro de cuenta adulta (evaluaciones)', async () => {
  const r = await A('/auth/registro', { metodo: 'POST', cuerpo: { nombre: 'Evaluación Ficticia', correo: `despliegue.eval+${sufijo}@ejemplo.test`, contrasena: clave(), nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' } });
  exigir(r.estado === 201, `registro ${r.estado} ${r.cuerpo?.error?.code ?? ''}`); return r.estado;
});
await paso('Carpetas de Exámenes consultadas', async () => {
  const r = await A('/carpetas?modulo=EXAMENES&estado=ACTIVA');
  exigir(r.estado === 200 && Array.isArray(r.cuerpo.data), `carpetas ${r.estado}`); ids.carpeta = r.cuerpo.data[0]?.id; return `${r.cuerpo.data.length} carpeta(s)`;
});
await paso('Preparación creada con plan (201)', async () => {
  const r = await A('/preparaciones', { metodo: 'POST', idem: true, cuerpo: { nombre: 'Parcial ficticio', asignatura: 'Cálculo I', fechaExamen: '2026-12-20', ...(ids.carpeta ? { carpetaId: ids.carpeta } : {}), fuente: 'PERSONAL', minutosSemanales: 180, temas: [{ areaCodigo: 'MATE', temaCodigo: 'T01', titulo: 'Derivadas' }, { areaCodigo: 'MATE', temaCodigo: 'T02', titulo: 'Límites' }] } });
  exigir(r.estado === 201, `crear ${r.estado} ${r.cuerpo?.error?.code ?? ''}`); ids.prep = r.cuerpo.data.id;
  const plan = await A(`/preparaciones/${ids.prep}/plan`);
  exigir(plan.estado === 200 && plan.cuerpo.data.actividades.length > 0, `plan ${plan.estado}`); return `${plan.cuerpo.data.actividades.length} actividades`;
});
await paso('Banco de preguntas validado y sin soluciones', async () => {
  const r = await A(`/preparaciones/${ids.prep}/preguntas`, { metodo: 'POST', idem: true, cuerpo: { preguntas: PREGUNTAS } });
  exigir(r.estado === 201 && r.cuerpo.data.agregadas === 3, `banco ${r.estado} ${JSON.stringify(r.cuerpo?.data ?? r.cuerpo?.error).slice(0, 80)}`);
  const b = await A(`/preparaciones/${ids.prep}/preguntas`);
  const t = JSON.stringify(b.cuerpo.data.preguntas);
  exigir(!['"correcta"', '"respuesta"', '"tolerancia"'].some((c) => t.includes(c)), 'el banco expone soluciones'); return 'agregadas 3';
});
await paso('Práctica: corrección inmediata', async () => {
  const p = await A(`/preparaciones/${ids.prep}/intentos`, { metodo: 'POST', idem: true, cuerpo: { modo: 'PRACTICA', preguntaIds: ['p3'] } });
  exigir(p.estado === 201, `práctica ${p.estado}`);
  const g = await A(`/intentos/${p.cuerpo.data.intento.id}/respuestas/p3`, { metodo: 'PUT', cuerpo: { respuesta: { tipo: 'texto', valor: '4' }, comprobar: true } });
  exigir(g.estado === 200 && g.cuerpo.data.correccion, `respuesta ${g.estado}`); return JSON.stringify(g.cuerpo.data.correccion).slice(0, 60);
});
await paso('Simulacro: respuestas ocultas y calificación oficial en el servidor', async () => {
  const s = await A(`/preparaciones/${ids.prep}/intentos`, { metodo: 'POST', idem: true, cuerpo: { modo: 'SIMULACRO', preguntaIds: ['p1', 'p2', 'p3'], minutos: 30 } });
  exigir(s.estado === 201, `simulacro ${s.estado}`); ids.intento = s.cuerpo.data.intento.id;
  for (const [id, respuesta] of Object.entries({ p1: { tipo: 'opcion', id: 'a' }, p2: { tipo: 'booleano', valor: false }, p3: { tipo: 'texto', valor: '4' } })) {
    const g = await A(`/intentos/${ids.intento}/respuestas/${id}`, { metodo: 'PUT', cuerpo: { respuesta, comprobar: true } });
    exigir(g.estado === 200 && g.cuerpo.data.correccion === null, `respuesta ${id} ${g.estado}`);
  }
  const e = await A(`/intentos/${ids.intento}/entrega`, { metodo: 'POST', idem: true });
  exigir(e.estado === 200 && e.cuerpo.data.intento.estado === 'CALIFICADO', `entrega ${e.estado}`);
  exigir(e.cuerpo.data.intento.puntaje === 2 && e.cuerpo.data.intento.maximo === 3, `puntaje ${e.cuerpo.data.intento.puntaje}/${e.cuerpo.data.intento.maximo}`);
  return `puntaje ${e.cuerpo.data.intento.puntaje}/${e.cuerpo.data.intento.maximo}`;
});
await paso('Resultados y seguimiento de la preparación', async () => {
  const r = await A(`/preparaciones/${ids.prep}/resultados`); const s = await A(`/preparaciones/${ids.prep}/seguimiento`);
  exigir(r.estado === 200 && s.estado === 200, `resultados ${r.estado}, seguimiento ${s.estado}`); return 'resultados 200, seguimiento 200';
});
await paso('Aislamiento: otra cuenta no ve la preparación ni el intento', async () => {
  const reg = await B('/auth/registro', { metodo: 'POST', cuerpo: { nombre: 'Otra Ficticia', correo: `despliegue.eval.b+${sufijo}@ejemplo.test`, contrasena: clave(), nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' } });
  exigir(reg.estado === 201, `registro B ${reg.estado}`);
  const a = await B(`/preparaciones/${ids.prep}`); const b = await B(`/intentos/${ids.intento}`);
  exigir([403, 404].includes(a.estado) && [403, 404].includes(b.estado), `preparación ${a.estado}, intento ${b.estado}`);
  await B('/auth/logout', { metodo: 'POST', cuerpo: {} }); return `preparación ${a.estado}, intento ${b.estado}`;
});
await paso('Cierre de sesión', async () => {
  const r = await A('/auth/logout', { metodo: 'POST', cuerpo: {} }); const s = await A('/preparaciones');
  exigir(r.estado === 200 && s.estado === 401, `logout ${r.estado}, después ${s.estado}`); return 'logout 200, después 401';
});

for (const r of resultados) console.log(`${r.resultado.padEnd(5)} ${String(r.ms).padStart(5)} ms  ${r.paso}${r.detalle ? ` — ${r.detalle}` : ''}`);
const fallas = resultados.filter((r) => r.resultado === 'FALLA').length;
console.log(`\n${BASE}: ${resultados.length - fallas}/${resultados.length} aprobados`);
if (SALIDA) writeFileSync(SALIDA, JSON.stringify({ base: BASE, fecha: new Date().toISOString(), resultados }, null, 2));
process.exit(fallas ? 1 : 0);
