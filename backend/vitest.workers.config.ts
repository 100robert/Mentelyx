import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// PR-INF-01 (parte local): el Worker real (src/worker.ts, wrangler.jsonc) se ejecuta en workerd mediante Miniflare.
// Usa el PostgreSQL de Docker Compose a través del wsproxy de Neon. Sin cuenta de Cloudflare ni credenciales reales.
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        // Solo pruebas: Miniflare descarta mensajes de colas sin consumidor local. Captura la DLQ para verificarla.
        serviceBindings: { DLQ_OBSERVADOR: 'dlq-observador' },
        workers: [{
          name: 'dlq-observador',
          compatibilityDate: '2026-11-20',
          modules: true,
          script: `const recibidos = []; export default {
            async queue(batch) { for (const m of batch.messages) { recibidos.push(m.body); m.ack(); } },
            async fetch() { return Response.json(recibidos); }
          };`,
          queueConsumers: { 'mentelyx-transversal-dlq': { maxBatchSize: 1, maxBatchTimeout: 0 } },
        }],
        bindings: {
          ENTORNO: 'ci',
          AUTH_URL: 'http://localhost',
          AUTH_SECRET: 'secreto-solo-para-pruebas-en-workerd-0123456789',
        },
      },
    }),
  ],
  test: {
    name: 'workers',
    include: ['tests-workers/**/*.test.ts'],
    testTimeout: 60_000,
    // Los registros del Worker (consumidor de Queues de Miniflare, waitUntil) pueden llegar tras el último test: sin
    // interceptar la consola, salen directo y no quedan como RPC pendiente al cerrar el entorno (EnvironmentTeardownError).
    disableConsoleIntercept: true,
  },
});
