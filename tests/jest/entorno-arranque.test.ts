import { evaluarContenedor, evaluarDocker, evaluarMigraciones, evaluarPuerto, evaluarSecreto, evaluarSondeoAuth, informe } from '../../scripts/entorno/reglas.mjs';

/**
 * Regresión del arranque local (registro de continuidad, sección 28). El defecto: `levantar-local.sh` solo comprobaba
 * `/salud`, que no toca las bases, y aceptaba cualquier proceso en 8787/8788. Anunciaba «listo» con PostgreSQL caído o
 * con servidores ajenos, y luego fallaban el registro y el inicio de sesión. Cada regla debe decir qué falta y cómo.
 */
describe('Arranque local · comprobación previa', () => {
  it('Docker cerrado: lo dice y propone abrir Docker Desktop', () => {
    expect(evaluarDocker(false)).toMatchObject({ ok: false, arreglo: expect.stringContaining('Docker Desktop') });
    expect(evaluarDocker(true).ok).toBe(true);
  });

  it('contenedores: inexistente → compose up; detenido → docker start; unhealthy → logs', () => {
    expect(evaluarContenedor('mentelyx-postgres-1', null)).toMatchObject({ ok: false, arreglo: 'docker compose up -d' });
    expect(evaluarContenedor('mentelyx-postgres-1', 'exited ')).toMatchObject({ ok: false, arreglo: 'docker start mentelyx-postgres-1' });
    expect(evaluarContenedor('mentelyx-mongo-1', 'running unhealthy').arreglo).toContain('docker logs');
    expect(evaluarContenedor('mentelyx-redis-1', 'running healthy').ok).toBe(true);
    expect(evaluarContenedor('mentelyx-redis-http-1', 'running ').ok).toBe(true);
    // Nunca propone borrar volúmenes: advierte expresamente de no hacerlo.
    expect(evaluarContenedor('mentelyx-build', null).arreglo).toContain('no uses docker compose down -v');
  });

  it('un proceso del host en 8787/8788 con el contenedor detenido es un fallo (respondería algo que no es Mentelyx)', () => {
    expect(evaluarPuerto(8787, true, false)).toMatchObject({ ok: false, arreglo: expect.stringContaining('netstat -ano | findstr :8787') });
    expect(evaluarPuerto(8788, true, true).ok).toBe(true);
    expect(evaluarPuerto(8788, false, false).ok).toBe(true);
  });

  it('AUTH_SECRET: ausente, marcador de ejemplo o corto → fallo; el informe nunca contiene el valor', () => {
    expect(evaluarSecreto(0, false).ok).toBe(false);
    expect(evaluarSecreto(52, true).que).toContain('marcador');
    expect(evaluarSecreto(12, false).que).toContain('mínimo 32');
    expect(evaluarSecreto(44, false)).toMatchObject({ ok: true, que: 'AUTH_SECRET definido (valor no mostrado)' });
  });

  it('migraciones: sin tabla o pendientes → db:migrate solo contra el PostgreSQL local', () => {
    expect(evaluarMigraciones(8, null)).toMatchObject({ ok: false, arreglo: expect.stringContaining('127.0.0.1:55432') });
    expect(evaluarMigraciones(8, 7).que).toBe('Faltan migraciones: 7 de 8 aplicadas');
    expect(evaluarMigraciones(8, 9).ok).toBe(false);
    expect(evaluarMigraciones(8, 8).ok).toBe(true);
  });
});

describe('Arranque local · comprobación final de la autenticación', () => {
  it('solo 401 (credenciales ficticias rechazadas por Better Auth tras consultar PostgreSQL) cuenta como listo', () => {
    expect(evaluarSondeoAuth(401, 'NO_AUTENTICADO').ok).toBe(true);
    expect(evaluarSondeoAuth(200, null).ok).toBe(false);
  });

  it('cada fallo real observado se explica: bases caídas (503), CSRF/origen (403), web sin API (404), sin respuesta', () => {
    expect(evaluarSondeoAuth(503, 'SERVICIO_NO_DISPONIBLE').que).toContain('no llega a sus bases');
    expect(evaluarSondeoAuth(500, null).ok).toBe(false);
    expect(evaluarSondeoAuth(403, 'NO_AUTORIZADO').arreglo).toContain('AUTH_ORIGENES');
    expect(evaluarSondeoAuth(404, null).arreglo).toContain('next dev');
    expect(evaluarSondeoAuth(0, null).que).toContain('sin respuesta');
  });

  it('el informe marca FALTA con su arreglo y no da el entorno por listo', () => {
    const r = informe('Comprobación previa', [evaluarDocker(true), evaluarMigraciones(8, 7)]);
    expect(r.ok).toBe(false);
    expect(r.texto).toContain('FALTA Faltan migraciones: 7 de 8 aplicadas');
    expect(r.texto).toContain('→ corepack pnpm db:migrate');
    expect(r.texto).toContain('Mentelyx NO está listo');
    expect(informe('Final', [evaluarSondeoAuth(401, null)]).ok).toBe(true);
  });
});
