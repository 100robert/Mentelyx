// Verificación en navegador del editor científico (diseño de interfaces, 16; entrega 1 del refinamiento científico).
// Recorre en Chrome sin interfaz los casos 1–4, 12 y 19 de la sección 44 con la cuenta ficticia demo.ana y guarda las
// capturas y resultados.json en <carpetaSalida>. El envío al Tutor se intercepta en la página: no se llama al modelo.
// Uso: DEMO_CONTRASENA=… node scripts/editor-cientifico-e2e.mjs http://localhost:8788 <carpetaSalida> "C:/Program Files/Google/Chrome/Application/chrome.exe"
// Usa un perfil de Chrome temporal dentro de <carpetaSalida> y lo borra al terminar.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const [BASE, SALIDA, CHROME] = process.argv.slice(2);
const CLAVE = process.env.DEMO_CONTRASENA ?? '';
if (!BASE || !SALIDA || !CHROME || !CLAVE) {
  console.error('Uso: DEMO_CONTRASENA=… node scripts/editor-cientifico-e2e.mjs <base> <carpetaSalida> <ruta de Chrome>');
  process.exit(2);
}
const PUERTO = 9341;
const perfil = join(SALIDA, 'perfil-chrome');
mkdirSync(SALIDA, { recursive: true });
rmSync(perfil, { recursive: true, force: true });

const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PUERTO}`, `--user-data-dir=${perfil}`, '--no-first-run', '--no-default-browser-check', '--window-size=1366,900', 'about:blank'], { stdio: 'ignore' });
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const resultados = [];
const registrar = (caso, ok, detalle = '') => {
  resultados.push({ caso, ok, detalle });
  console.log(`${ok ? 'OK ' : 'FALLA'} ${caso}${detalle ? ` — ${detalle}` : ''}`);
};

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
    return;
  }
  if (d.method === 'Runtime.exceptionThrown') errores.push(d.params.exceptionDetails?.exception?.description ?? d.params.exceptionDetails?.text);
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errores.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
});
let sesion;
const cdp = (method, params = {}, conSesion = true) =>
  new Promise((res, rej) => {
    const id = ++n;
    pendientes.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params, ...(conSesion && sesion ? { sessionId: sesion } : {}) }));
  });

const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' }, false);
sesion = (await cdp('Target.attachToTarget', { targetId, flatten: true }, false)).sessionId;
await cdp('Page.enable');
await cdp('Runtime.enable');

const ev = async (expr, ...args) => {
  const r = await cdp('Runtime.evaluate', { expression: `(${expr})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};
const esperar = async (selector, ms = 20000) => {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (await ev((s) => !!document.querySelector(s), selector).catch(() => false)) return true;
    await pausa(150);
  }
  throw new Error(`No apareció ${selector}`);
};
const ir = async (url) => {
  await cdp('Page.navigate', { url });
  await pausa(500);
  const fin = Date.now() + 30000;
  while (Date.now() < fin && (await ev(() => document.readyState).catch(() => '')) !== 'complete') await pausa(200);
};
const centro = (selector, indice = 0) =>
  ev(
    (s, i) => {
      const el = document.querySelectorAll(s)[i];
      if (!el) return null;
      el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    },
    selector,
    indice,
  );
let tactil = false;
const clic = async (selector, indice = 0) => {
  const p = await centro(selector, indice);
  if (!p) throw new Error(`No existe ${selector}[${indice}]`);
  if (tactil) {
    await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
    await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y });
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', clickCount: 1 });
  }
  await pausa(250);
};
const teclear = async (t) => {
  await cdp('Input.insertText', { text: t });
  await pausa(120);
};
const CODIGOS = { Tab: 9, Enter: 13, Escape: 27, ArrowLeft: 37, ArrowRight: 39 };
const tecla = async (key, extra = {}) => {
  const base = { key, code: key, windowsVirtualKeyCode: CODIGOS[key] ?? 0, ...extra };
  await cdp('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base });
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  await pausa(150);
};
const foto = async (nombre) => {
  await pausa(400);
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SALIDA, `${nombre}.png`), Buffer.from(data, 'base64'));
};
const lectura = () => ev(() => document.querySelector('.ec-editor [id$="-lectura"]')?.textContent ?? '');
const activo = () => ev(() => ({ etiqueta: document.activeElement?.id ? document.querySelector(`label[for="${document.activeElement.id}"]`)?.textContent : null, clase: document.activeElement?.className ?? '', valor: document.activeElement?.value ?? null, sel: [document.activeElement?.selectionStart, document.activeElement?.selectionEnd] }));

try {
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await ir(`${BASE}/auth/ingresar`);
  const estado = await ev(
    async (correo, contrasena) => {
      const c = await fetch('/api/v1/auth/csrf');
      const t = (await c.json()).data.token;
      const r = await fetch('/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': t }, body: JSON.stringify({ correo, contrasena }) });
      return r.status;
    },
    'demo.ana@ejemplo.test',
    CLAVE,
  );
  registrar('Sesión con la cuenta ficticia demo.ana', estado === 200, `HTTP ${estado}`);
  const espacios = await ev(async () => {
    const r = await fetch('/api/v1/espacios');
    const j = await r.json();
    const lista = Array.isArray(j.data) ? j.data : (j.data?.items ?? j.data?.espacios ?? []);
    return lista.map((e) => ({ id: e.id, titulo: e.titulo }));
  });
  const espacio = espacios[0];
  if (!espacio) throw new Error('La cuenta ficticia no tiene espacios');
  console.log(`Espacio: ${espacio.titulo}`);
  await ir(`${BASE}/espacios/${espacio.id}`);
  await esperar('.pz-boton-sigma:not([disabled])', 40000);
  registrar('Botón Σ junto al «+» en la entrada del Tutor', await ev(() => document.querySelector('.pz-mas + .pz-boton-sigma') !== null));

  // Caso 1, 2 y 3: texto, integral triple sin LaTeX, límites editados después y dos expresiones en un mensaje.
  await clic('.pz-consulta textarea');
  await teclear('Calcula ');
  await foto('01-entrada-escritorio');
  const t0 = Date.now();
  await clic('.pz-boton-sigma');
  await esperar('.ec-vista .katex');
  const msAbrir = Date.now() - t0;
  const foco = await activo();
  registrar('El editor abre con el foco en la casilla', foco.clase.includes('ec-campo'), `${msAbrir} ms hasta dibujar (headless, local)`);
  await foto('02-editor-abierto');

  await clic('.ec-buscar');
  await teclear('integral triple');
  await foto('03-busqueda');
  await tecla('Enter');
  for (const v of ['0', '1', '0', '2', '0', '3']) {
    await teclear(v);
    await tecla('Tab');
  }
  await teclear('xyz');
  const l1 = await lectura();
  registrar('Integral triple con límites escrita sin LaTeX', /integral triple de 0 a/.test(l1), l1);
  await foto('04-integral-triple');
  await tecla('Enter');
  await esperar('.pz-expresion');
  await pausa(300);
  const tras = await activo();
  const valor = await ev(() => document.querySelector('.pz-consulta textarea').value);
  registrar('Insertar devuelve el foco al campo, tras la marca', tras.clase === '' && tras.sel[0] === valor.length, JSON.stringify({ valor, sel: tras.sel }));

  await teclear('y el determinante de ');
  await clic('.pz-boton-sigma');
  await esperar('.ec-buscar');
  await clic('.ec-buscar');
  await teclear('determinante');
  await tecla('Enter');
  await clic('.ec-contador[aria-label="Columnas"] button[aria-label^="Agregar"]');
  await clic('.ec-contador[aria-label="Filas"] button[aria-label^="Agregar"]');
  // Volver a la primera celda: la casilla activa sigue siendo una celda de la matriz.
  for (const v of ['1', '2', '3', '0', '1', '4', '5', '6', '0']) {
    await teclear(v);
    await tecla('Tab');
  }
  const l2 = await lectura();
  registrar('Matriz redimensionada a 3 × 3 y celdas editadas', /3 filas y 3 columnas|3 por 3|3 × 3/.test(l2) || (l2.match(/\d/g) ?? []).length >= 9, l2);
  await foto('05-matriz');
  await tecla('Enter');
  await pausa(300);
  await teclear('por favor.');
  await foto('06-mensaje-compuesto');
  const chips = await ev(() => [...document.querySelectorAll('.pz-expresion')].map((b) => b.textContent));
  registrar('Texto con dos expresiones en un mensaje', chips.length === 2, `${chips.length} fichas`);

  // Editar después: abrir la primera expresión y cambiar un límite pulsando su casilla en el dibujo.
  await clic('.pz-expresion', 0);
  await esperar('.ec-vista [data-ranura]');
  const indice = await ev(() => [...document.querySelectorAll('.ec-vista [data-ranura]')].findIndex((e) => e.textContent.trim() === '3' && !e.querySelector('[data-ranura]')));
  await clic('.ec-vista [data-ranura]', indice);
  await cdp('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2, commands: ['selectAll'] });
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2 });
  await teclear('4');
  const l3 = await lectura();
  await foto('07-editar-limite');
  await clic('.ec-pie .boton-primario');
  registrar('Límite de la integral editado después de insertarla', /de 0 a 4/.test(l3) && !/de 0 a 3/.test(l3), l3);

  // Envío: se intercepta la red para ver el texto compuesto sin llamar al modelo.
  await ev(() => {
    window.__cuerpos = [];
    const original = window.fetch;
    window.fetch = (u, o = {}) => {
      const url = String(u);
      if (url.includes('/tutor-ia/conversaciones') && o.method === 'POST') return Promise.resolve(new Response(JSON.stringify({ ok: true, data: { id: '00000000-0000-4000-8000-0000000000e1' } }), { status: 201, headers: { 'content-type': 'application/json' } }));
      if (url.includes('/tutor-ia/consultas') && o.method === 'POST') {
        window.__cuerpos.push(JSON.parse(o.body).pregunta);
        return Promise.resolve(new Response(JSON.stringify({ ok: false, error: { code: 'PROVEEDOR_NO_DISPONIBLE', message: 'Simulado en la prueba' } }), { status: 503, headers: { 'content-type': 'application/json' } }));
      }
      return original(u, o);
    };
  });
  await clic('.pz-enviar');
  await esperar('.pz-entrada-error');
  const enviado = await ev(() => window.__cuerpos[0] ?? '');
  console.log(`Pregunta enviada: ${enviado}`);
  registrar(
    'Se envía el texto con cada expresión como \\(LaTeX\\)',
    (enviado.match(/\\\(/g) ?? []).length === 2 && enviado.startsWith('Calcula \\(\\int_{0}^{1}\\int_{0}^{2}\\int_{0}^{4}') && enviado.includes('\\) y el determinante de \\(\\begin{vmatrix}') && enviado.endsWith('por favor.'),
    enviado,
  );
  await foto('08-error-con-reintento');
  await clic('.pz-entrada-error .boton');
  for (let k = 0; k < 25 && !(await ev(() => window.__cuerpos.length > 1)); k += 1) await pausa(200);
  const reenviado = await ev(() => window.__cuerpos[1] ?? '');
  const trasReintento = reenviado ? '' : await ev(() => JSON.stringify({ cuerpos: window.__cuerpos.length, error: document.querySelector('.pz-entrada-error')?.textContent ?? null, campo: document.querySelector('.pz-consulta textarea')?.value ?? null }));
  if (!reenviado) await foto('08b-tras-reintento');
  registrar('Reintentar envía el mismo texto compuesto', reenviado === enviado, trasReintento || undefined);

  // Caso 12: una expresión no admitida da un error claro (LaTeX inválido en el modo LaTeX).
  await clic('.pz-boton-sigma');
  await esperar('.ec-modos');
  await clic('.ec-modos button', 1);
  await esperar('.ec-latex-campo');
  await teclear('\\frac{1}{');
  await pausa(600);
  await clic('.ec-pie .boton-primario');
  const mensaje = await ev(() => document.querySelector('.ec-editor .ec-error, .ec-editor .formula-aviso')?.textContent ?? '');
  registrar('Expresión no válida: mensaje claro y no se inserta', !!mensaje && (await ev(() => document.querySelectorAll('.pz-expresion').length)) === 2, mensaje);
  // Con aviso, acciones y fichas la entrada es alta: la cabecera del panel debe seguir a la vista.
  const cabecera = await ev(() => {
    const t = document.querySelector('.ec-titulo').getBoundingClientRect();
    const el = document.elementFromPoint(t.x + 5, t.y + t.height / 2);
    return { visible: !!el?.closest('.ec-editor'), arriba: Math.round(t.top), alto: Math.round(document.querySelector('.ec-editor').getBoundingClientRect().height) };
  });
  registrar('La cabecera del panel queda a la vista con la entrada alta', cabecera.visible, JSON.stringify(cabecera));
  await foto('09-error-latex');
  // Esc desde un botón (el foco quedó en «Insertar»).
  await tecla('Escape');
  await pausa(300);
  registrar('Esc cierra el panel desde cualquier control', !(await ev(() => !!document.querySelector('.ec-editor'))));

  // Modo oscuro (preferencia del sistema).
  // Modo oscuro: el mismo atributo que pone la preferencia «Oscuro» de Apariencia (solo en esta página; la cuenta no cambia).
  const temaPrevio = await ev(() => {
    const t = document.documentElement.getAttribute('data-tema');
    document.documentElement.setAttribute('data-tema', 'oscuro');
    return t;
  });
  await clic('.pz-boton-sigma');
  await esperar('.ec-vista .katex');
  await clic('.ec-buscar');
  await teclear('limite');
  await tecla('Enter');
  await teclear('0');
  await tecla('Tab');
  await teclear('sen x / x');
  const contraste = await ev(() => {
    const e = getComputedStyle(document.querySelector('.ec-editor'));
    const ctx = document.createElement('canvas').getContext('2d');
    const luz = (c) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    };
    return { fondo: luz(e.backgroundColor), texto: luz(e.color) };
  });
  registrar('Panel con los colores del modo oscuro (luminancia 0–255)', contraste.fondo < 80 && contraste.texto > 170, JSON.stringify(contraste));
  await foto('10-editor-oscuro');
  await tecla('Escape');
  await ev((t) => (t === null ? document.documentElement.removeAttribute('data-tema') : document.documentElement.setAttribute('data-tema', t)), temaPrevio);

  // Tableta y móvil (caso 19).
  for (const [nombre, ancho, alto] of [
    ['tableta', 820, 1180],
    ['movil', 390, 844],
  ]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 2, mobile: true });
    await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    tactil = true;
    await ir(`${BASE}/espacios/${espacio.id}`);
    await esperar('.pz-boton-sigma:not([disabled])', 40000);
    await clic('.pz-consulta textarea');
    await teclear('Resuelve ');
    await clic('.pz-boton-sigma');
    await esperar('.ec-vista .katex');
    await clic('.ec-buscar');
    await teclear('fraccion');
    await tecla('Enter');
    await teclear('1');
    await tecla('Tab');
    await teclear('2');
    const pie = await ev(() => {
      const b = document.querySelector('.ec-pie .boton-primario').getBoundingClientRect();
      const c = [...document.querySelectorAll('.ec-pie .boton')].find((x) => x.textContent.trim() === 'Cancelar').getBoundingClientRect();
      return Math.abs(b.top - c.top) < 4;
    });
    registrar(`Pie del panel en una línea (${nombre})`, pie);
    const caja = await ev(() => {
      const r = document.querySelector('.ec-editor').getBoundingClientRect();
      return { arriba: Math.round(r.top), abajo: Math.round(r.bottom), alto: window.innerHeight, ancho: Math.round(r.width) };
    });
    await foto(`11-editor-${nombre}`);
    await tecla('Enter');
    await pausa(300);
    const ok = (await ev(() => document.querySelectorAll('.pz-expresion').length)) === 1;
    registrar(`Editor en ${nombre} (${ancho}×${alto}, táctil): inserta una plantilla`, ok, JSON.stringify(caja));
    await foto(`12-entrada-${nombre}`);
  }
} catch (e) {
  registrar('Ejecución', false, e.message);
} finally {
  writeFileSync(join(SALIDA, 'resultados.json'), JSON.stringify({ resultados, errores }, null, 2));
  console.log(`Errores de consola: ${errores.length}`);
  for (const e of errores.slice(0, 10)) console.log(`  · ${String(e).slice(0, 300)}`);
  ws.close();
  chrome.kill();
  await pausa(1500);
  try {
    rmSync(perfil, { recursive: true, force: true });
  } catch {
    console.log(`No se pudo borrar el perfil temporal (Chrome aún lo usa): ${perfil}`);
  }
  process.exitCode = resultados.every((r) => r.ok) ? 0 : 1;
}
