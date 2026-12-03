# 5. Auditoría de la arquitectura implementada (03/12/2026)

Contraste entre el código de `main` (`ee77026`, desplegado el 03/12/2026 a las 00:00 UTC) y el diseño: SDD, ADR, modelo C4, diseño de persistencia y diseño de infraestructura.
- **Método:** lectura del código y consultas al despliegue en modo lectura (`wrangler secret list`, `queues list`, `deployments list`). No se modificó nada.
- **Notación:** «✔» significa implementado y «✘», no implementado. Las rutas son relativas a la raíz del repositorio.

**En resumen:**
- Mentelyx es un monolito modular bien encapsulado.
- Dos Workers se comunican por *service binding*. La API Hono concentra casi todas las funciones de una puerta de entrada.
- **Diseñado pero no construido:**
  - la caché Cache-Aside con Redis;
  - el consumo de Cloudflare Queues;
  - el correo con Resend;
  - M4 y M7, que solo tienen su esquema vacío.
- Redis existe únicamente como contador del límite de consultas del Tutor, y en el despliegue está inactivo: no tiene secretos.

## 1. Puerta de entrada (API Gateway)

No existe un componente dedicado. Sus responsabilidades se reparten en tres capas:

| Responsabilidad | Cloudflare (borde) | Next.js (`mentelyx-web`) | Hono (`mentelyx-api`) |
|---|---|---|---|
| Entrada y TLS | Dominio propio y workers.dev, TLS, DDoS gestionado. Sin reglas WAF ni de límite versionadas | — | Sin URL pública (`workers_dev: false`); solo *service binding* |
| Enrutamiento | — | `frontend/src/app/api/v1/[...ruta]/route.ts`: proxy `/api/v1/*` → `env.API.fetch`, sin lógica de negocio. Valida los segmentos de la ruta | `backend/src/app.ts` monta los siete módulos bajo `/api/v1` |
| Autenticación | — | `frontend/src/middleware.ts`: solo comprueba la presencia de la cookie y redirige; no valida la sesión | Better Auth (M1, sesiones SQL). `exigirActor` (`backend/src/shared/sesion.ts`) en cada controlador |
| CSRF y origen | — | — | `verificarOrigen` (`shared/http.ts`) y token HMAC (`shared/csrf.ts`) en todas las rutas |
| Autorización | — | — | Por caso de uso: un recurso ajeno responde 404 (`exigirPropietario`, `fuentesAutorizadas`) |
| Límite de peticiones | — | — | Login y registro: SQL (`postgres-limite-autenticacion.adapter.ts`), además del límite propio de Better Auth. Tutor: Redis o, si falta, SQL. Cuotas de M5 y presupuesto de IA de M6 |
| Validación | — | — | Zod/OpenAPI por ruta y `ganchoValidacion`. `Idempotency-Key` obligatoria en mutaciones |
| Trazabilidad y errores | — | — | `correlacion()` y `manejarErrores`: un fallo de dependencia responde 503 con `Retry-After` |

**Conclusión:**
- El Worker web actúa como BFF delgado: un solo origen para las cookies y la API privada. Hono es la puerta de entrada efectiva, coherente con ADR-074 y ADR-097.
- Con un único cliente y un único backend, una pasarela adicional (Kong o similar) no se justifica.
- **Brecha:** ningún límite actúa antes del Worker. Una ráfaga contra `/api/v1/*` consume CPU de Workers y conexiones a Neon antes de llegar a los límites SQL. La mitigación natural es una regla de límite en el borde de Cloudflare; se registra, no se implementa.

## 2. Orquestación

- **No hay coordinador central:** ni mediador ni motor de sagas.
  - `backend/src/app.ts` es la raíz de composición. Conecta los módulos mediante puertos, con enlaces tardíos (`enlace.m6`, `enlace.m3`).
  - Cada caso de uso coordina sus pasos y sus compensaciones.
- **Comunicación entre módulos:** llamadas de función síncronas dentro del mismo proceso, a través de puertos.
  - No hay HTTP entre módulos.
  - ESLint (ARQ-01) prohíbe que un módulo importe a otro.
  - El único flujo asíncrono es el outbox de M2 hacia M6 (sección 6).

| Caso de uso que coordina | Módulos y pasos | Compensación |
|---|---|---|
| `crearResponderConsulta` (`tutor-ia-rag/aplicacion/responder-consulta.use-case.ts`) | M1 perfil y edad → límite de tasa → M2 fuentes autorizadas → M5 reserva → recuperación RAG, presupuesto y proveedor → Mongo → M5 confirma → cierre del uso | Si falla antes de guardar, M5 libera y el uso queda FALLIDA o INCIERTA |
| `crearRegistrarFuente` (`cursos-contenidos/aplicacion/espacios.use-cases.ts`) | M5 reserva bytes → R2 → transacción de M2 con outbox → M5 confirma → relay → M6 indexa | Borra el objeto de R2 y M5 libera |
| `crearCasosPreparacionesV1.crear` (M3) | M2 valida la carpeta y las fuentes autorizadas → M3 → M2 asigna a la carpeta | Idempotencia por clave |
| `ElementosPort` de carpetas (M2) | M2 → M6 (títulos de sesiones) y M2 → M3 (títulos de preparaciones) | Solo lectura |
| `EmpezarTema` (frontend) | `POST /espacios` y luego `PUT /carpetas/…` | **Ninguna.** Si la segunda llamada falla, el tema queda fuera de la carpeta |

## 3. Redis y Upstash (ADR-012)

**Qué decide ADR-012:**
- Redis para caché y controles efímeros, con Upstash REST como adaptador de producción.
- Nunca para sesiones ni cuotas autoritativas.
- El estado de la propia ADR dice «contrato y pruebas pendientes».

**Qué hay en el código:**
- **Puerto:** `LimiteTasaPort` (`tutor-ia-rag/dominio/tutor.ts`).
- **Adaptadores** (`tutor-ia-rag/infraestructura/limite-tasa.adapters.ts`):
  - `RedisLimiteTasa`: `fetch` a `/multi-exec` con `INCR` + `EXPIRE`, ventana fija de 60 s. Clave `rl:{entorno}:v1:usr:{HMAC del actor}:tutor.consulta:{ventana}`; límite de 6 consultas por minuto.
  - `SqlLimiteTasa`: cuenta los registros de `ai_usage_records` de los últimos 60 s.
- **Variables:** `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`, opcionales (`backend/src/app.ts`).
- **Selección:** `tutor-ia-rag.module.ts`. Con ambas variables se usa Redis con respaldo SQL; sin ellas, solo SQL.
- `@upstash/redis` solo se usa en la prueba de workerd. El adaptador usa `fetch` directo.

**Qué operaciones usan Redis:**
- **Hoy:** solo el límite de consultas del Tutor.
- **Diseñadas y no implementadas** (persistencia, sección 5):
  - `rl:ip:{ip}:{route}`, resuelto en SQL;
  - `cache:m2:catalog`;
  - `cache:m3:eval_meta`;
  - `lock:worker:idx`.

**Cache-Aside:** no implementado. La sección 9.7 de infraestructura ya lo registra («diseñada, no implementada»). El hallazgo de carga se resolvió con *pooling*.

**Respaldo SQL:**
- Cuenta solo las consultas admitidas.
- Lo que impide que dos consultas simultáneas pasen a la vez es la admisión atómica en `ai_usage_records` y la reserva de M5, no el contador.

**Si Redis falla:**
- Se registra `limite_tasa.redis_no_disponible` y se usa SQL; el límite se mantiene.
- Lo cubren pruebas de `backend/src/tests/mvp-vertical.integration.test.ts`: «la 7.ª consulta → 429» y «Redis caído → respaldo SQL».
- **Desviaciones:**
  - el tiempo de espera es de **1 500 ms**, y el diseño fija 200 ms (infraestructura, sección 5);
  - no hay *circuit breaker*: con Upstash caído, cada consulta paga hasta 1,5 s antes del respaldo.

**Despliegue:** `wrangler secret list --env demostracion` muestra solo `AUTH_SECRET`, `DATABASE_URL` y `MONGODB_URL`. El límite del Tutor funciona solo con SQL.

**Activación posterior:**
1. Crear una base Upstash en una región cercana a Neon y Atlas.
2. Desactivar la evicción, porque son contadores de protección.
3. Copiar la URL REST y el token estándar.
4. Ejecutar `wrangler secret put UPSTASH_REDIS_REST_URL --env demostracion` y lo mismo para `UPSTASH_REDIS_REST_TOKEN`.

Cada `secret put` publica una versión nueva: se hace fuera de la ventana de la demostración, con `wrangler secret delete` como reversión.

## 4. Persistencia políglota

Lo que no está entre paréntesis está implementado (✔). Entre paréntesis va lo diseñado que no existe.

| Módulo | PostgreSQL (esquema propio) | MongoDB | pgvector | Redis | R2 |
|---|---|---|---|---|---|
| M1 | `m1_users`: usuarios, sesiones, cuentas, verificaciones, `auth_rate_limits`, preferencias, perfil académico ✔ | — | — | (`rl:ip` → SQL) | — |
| M2 | `m2_contents`: espacios, contenidos, versiones, vínculos, carpetas, outbox ✔ | (estructura pedagógica, ADR-023) | — | (caché de catálogo) | Texto de las fuentes TXT/MD/PDF en `ARCHIVOS` ✔ |
| M3 | `m3_evaluations`: objetivos, planes, intentos, respuestas, tarjetas ✔ | `question_banks`, versionado ✔ | — | (`eval_meta`) | — |
| M4 | `m4_classes`: solo outbox e inbox vacíos | — | — | — | — |
| M5 | `m5_billing`: planes, límites, saldos, libro de movimientos, outbox ✔ (Drizzle y Kysely) | — | — | Prohibido por diseño | — |
| M6 | `m6_ai_tutor`: índice RAG, fragmentos, presupuestos, uso de IA, inbox ✔ | `tutor_conversaciones`, 90 días con TTL ✔ | `vector(1024)` BGE-M3 con HNSW coseno y `tsvector` GIN ✔ | Límite de tasa ✔ (opcional) | Lectura mediante el puerto de M2 |
| M7 | `m7_advertising`: solo outbox e inbox vacíos | — | — | — | — |

**Dónde se crean los repositorios:**
- La raíz de composición de cada módulo crea sus repositorios concretos: `Postgres*`, `Mongo*` y `R2AlmacenObjetos`.
- `backend/src/worker.ts` crea en cada petición la conexión a Neon (`crearConexionBd`), el cliente Mongo perezoso y R2.

**Quién decide qué base de datos se consulta:**
- Lo decide el diseño, de forma estática: cada módulo es dueño de su almacén y cada puerto tiene un único adaptador en producción.
- No hay enrutamiento de datos en tiempo de ejecución.
- Las únicas alternativas son el límite de tasa (Redis o SQL) y los embeddings (BGE-M3 o búsqueda solo léxica).

## 5. Trazabilidad de las peticiones

**Tramo común a todas las peticiones:**
1. `apiCliente` (`frontend/src/lib/api-cliente.ts`) pide `GET /auth/csrf` si la petición es una mutación.
2. `reenviar` (`frontend/src/app/api/v1/[...ruta]/route.ts`) la pasa a `env.API.fetch`.
3. `worker.fetch` → `crearInfra`.
4. Hono aplica `correlacion`, `verificarOrigen` y `csrf.verificar`, valida con Zod y ejecuta el controlador.

| Petición | Recorrido a partir del tramo común |
|---|---|
| Inicio de sesión | `features/auth/components/formulario-auth.tsx` → `POST /auth/login` → `crearRutasAuth` (`usuarios-admin/presentacion/auth.controller.ts`) → `PostgresLimiteAutenticacion.consumir` (HMAC de correo e IP de `cf-connecting-ip`; si falta, 503) → `BetterAuthAdapter.iniciarSesion` → `auth.api.signInEmail` (scrypt; usuarios, cuentas y sesiones en PostgreSQL) → copia de `Set-Cookie` → respuesta por el proxy, con el mismo origen |
| Consulta al Tutor | `features/estudio/tutor-api.ts` → `POST /tutor-ia/consultas` + `Idempotency-Key` → `tutor.controller.ts` → `crearResponderConsulta`. Pasos: idempotencia en `ai_usage_records` → conversación en Mongo → perfil de M1 y regla de edad → límite de tasa → fuentes de M2 → reserva de M5 → embeddings de Workers AI → RRF en pgvector y texto → presupuesto → admisión → `proveedor.responder` → `agregarIntercambio` en Mongo → M5 confirma → `uso.finalizar` |
| Subida y recuperación de un PDF | **El binario no se sube.** `extraerTextoPdf` (pdf.js en el navegador) → `POST /espacios/{id}/fuentes` con formato `PDF` y el texto → `crearRegistrarFuente` → reserva de M5 → `R2AlmacenObjetos.guardar` → `PostgresEspaciosRepositorio.registrarFuente` (transacción con outbox) → M5 confirma → `publicarPendientes` → `crearIndexarFuente` → `leerContenidoFuente` (R2) → `fragmentar` → BGE-M3 → `indexarUnaVez` (inbox y fragmentos). **Recuperación:** `GET /espacios/{id}` devuelve metadatos y estado de lectura; el contenido solo vuelve como fragmentos del RAG; no hay descarga del original |
| Generación de preguntas | **Sin generación con IA.** El banco se llena a mano: `BancoVacio` (`features/examenes/components/evaluacion-servidor.tsx`) → `agregarPreguntas` → `POST /preparaciones/{id}/preguntas` → validación `mentelyx.pregunta/v1` → `MongoBancosPreguntas.publicar`, que crea una versión nueva. Los ejercicios que el Tutor escribe en la pizarra no pasan al banco de M3 |
| Resolución de una evaluación | `POST /preparaciones/{id}/intentos` (fija la versión del banco) → `PUT /intentos/{id}/respuestas/{p}` → `POST /intentos/{id}/entrega` → `entregar` (`evaluaciones-aprendizaje/aplicacion/preparaciones-v1.use-cases.ts`) → banco por versión en Mongo → `calificar` (dominio, en el servidor) → `PostgresIntentosRepositorio.calificar`. El UPDATE se condiciona a `EN_CURSO`, así que hay una sola calificación aunque lleguen entregas concurrentes |

## 6. Comunicación asíncrona

**Outbox** (`backend/src/shared/bd/relay.ts` y `mensajeria.ts`):
- Reclama cada evento por 60 s con `FOR UPDATE SKIP LOCKED`.
- Reintenta con espera creciente (15 s × 2ⁿ, hasta 1 h) y marca `DEAD` tras 5 intentos.
- El consumidor de M6 es idempotente: inbox por `source` + `eventId` y hash del contenido.
- Se dispara con `waitUntil` al registrar una fuente y con el cron `*/5 * * * *` (`worker.scheduled`).

**Limitaciones del outbox:**
- La entrega es una llamada dentro del proceso, no un mensaje distribuido: es una entrega «al menos una vez» diferida dentro del mismo Worker.
- **Solo se drena el outbox de M2.** M5 escribe `AuditoriaRegistrada` en cada reintegro (`suscripciones-pagos/infraestructura/postgres-resource-ledger.adapter.ts`), pero ningún relay lo publica: esas filas quedan `PENDING`. Ocurre poco, porque solo hay evento en los reintegros.
- Los outbox de M1, M3, M4, M6 y M7 no se usan.
- Los eventos `DEAD` no generan alerta y no hay herramienta para reprocesarlos.

**Cloudflare Queues:**
- `mentelyx-transversal` y `mentelyx-transversal-dlq` existen desde el 03/12/2026 (infraestructura, sección 9.11).
- No tienen bindings, productores ni consumidores. El código no las referencia.

**Consistencia:**
- ACID dentro de PostgreSQL.
- Entre PostgreSQL, Mongo y R2, compensaciones locales, no transacciones distribuidas.
- **No hay conciliación automática:** el cron solo ejecuta el relay de M2. Si falla `confirmarRecursoPlan` después de guardar en Mongo, la reserva queda `PENDIENTE` y el uso de IA `EN_CURSO`. Un reintento con la misma clave recibe `OPERACION_EN_CURSO`, y la corrección depende de una conciliación manual (runbook EQ-21).

## 7. Matriz comparativa

| Componente diseñado | ADR | Implementado | Despliegue (03/12/2026) | Configuración externa pendiente | Evidencia de pruebas |
|---|---|---|---|---|---|
| Puerta de entrada / BFF | 003, 074, 097 | Proxy Next.js y middlewares Hono | ✔ workers.dev. Apex vinculado, con mutaciones bloqueadas hasta publicar `AUTH_ORIGENES` | Publicar la API con el dominio; redirección `www`; *Always Use HTTPS* | Prueba de humo E2E en CI; `flujos-despliegue-e2e.mjs` |
| Autenticación Better Auth | 004, 033, 044 | ✔ | ✔ | — | `autenticacion-segura.integration.test.ts` |
| CSRF y origen | Seguridad, sección 3 | ✔ | ✔ | — | `csrf.unit.test.ts`, `mvp-vertical` |
| Límite de login y registro | Persistencia, sección 5 | SQL (el diseño pedía Redis) | ✔ | Opcional: límite en el borde | `autenticacion-segura` (429) |
| Límite del Tutor con Redis | 012, 054 | ✔ con respaldo SQL | Solo SQL | Base Upstash y dos secretos | `mvp-vertical` (Redis y Redis caído), `tests-workers/redis.test.ts` |
| Caché Cache-Aside | 012 | ✘ | — | — | Medición de caché local (sin Redis) |
| PostgreSQL por módulo | 006, 023 | ✔ 7 esquemas, migraciones 0000–0009 | ✔ Neon `development` | — | MIG-04 en CI, integración |
| MongoDB | 023 | Conversaciones y bancos ✔; estructura de M2 ✘ | ✔ Atlas | Índices con `backend/scripts/preparar-mongo.mjs` | `mvp-vertical`, `preparacion.integration` |
| pgvector y RAG híbrido | 019, 076 | ✔ | ✔ BGE-M3 en Workers AI | — | `mvp-vertical` (RAG y degradación) |
| R2 | 009 | ✔ (solo texto) | ✔ `mentelyx-archivos` | — | `mvp-vertical` (Miniflare) |
| Outbox e inbox | 017; persistencia, sección 7.7 | ✔ solo M2; M5 sin relay | ✔ con cron | — | `mvp-vertical` (outbox → inbox) |
| Queues y DLQ | 008, 042 | ✘ | Colas creadas, sin bindings | Bindings y consumidor, con el código | — |
| Proveedores de IA | 094, 056 | ✔ Workers AI, NVIDIA, simulado | ✔ Workers AI | — | `tutor.unit`, `nvidia.unit` |
| Correo transaccional | 096 | ✘ | — | DNS de Resend y secreto, con el código | — |
| Pagos, M4 y M7 | 082, 093 | ✘ (pospuestos) | — | No activar | — |

## 8. Diagramas de lo implementado

```mermaid
flowchart LR
  U[Navegador] -->|HTTPS| E[Cloudflare: dominio, TLS, DDoS]
  E --> W["mentelyx-web (OpenNext)<br/>páginas SSR/SSG + proxy /api/v1"]
  W -->|service binding API| A["mentelyx-api (Hono)<br/>correlación → origen → CSRF → Zod → módulos"]
  A --> PG[(Neon PostgreSQL<br/>7 esquemas + pgvector)]
  A --> MG[(MongoDB Atlas<br/>conversaciones, bancos)]
  A --> R2[(R2 ARCHIVOS<br/>texto de fuentes)]
  A --> AI[Workers AI<br/>Gemma 4 + BGE-M3]
  A -. opcional, inactivo .-> RD[(Upstash Redis<br/>solo límite del Tutor)]
  CR[Cron */5] --> A
  W --> C2[(R2 caché OpenNext)]
  Q[(Queues mentelyx-transversal + DLQ<br/>creadas, sin uso)]
```

```mermaid
flowchart TB
  M1[M1 Usuarios] -->|resolverActor, perfilAcademico| M2 & M3 & M5 & M6
  M5[M5 Recursos de plan] -->|reservar, confirmar, liberar| M2 & M6
  M2[M2 Contenidos] -->|fuentesAutorizadas, leerContenido| M6[M6 Tutor IA]
  M2 -->|fuentesAutorizadas, carpetas| M3[M3 Evaluaciones]
  M6 -->|resumenSesiones, estadoLectura| M2
  M3 -->|resumenPreparaciones| M2
  M2 -. outbox FuenteRegistrada → relay → inbox .-> M6
  M4[M4 vacío] ~~~ M7[M7 vacío]
```

```mermaid
sequenceDiagram
  participant N as Proxy Next.js
  participant H as Hono M6
  participant M1 as M1
  participant M2 as M2
  participant M5 as M5
  participant PG as PostgreSQL (uso, pgvector)
  participant MG as MongoDB
  participant IA as Workers AI
  N->>H: POST /tutor-ia/consultas (Idempotency-Key)
  H->>PG: ¿operationKey previa?
  H->>MG: conversación propia
  H->>M1: perfil (edad y nivel)
  H->>H: límite (Redis → SQL)
  H->>M2: fuentes autorizadas
  H->>M5: reservar
  H->>IA: embeddings + RRF en PostgreSQL
  H->>PG: admitir (EN_CURSO)
  H->>IA: responder
  H->>MG: guardar intercambio
  H->>M5: confirmar
  H->>PG: finalizar uso
```

## 9. Decisiones pendientes (después del 04/12/2026, sin cambio de arquitectura)

1. Un relay para el outbox de M5, o dejar de escribir en él.
2. Tiempo de espera de Redis de 200 ms, como fija el diseño, y un *circuit breaker* sencillo.
3. Una tarea programada de conciliación para las reservas `PENDIENTE` y los usos `EN_CURSO` o `INCIERTA`.
4. Una regla de límite en el borde para `/api/v1/auth/*`.
5. Activar Upstash, el productor y consumidor de Queues y Resend, cada uno con su código, sus pruebas y una publicación aparte.

No se proponen microservicios, Kubernetes ni otra pasarela: ninguna medición actual los justifica (ADR-001 y ADR-017).
