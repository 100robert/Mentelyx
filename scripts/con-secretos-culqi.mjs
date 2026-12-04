#!/usr/bin/env node
// Ejecuta un comando con las llaves TEST de Culqi cargadas SOLO en su entorno (ADR-098). Lee
// backend/.secretos/culqui.env (fuera de Git), igual que scripts/preparar-perfil-externo.mjs, pero no escribe copias:
// los secretos viven solo en la memoria del proceso hijo. NUNCA imprime valores.
// Salvaguardas: solo se cargan PAGOS_MODO y CULQI_*; se rechaza cualquier llave que no sea de prueba; se quita
// DATABASE_URL heredada para que las pruebas usen el PostgreSQL local de Docker (nunca Neon).
// Uso: node scripts/con-secretos-culqi.mjs npx vitest run --project integracion <archivo>
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const PERMITIDAS = new Set(['PAGOS_MODO', 'CULQI_LLAVE_PUBLICA', 'CULQI_LLAVE_SECRETA', 'CULQI_WEBHOOK_USUARIO', 'CULQI_WEBHOOK_CLAVE']);

const variables = Object.fromEntries(
  readFileSync(raiz + 'backend/.secretos/culqui.env', 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_][A-Z0-9_]*\s*=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')])
    .filter(([k]) => PERMITIDAS.has(k)),
);

if (variables.PAGOS_MODO !== 'test') throw new Error('culqui.env: PAGOS_MODO debe ser «test».');
if (!/^pk_test_/.test(variables.CULQI_LLAVE_PUBLICA ?? '') || !/^sk_test_/.test(variables.CULQI_LLAVE_SECRETA ?? '')) {
  throw new Error('culqui.env: se requieren llaves de PRUEBA (pk_test_/sk_test_). No se ejecuta nada.');
}
const [comando, ...args] = process.argv.slice(2);
if (!comando) throw new Error('Falta el comando a ejecutar.');

const entorno = { ...process.env, ...variables };
delete entorno.DATABASE_URL;
console.error(`[con-secretos-culqi] variables cargadas: ${Object.keys(variables).join(', ')} (valores ocultos)`);
const r = spawnSync(comando, args, { stdio: 'inherit', env: entorno, cwd: raiz, shell: process.platform === 'win32' });
process.exit(r.status ?? 1);
