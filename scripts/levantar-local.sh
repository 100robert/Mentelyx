#!/usr/bin/env bash
# Levanta Mentelyx en local (Docker Desktop encendido): bases de datos, API (8787) y web (8788).
# Uso, desde la raíz del repositorio en Git Bash:  bash scripts/levantar-local.sh
# Usa la última compilación que hay dentro del contenedor mentelyx-build; no compila ni toca la nube.
set -u
export MSYS_NO_PATHCONV=1

echo "1/3 Encendiendo contenedores…"
# Si algo no arranca (Docker cerrado, contenedor inexistente, puerto ocupado), la comprobación previa dice qué y cómo.
docker start mentelyx-postgres-1 mentelyx-mongo-1 mentelyx-redis-1 mentelyx-redis-http-1 mentelyx-neon-wsproxy-1 mentelyx-build >/dev/null 2>&1
for _ in $(seq 1 30); do
  [ "$(docker ps --filter name=mentelyx-postgres-1 --format '{{.Status}}' 2>/dev/null | grep -c healthy)" = "1" ] && break
  docker info >/dev/null 2>&1 || break
  sleep 2
done
# Docker, cada servicio, puertos 8787/8788, AUTH_SECRET y migraciones. Antes solo se miraba /salud, que no toca las
# bases: el arranque podía anunciar «listo» y luego fallar el registro y el inicio de sesión.
node scripts/verificar-entorno.mjs previo || exit 1

responde() { [ "$(curl -s -o /dev/null -w '%{http_code}' "$1" 2>/dev/null)" = "200" ]; }

# Modelo del Tutor. Con backend/.secretos/neon-nvidia.env (fuera de Git) responde un modelo real de NVIDIA (ADR-094); sin
# ese archivo, o con  IA=simulado bash scripts/levantar-local.sh , responde el simulado de la demostración.
# La llave pasa al proceso de la API solo por su entorno (docker exec -e): no se imprime, no va en la línea de órdenes
# ni se escribe en disco, dentro o fuera del contenedor. Con --env-file, wrangler lee AUTH_SECRET de .dev.vars del
# contenedor y, con CLOUDFLARE_INCLUDE_PROCESS_ENV, la llave del entorno del proceso.
SECRETO_IA=backend/.secretos/neon-nvidia.env
IA_ENTORNO=""
IA_VARS=""
TUTOR="simulado (respuestas de demostración, sin modelo)"
if [ "${IA:-auto}" != "simulado" ] && [ -f "$SECRETO_IA" ] && grep -q '^NVIDIA_API_KEY=.' "$SECRETO_IA"; then
  NVIDIA_API_KEY="$(sed -n 's/^NVIDIA_API_KEY=//p' "$SECRETO_IA" | head -1 | tr -d "\r\"'")"
  export NVIDIA_API_KEY
  IA_ENTORNO="-e NVIDIA_API_KEY -e CLOUDFLARE_INCLUDE_PROCESS_ENV=true"
  MODELO_IA="${NVIDIA_MODELO:-nvidia/nemotron-3.5-lightning-30b-a3b}"
  IA_VARS="--env-file .dev.vars --var IA_PROVEEDOR:nvidia --var NVIDIA_MODELO:$MODELO_IA --var IA_RUTA_TECNICA:respaldo-general"
  TUTOR="modelo real de NVIDIA ($MODELO_IA)"
fi

echo "2/3 API en http://localhost:8787 (Tutor: $TUTOR)…"
if ! responde http://127.0.0.1:8787/api/v1/salud; then
  # shellcheck disable=SC2086 # IA_ENTORNO son opciones separadas a propósito.
  docker exec -d $IA_ENTORNO mentelyx-build sh -c "cd /app/backend && corepack pnpm exec wrangler dev --port 8787 --ip 0.0.0.0 $IA_VARS --var DATABASE_URL:postgres://mentelyx:mentelyx_local@postgres:5432/mentelyx --var NEON_WS_PROXY:neon-wsproxy:80 --var MONGODB_URL:mongodb://mongo:27017 --var AUTH_URL:http://localhost:8788 --var UPSTASH_REDIS_REST_URL:http://redis-http:80 --var UPSTASH_REDIS_REST_TOKEN:token_local_mentelyx > /tmp/api.log 2>&1"
  for _ in $(seq 1 60); do responde http://127.0.0.1:8787/api/v1/salud && break; sleep 3; done
else
  echo "   La API ya estaba en marcha: para cambiar de modelo, reinicia con  docker restart mentelyx-build  y repite."
fi
unset NVIDIA_API_KEY

echo "3/3 Web en http://localhost:8788…"
if ! responde http://127.0.0.1:8788/; then
  docker exec -d mentelyx-build sh -c 'cd /app/frontend && corepack pnpm exec opennextjs-cloudflare populateCache local > /tmp/cache.log 2>&1; corepack pnpm exec wrangler dev --port 8788 --ip 0.0.0.0 --local-upstream localhost:8788 > /tmp/web.log 2>&1'
  for _ in $(seq 1 60); do responde http://127.0.0.1:8788/ && break; sleep 3; done
fi

# El frontend puede responder antes de enlazar el service binding con la API: se espera a /api/v1 por la web y se
# precalientan las páginas principales (la primera compilación de wrangler dev tarda varios segundos).
for _ in $(seq 1 40); do responde http://127.0.0.1:8788/api/v1/salud && break; sleep 3; done
for ruta in / /auth/ingresar /planes; do curl -s -o /dev/null "http://127.0.0.1:8788$ruta"; done

# Además de /salud, un inicio de sesión ficticio debe llegar a PostgreSQL (401), no fallar (5xx) ni quedarse en la web.
if responde http://127.0.0.1:8788/ && responde http://127.0.0.1:8787/api/v1/salud && responde http://127.0.0.1:8788/api/v1/salud \
  && node scripts/verificar-entorno.mjs final; then
  cat <<'RUTAS'

Mentelyx está listo:
  Inicio (landing) ........ http://localhost:8788/
  Crear cuenta ............ http://localhost:8788/auth/registro    (alias /registro)
  Ingresar ................ http://localhost:8788/auth/ingresar    (alias /login)
  Inicio personal ......... http://localhost:8788/inicio           (alias /dashboard; requiere sesión)
  Temas ................... http://localhost:8788/espacios
  Experiencias ............ http://localhost:8788/aprendizaje/experiencias
  Sesiones ................ http://localhost:8788/tutor
  Planes .................. http://localhost:8788/planes
  Biblioteca pública ...... http://localhost:8788/biblioteca
RUTAS
  echo "  Tutor ................... $TUTOR"
else
  echo "Algo no respondió. Revisa los registros: docker exec mentelyx-build sh -c 'tail -20 /tmp/api.log /tmp/web.log'"
  exit 1
fi
