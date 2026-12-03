# Guion de la demostración académica de Mentelyx V1

**Fechas:** 04/12/2026 y una segunda presentación unas dos semanas después.

**Entorno:** `https://mentelyx-web.roberamqui.workers.dev`. El dominio `https://mentelyx.org.pe` (ADR-097) se usa solo si antes de la presentación pasa las mismas pruebas de la sección 1; workers.dev sigue como respaldo.
- Cloudflare Workers;
- Neon `development`;
- MongoDB Atlas;
- R2;
- Workers AI con Gemma 4.

**Datos:** solo cuentas y contenidos ficticios (`@ejemplo.test`). No se muestran menores reales ni datos personales.

Este guion solo muestra lo **implementado y verificado** en el despliegue. Lo que no está terminado se nombra como pendiente y no se muestra como disponible. Esto sigue la regla de ADR-093.

## 1. Preparación (el día anterior y una hora antes)

1. **Comprobar el entorno:**
   ```
   node scripts/humo-e2e.mjs https://mentelyx-web.roberamqui.workers.dev
   node scripts/flujos-despliegue-e2e.mjs https://mentelyx-web.roberamqui.workers.dev --sin-ia
   ```
   Ambos deben terminar en `OK`. `--sin-ia` evita gastar consultas del Tutor.
2. **Datos de la cuenta de demostración** (idempotente; no duplica):
   ```
   node --env-file=backend/.secretos/demo-online.env scripts/sembrar-demo.mjs https://mentelyx-web.roberamqui.workers.dev
   node --env-file=backend/.secretos/demo-online.env scripts/flujos-v1-e2e.mjs https://mentelyx-web.roberamqui.workers.dev
   ```
   - **Cuentas:** `demo.ana@ejemplo.test` (principal) y `demo.beto@ejemplo.test` (aislamiento).
   - **Contraseña:** privada, en `backend/.secretos/demo-online.env`, que no se versiona.
   - **Contraseñas públicas del repositorio:** ya no abren estas cuentas (verificado el 02/12/2026).
3. **Cuota del Tutor:** el plan Gratuito tiene **15 consultas técnicas** al mes (matemáticas, ejercicios) y 60 generales.
   - Ensaya con cuentas sintéticas nuevas, no con `demo.ana`.
   - No se amplía la cuota: la restricción vigente es no habilitar servicios premium.
4. **Navegador:** ventana nueva, zoom 100 %, sesión de `demo.ana` iniciada antes de empezar. Para el móvil, abre la misma URL.

## 2. Recorrido (unos 15 minutos)

| # | Qué mostrar | Dónde | Qué decir | Respaldo si algo falla |
|---|---|---|---|---|
| 1 | Portada y propuesta | `/` | Aprendizaje y preparación de exámenes (alcance V1) | — |
| 2 | Registro en tres pasos con perfil académico | `/auth/registro`, con una cuenta nueva `@ejemplo.test` y **mayor de edad** | El nivel educativo adapta el Tutor. Los menores solo usan proveedores sin retención de datos (ADR-095). El consentimiento parental está pendiente | Usar `demo.ana` |
| 3 | Pregunta libre y pizarra | `/inicio`: «¿Cómo se calcula la derivada de x al cuadrado?», luego **Enviar** | Workers AI responde en la pizarra con fórmulas. La respuesta queda guardada y rotulada con el modelo («Respondió: Gemma 4 26B A4B · Workers AI») | La respuesta tarda **entre 10 y 25 s**; mientras tanto, explica la pizarra. Si falla, abre una sesión ya guardada desde el Historial |
| 4 | Historial y carpetas por asignatura | `/aprendizaje` | Conversaciones por asignatura, con pizarra numérica o de texto | — |
| 5 | Tema con fuente propia y citas | Tema «Derivadas» (carpeta «Cálculo»): pregunta sobre los apuntes | Respuesta fundamentada en la fuente del usuario, con la cita. La fuente está en R2 y su índice en PostgreSQL con pgvector | — |
| 6 | Experiencias interactivas | `/aprendizaje/experiencias`: derivada interactiva, documento PDF, motor 3D, obra de Hokusai | Visualización 3D, visor de documentos y lienzo multidisciplinar | Funcionan sin IA |
| 7 | Preparación de examen | `/examenes`: «Parcial de Cálculo I» (carpeta «Ciclo 2026-II») | Temario, plan, banco de 12 preguntas validado en el servidor, simulacro con la hora del servidor, resultados por tema y tarjetas | — |
| 8 | Configuración y privacidad | `/configuracion` | Perfil académico editable, preferencias, sesiones activas y cierre remoto | — |
| 9 | Móvil | La misma URL en el teléfono | Diseño adaptable. En la revisión del 02/12/2026, Exámenes y Sesiones no mostraron errores de consola | — |
| 10 | Arquitectura y seguridad | Diapositiva | Monolito modular en Workers. La API no tiene URL pública (*service binding*). Secretos cifrados, cookies `__Host-`/`__Secure-`, CSRF, CSP y límite de intentos (429 a los 30) | Evidencia: `docs/05-evaluacion-arquitectonica/evidencias/despliegue/` |

## 3. Qué no mostrar como disponible

- **No se mostrará** porque está pendiente o pospuesto:
  - guardar los trazos dibujados en la pizarra;
  - la pantalla de diagnóstico;
  - recuperar la contraseña y verificar el correo;
  - eliminar la cuenta;
  - el consentimiento parental;
  - pagos;
  - video (Bunny Stream);
  - clases en vivo (RealtimeKit);
  - Studio y funciones docentes.
- **Integraciones externas:** la evaluación está en la sección 9.9 de [infraestructura](../../02-arquitectura-software/infraestructura-escalabilidad-y-recuperacion.md).

## 4. Evidencia medida (02/12/2026, sobre el despliegue)

| Prueba | Resultado | Tiempos |
|---|---|---|
| `humo-e2e.mjs` | 16/16 OK | Tutor con citas: 9,2 s |
| `flujos-despliegue-e2e.mjs --limite-tasa` | 22/22 OK | Mediana 1,6 s; p90 12,0 s; máximo 23,8 s (Tutor) |
| `flujos-v1-e2e.mjs` con la cuenta de demostración | 9/9 OK | — |

- Resultados de `flujos-despliegue-e2e.mjs`: `docs/05-evaluacion-arquitectonica/evidencias/despliegue/flujos-despliegue-2026-12-02.json`.
- Son mediciones de una sola ejecución desde el equipo de desarrollo, no una prueba de carga. No acreditan por sí solas los umbrales de los atributos de calidad (EQ).
