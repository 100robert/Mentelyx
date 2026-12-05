// Editor científico por tipo de cuenta (diseño de interfaces, 16): estudiante (preuniversitario), docente y
// superadministración. Para cada una crea una cuenta ficticia LOCAL (@ejemplo.test, contraseña aleatoria que no se
// imprime), un tema y comprueba en Chrome sin interfaz que Σ abre el editor, en qué categoría abre el teclado, que una
// expresión se inserta y cómo sale el mensaje compuesto (el envío al Tutor se intercepta: no se llama al modelo).
// También anota los derechos reales del Tutor de cada cuenta. La superadministración se aprovisiona con
// backend/scripts/aprovisionar-superadmin.mjs, que solo actúa sobre la base local.
// Uso: node scripts/editor-cientifico-cuentas-e2e.mjs http://localhost:8788 <carpetaSalida> "<ruta de Chrome>"
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [BASE, SALIDA, CHROME] = process.argv.slice(2);
if (!BASE || !SALIDA || !CHROME) {
  console.error('Uso: node scripts/editor-cientifico-cuentas-e2e.mjs <base> <carpetaSalida> <ruta de Chrome>');
  process.exit(2);
}
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE.replace(/\/$/, ''))) {
  console.error('Solo contra la demostración local: crea cuentas ficticias y aprovisiona una superadministración local.');
  process.exit(2);
}
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = 9343;
const perfil = join(SALIDA, 'perfil-chrome-cuentas');
mkdirSync(SALIDA, { recursive: true });
rmSync(perfil, { recursive: true, force: true });
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PUERTO}`, `--user-data-dir=${perfil}`, '--no-first-run', '--no-default-browser-check', '--window-size=1366,900', 'about:blank'], { stdio: 'ignore' });

let wsUrl;
for (let k = 0; k < 50 && !wsUrl; k += 1) {
  try {
    wsUrl = (await (await fetch(`http://127.0.0.1:${PUERTO}/json/version`)).json()).webSocketDebuggerUrl;
  } catch {
    await pausa(200);
  }
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let n = 0;
const pendientes = new Map();
const errores = [];
ws.addEventListener('message', (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pendientes.has(d.id)) {
    const { res, rej } = pendientes.get(d.id);
    pendientes.delete(d.id);
    if (d.error) rej(new Error(JSON.stringify(d.error)));
    else res(d.result);
  } else if (d.method === 'Runtime.exceptionThrown') errores.push(d.params.exceptionDetails?.exception?.description ?? d.params.exceptionDetails?.text);
  else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errores.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
});
const enviarCdp = (method, params = {}, sessionId) =>
  new Promise((res, rej) => {
    const id = ++n;
    pendientes.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

/** Una pestaña en un contexto aislado (cookies propias), con ayudas para manejarla. */
async function pestana() {
  const { browserContextId } = await enviarCdp('Target.createBrowserContext');
  const { targetId } = await enviarCdp('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await enviarCdp('Target.attachToTarget', { targetId, flatten: true });
  const cdp = (m, p) => enviarCdp(m, p, sessionId);
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  const ev = async (fn, ...args) => {
    const r = await cdp('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const esperar = async (sel, ms = 40000) => {
    const fin = Date.now() + ms;
    while (Date.now() < fin) {
      if (await ev((s) => !!document.querySelector(s), sel).catch(() => false)) return;
      await pausa(150);
    }
    throw new Error(`No apareció ${sel}`);
  };
  const ir = async (url) => {
    await cdp('Page.navigate', { url });
    await pausa(500);
    const fin = Date.now() + 30000;
    while (Date.now() < fin && (await ev(() => document.readyState).catch(() => '')) !== 'complete') await pausa(200);
  };
  const clic = async (sel) => {
    const p = await ev((s) => {
      const el = document.querySelector(s);
      if (!el) return null;
      el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, sel);
    if (!p) throw new Error(`No existe ${sel}`);
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await pausa(250);
  };
  const teclear = async (t) => {
    await cdp('Input.insertText', { text: t });
    await pausa(120);
  };
  const tecla = async (key, codigo) => {
    for (const type of ['rawKeyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: codigo });
    await pausa(150);
  };
  const foto = async (nombre) => {
    await pausa(400);
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(SALIDA, `${nombre}.png`), Buffer.from(data, 'base64'));
  };
  // Llamada a la API desde la página (misma sesión y CSRF que la aplicación).
  const api = (ruta, metodo = 'GET', cuerpo) =>
    ev(
      async (r, m, c) => {
        const h = { 'content-type': 'application/json' };
        if (m !== 'GET') h['x-csrf-token'] = (await (await fetch('/api/v1/auth/csrf')).json()).data.token;
        const res = await fetch(`/api/v1${r}`, { method: m, headers: h, ...(c ? { body: JSON.stringify(c) } : {}) });
        const j = await res.json().catch(() => null);
        return { estado: res.status, datos: j?.data ?? null, error: j?.error?.code ?? null };
      },
      ruta,
      metodo,
      cuerpo ?? null,
    );
  return { ev, esperar, ir, clic, teclear, tecla, foto, api };
}

const sufijo = randomUUID().slice(0, 8);
const clave = () => `Sint-${randomUUID().slice(0, 8)}-2026`;
const cuentas = [
  { id: 'estudiante', registro: { nombre: 'Estudiante Ficticia', correo: `editor.est+${sufijo}@ejemplo.test`, contrasena: clave(), nivelEducativo: 'PREUNIVERSITARIO', condicionEdad: 'ADULTO' }, categoriaEsperada: 'Álgebra' },
  { id: 'docente', registro: { nombre: 'Docente Ficticia', correo: `editor.doc+${sufijo}@ejemplo.test`, contrasena: clave(), tipoCuenta: 'DOCENTE', modalidad: 'LIBRE', condicionEdad: 'ADULTO' }, categoriaEsperada: 'Básico' },
  { id: 'superadmin', registro: { nombre: 'Administración Ficticia', correo: `editor.adm+${sufijo}@ejemplo.test`, contrasena: clave(), nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' }, superadmin: true, categoriaEsperada: 'Cálculo' },
];

const resultados = [];
try {
  for (const c of cuentas) {
    const r = { cuenta: c.id, correo: c.registro.correo };
    resultados.push(r);
    try {
      const p = await pestana();
      await p.ir(`${BASE}/auth/ingresar`);
      r.registro = (await p.api('/auth/registro', 'POST', c.registro)).estado;
      if (c.superadmin) {
        execFileSync(process.execPath, ['scripts/aprovisionar-superadmin.mjs', c.registro.correo, '--confirmar'], { cwd: join(raiz, 'backend'), stdio: 'ignore' });
        r.ingreso = (await p.api('/auth/login', 'POST', { correo: c.registro.correo, contrasena: c.registro.contrasena })).estado;
      }
      const sesion = await p.api('/auth/sesion');
      r.tipoCuenta = sesion.datos?.tipoCuenta ?? null;
      const derechos = await p.api('/suscripciones/me/derechos');
      r.derechosTutor = derechos.estado === 200 ? derechos.datos.recursos.filter((x) => x.recurso.startsWith('CONSULTA_')).map((x) => `${x.recurso}: ${x.disponibles}/${x.limite}`) : `HTTP ${derechos.estado} ${derechos.error ?? ''}`.trim();
      // Cómo llega cada cuenta al Tutor desde su propio entorno: el inicio redirige al entorno y se anota su menú.
      await p.ir(`${BASE}/inicio`);
      await p.esperar('.barra-lista a');
      r.inicioEntorno = await p.ev(() => location.pathname);
      r.menu = await p.ev(() => [...document.querySelectorAll('.barra-lista a')].map((a) => `${a.textContent.trim()} → ${a.getAttribute('href')}`));
      if (r.menu.some((m) => m.endsWith('/inicio?empezar=1'))) {
        await p.ir(`${BASE}/inicio?empezar=1`);
        await p.esperar('.empezar-hero');
        r.nuevoEstudio = await p.ev(() => location.pathname + location.search);
      }
      const espacio = await p.api('/espacios', 'POST', { titulo: 'Repaso general' });
      r.crearTema = espacio.estado;
      if (!espacio.datos?.id) throw new Error(`No se pudo crear el tema (HTTP ${espacio.estado} ${espacio.error})`);
      await p.ir(`${BASE}/espacios/${espacio.datos.id}`);
      await p.esperar('.pz-boton-sigma:not([disabled])');
      r.botonSigma = true;
      await p.clic('.pz-consulta textarea');
      await p.teclear('Simplifica ');
      await p.clic('.pz-boton-sigma');
      await p.esperar('.ec-vista .katex');
      r.categoriaInicial = await p.ev(() => document.querySelector('.ec-categoria[aria-selected="true"]')?.textContent ?? null);
      await p.foto(`cuenta-${c.id}-editor`);
      await p.clic('.ec-buscar');
      await p.teclear('fraccion');
      await p.tecla('Enter', 13);
      await p.teclear('1');
      await p.tecla('Tab', 9);
      await p.teclear('x+1');
      await p.tecla('Enter', 13);
      await p.esperar('.pz-expresion');
      await p.ev(() => {
        window.__cuerpos = [];
        const original = window.fetch;
        window.fetch = (u, o = {}) => {
          const url = String(u);
          if (url.includes('/tutor-ia/conversaciones') && o.method === 'POST') return Promise.resolve(new Response(JSON.stringify({ ok: true, data: { id: '00000000-0000-4000-8000-0000000000e2' } }), { status: 201, headers: { 'content-type': 'application/json' } }));
          if (url.includes('/tutor-ia/consultas') && o.method === 'POST') {
            window.__cuerpos.push(JSON.parse(o.body).pregunta);
            return Promise.resolve(new Response(JSON.stringify({ ok: false, error: { code: 'PROVEEDOR_NO_DISPONIBLE', message: 'Simulado en la prueba' } }), { status: 503, headers: { 'content-type': 'application/json' } }));
          }
          return original(u, o);
        };
      });
      await p.clic('.pz-enviar');
      await p.esperar('.pz-entrada-error');
      r.mensajeEnviado = await p.ev(() => window.__cuerpos[0] ?? null);
      await p.foto(`cuenta-${c.id}-enviado`);
      // Las otras pantallas con el Tutor: un tema del examen de ejemplo y una experiencia (abiertas a cualquier cuenta).
      r.otrasPantallas = {};
      for (const [nombre, ruta] of [
        ['examen', '/examenes/ejemplo-calculo-diferencial/estudiar/T01'],
        ['experiencia', '/aprendizaje/experiencias/derivadas'],
      ]) {
        await p.ir(`${BASE}${ruta}`);
        await p.esperar('.pz-boton-sigma:not([disabled])');
        await p.clic('.pz-boton-sigma');
        await p.esperar('.ec-vista .katex');
        r.otrasPantallas[nombre] = await p.ev(() => document.querySelector('.ec-categoria[aria-selected="true"]')?.textContent ?? null);
        await p.foto(`cuenta-${c.id}-${nombre}`);
        await p.tecla('Escape', 27);
      }
      r.ok =
        r.tipoCuenta === (c.superadmin ? 'SUPERADMIN' : c.id === 'docente' ? 'DOCENTE' : 'ESTUDIANTE') &&
        r.categoriaInicial === c.categoriaEsperada &&
        r.mensajeEnviado === 'Simplifica \\(\\frac{1}{x+1}\\)' &&
        r.otrasPantallas.examen === 'Cálculo' &&
        r.otrasPantallas.experiencia === 'Cálculo';
    } catch (e) {
      r.ok = false;
      r.error = e.message;
    }
    console.log(`${r.ok ? 'OK ' : 'FALLA'} ${c.id}: ${JSON.stringify({ ...r, correo: undefined })}`);
  }
} finally {
  writeFileSync(join(SALIDA, 'cuentas.json'), JSON.stringify({ resultados: resultados.map((r) => ({ ...r, correo: undefined })), errores }, null, 2));
  console.log(`Errores de consola: ${errores.length}`);
  for (const e of errores.slice(0, 10)) console.log(`  · ${String(e).slice(0, 300)}`);
  ws.close();
  chrome.kill();
  await pausa(1500);
  try {
    rmSync(perfil, { recursive: true, force: true });
  } catch {
    console.log(`No se pudo borrar el perfil temporal: ${perfil}`);
  }
  process.exitCode = resultados.every((r) => r.ok) && errores.length === 0 ? 0 : 1;
}
