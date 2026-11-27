// Reglas puras de la comprobación del entorno local (scripts/verificar-entorno.mjs). Sin E/S: cada función recibe lo
// observado y devuelve { ok, que, arreglo }. Así el arranque explica qué falta y con qué comando se arregla, y las
// reglas se prueban en tests/jest/entorno-arranque.test.ts.

/** Servicios de docker-compose.yml que la API necesita, más el contenedor que compila y sirve la API y la web. */
export const CONTENEDORES = ['mentelyx-postgres-1', 'mentelyx-mongo-1', 'mentelyx-redis-1', 'mentelyx-redis-http-1', 'mentelyx-neon-wsproxy-1'];
export const CONTENEDOR_BUILD = 'mentelyx-build';
export const PUERTOS = [8787, 8788];

const bien = (que) => ({ ok: true, que, arreglo: null });
const mal = (que, arreglo) => ({ ok: false, que, arreglo });

/** `docker info` respondió o no. */
export function evaluarDocker(disponible) {
  return disponible ? bien('Docker Desktop en marcha') : mal('Docker no responde', 'Abre Docker Desktop y espera a que diga «Engine running»; después repite: bash scripts/levantar-local.sh');
}

/**
 * Estado de un contenedor según `docker inspect -f '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}'`.
 * `null` = no existe.
 */
export function evaluarContenedor(nombre, estado) {
  if (estado === null) {
    return nombre === CONTENEDOR_BUILD
      ? mal(`${nombre} no existe`, 'Recrea el contenedor de compilación (node:24.15.0-bookworm-slim, repositorio en /app, puertos 127.0.0.1:8787-8788) o arranca la API y la web en el host; no uses docker compose down -v')
      : mal(`${nombre} no existe`, 'docker compose up -d');
  }
  const [estadoBase, salud] = estado.trim().split(/\s+/);
  if (estadoBase !== 'running') return mal(`${nombre} está «${estadoBase}»`, `docker start ${nombre}`);
  if (salud && salud !== 'healthy') return mal(`${nombre} está en marcha pero «${salud}»`, `docker logs --tail 30 ${nombre}`);
  return bien(`${nombre} en marcha${salud ? ' (healthy)' : ''}`);
}

/**
 * Un puerto de la app (8787 u 8788) ocupado por otro proceso mientras el contenedor de compilación no corre impide
 * publicarlo; el arranque respondería con ese proceso ajeno y no con Mentelyx.
 */
export function evaluarPuerto(puerto, ocupado, contenedorBuildActivo) {
  if (contenedorBuildActivo || !ocupado) return bien(`Puerto ${puerto} disponible para ${CONTENEDOR_BUILD}`);
  return mal(
    `El puerto ${puerto} lo ocupa otro proceso (p. ej. wrangler dev o next dev del host), así que ${CONTENEDOR_BUILD} no puede publicarlo`,
    `Cierra ese proceso (localízalo con: netstat -ano | findstr :${puerto}) y repite: bash scripts/levantar-local.sh`,
  );
}

/** AUTH_SECRET del .dev.vars del contenedor: solo se reciben su longitud y si es el marcador de ejemplo, nunca el valor. */
export function evaluarSecreto(longitud, esMarcador) {
  const arreglo = `docker exec ${CONTENEDOR_BUILD} sh -c 'cd /app/backend && node -e "console.log(\\"AUTH_SECRET=\\"+require(\\"crypto\\").randomBytes(32).toString(\\"base64\\"))" > .dev.vars'`;
  if (!longitud) return mal('Falta AUTH_SECRET en /app/backend/.dev.vars del contenedor', arreglo);
  if (esMarcador) return mal('AUTH_SECRET sigue siendo el marcador de .dev.vars.example', arreglo);
  if (longitud < 32) return mal(`AUTH_SECRET es demasiado corto (${longitud} caracteres; mínimo 32)`, arreglo);
  return bien('AUTH_SECRET definido (valor no mostrado)');
}

/** Migraciones de Drizzle: archivos .sql del repositorio frente a filas de drizzle.__drizzle_migrations (`null` = sin tabla). */
export function evaluarMigraciones(archivos, aplicadas) {
  const arreglo = 'corepack pnpm db:migrate   (solo contra el PostgreSQL local 127.0.0.1:55432)';
  if (aplicadas === null) return mal('La base local no tiene migraciones aplicadas', arreglo);
  if (aplicadas < archivos) return mal(`Faltan migraciones: ${aplicadas} de ${archivos} aplicadas`, arreglo);
  if (aplicadas > archivos) return mal(`La base tiene ${aplicadas} migraciones y el repositorio ${archivos}: el código está desactualizado`, 'git pull (o revisa la rama) antes de arrancar');
  return bien(`Migraciones al día (${aplicadas}/${archivos})`);
}

/**
 * Sondeo final: inicio de sesión con una cuenta ficticia inexistente a través de la web. 401 demuestra que la cadena
 * web → service binding → API → Better Auth → PostgreSQL funciona (credenciales rechazadas, no un fallo).
 */
export function evaluarSondeoAuth(estado, codigo) {
  if (estado === 401) return bien('Autenticación operativa de extremo a extremo (web → API → PostgreSQL)');
  if (estado === 403) return mal(`El inicio de sesión fue rechazado por CSRF u origen (${codigo ?? '403'})`, 'Abre Mentelyx en http://localhost:8788 (AUTH_URL) y revisa AUTH_URL y AUTH_ORIGENES en backend/wrangler.jsonc');
  if (estado === 404) return mal('La web no enruta /api/v1 hacia la API', 'Usa el Worker de la web (wrangler dev en 8788), no next dev, o arranca la API con wrangler dev en el mismo equipo');
  if (estado === 503 || estado === 500) return mal(`La API no llega a sus bases de datos (${estado}${codigo ? ` ${codigo}` : ''})`, `docker exec ${CONTENEDOR_BUILD} sh -c 'tail -30 /tmp/api.log'`);
  return mal(`La autenticación no respondió como se esperaba (HTTP ${estado || 'sin respuesta'})`, `docker exec ${CONTENEDOR_BUILD} sh -c 'tail -20 /tmp/api.log /tmp/web.log'`);
}

/** Texto del informe y si todo está bien. */
export function informe(titulo, resultados) {
  const lineas = [titulo];
  for (const r of resultados) {
    lineas.push(`  ${r.ok ? 'OK ' : 'FALTA'} ${r.que}`);
    if (!r.ok) lineas.push(`        → ${r.arreglo}`);
  }
  const ok = resultados.every((r) => r.ok);
  if (!ok) lineas.push('', 'Mentelyx NO está listo: corrige lo marcado con FALTA y vuelve a ejecutar bash scripts/levantar-local.sh');
  return { ok, texto: lineas.join('\n') };
}
