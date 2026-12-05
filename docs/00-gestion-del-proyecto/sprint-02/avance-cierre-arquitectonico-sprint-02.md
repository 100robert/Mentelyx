# Reanudación y cierre de datos, seguridad e infraestructura

> **Fecha:** 17/11/2026 · **Responsable:** Codex · **Alcance:** primer prompt interrumpido; diseño documental, sin implementación, contratación, commits ni SDD consolidado.

## 1. Punto recuperado y conservación

Se recuperó el prompt y la ejecución `01a1ea1c-beb9-7972-ad61-72a0139348ae` del 17/11/2026. Terminó con `usage_limit_exceeded` durante la investigación oficial posterior a la lectura documental. El registro contiene lecturas, inspecciones y consultas web, **sin llamadas de escritura**. Por tanto, no hay archivos editados atribuibles a esa ejecución. Se reutiliza la base documental existente, no se reinicia su elaboración.

Estado Git al reanudar, sobre `3e136b2`: modificaciones en `.gitignore`, API v2.0, interfaces v2.0 y C4 nivel 4; sin seguimiento `.agents/`, `.claude/`, `.codex/`, siete documentos especializados, fuentes y exportaciones C4 nivel 4 y `mentelyx-ai-setup-README.md`. Se conserva ese trabajo. Git no acredita por sí solo su autoría. Persistencia v1.0 estaba sin modificaciones y contenía ER, catálogos y ejemplos, pero no dimensionamiento ni contratos físicos completos.

Las instrucciones actuales sustituyen la lectura integral del primer prompt por búsquedas dirigidas. No se ejecutan subagentes ni tareas en paralelo. Las cuatro skills locales se aplican por área. Se tomaron huellas SHA-256 iniciales en un archivo temporal para comprobar la conservación de los archivos ajenos al alcance.

## 2. Control de avance

| Tarea | Estado | Evidencia / siguiente punto |
|---|---|---|
| Recuperar interrupción y revisar Git | Completada | sección 1; inventario Markdown y diff inicial revisados |
| Auditoría de brechas y solicitudes | Completada (verificada por Claude Code) | Contrato de coordinación, secciones 2–3 |
| Caracterización y dimensionamiento | Completada (verificada) | Persistencia v2.0, sección 6; cálculos H0–H2 recomprobados |
| Modelo SQL/NoSQL y recuperación | Completada (verificada) | Persistencia v2.0, secciones 7–11 |
| Seguridad y autenticación | Completada (verificada) | `02-arquitectura-software/seguridad-y-autenticacion.md` |
| Despliegue, caché, escalabilidad y resiliencia | Completada (verificada) | `02-arquitectura-software/infraestructura-escalabilidad-y-recuperacion.md` |
| Consolidar ADR y contrato de coordinación | Completada (verificada) | ADR, secciones 8–9; contrato de coordinación v1.0 |
| Sincronizar CO-01–CO-10 en archivos de Claude | Interrumpida por cuota; continúa Claude Code | Sección 5 de este registro |
| Validaciones documentales y conservación | Continúa Claude Code | Sección 5 de este registro |

## 3. Matriz de auditoría inicial

| Documento / sección | Contenido existente | Problema | Acción / responsable | Prioridad |
|---|---|---|---|---|
| Persistencia secciones 2–5 | ER conceptual, inventario SQL, dos ejemplos Mongo, cuatro claves Redis | Definición parcial; falta dimensionamiento, tipos y consistencia entre almacenes | Codex: completar el mismo documento | Alta |
| API v2.0 secciones 2.8 y 4–9 | Contratos, DTO, SSE, trabajos, errores y pruebas previstas | Suficiente como diseño funcional; requiere precisar atomicidad y persistencia | Codex: contrato de coordinación; preservar archivo de Claude | Alta |
| Interfaces v2.0 sección 5 en adelante | Recorridos, estados y accesibilidad | Diseño presente; validación UI no ejecutada | Conservar; pruebas al implementar | Media |
| ADR-033/044; arquitectura sección 4/6 | Better Auth candidato y controles generales | Falta elección justificada, revocación y amenazas | Codex: diseño de seguridad y actualización de estado ADR | Alta |
| ADR-013/036/041/054 | Workers, Neon, Atlas y recuperación como objetivo | Faltan conectividad, límites, RTO/RPO y procedimientos | Codex: diseño de infraestructura | Alta |
| Especializado, registro sección 3 | 17 SC, 4 SEG, 6 INF propuestas | No constituyen aprobación; varias requieren ajustes de integridad/privacidad | Codex: resolución razonada por ID | Alta |
| Especializado, registro PEND-01 | Retirada DeepSeek V4 Pro el 20/11/2026 | No consta sucesor oficial | Verificación oficial y regla de desactivación/degradación | Alta |
| README encabezado/sección 7 | Declara todo listo para desarrollo | Contradice pruebas y decisiones condicionadas | Codex: ajustar estado e índice | Alta |
| C4 niveles 1–4 | Vistas y recursos existentes | Revisar enlaces; referencias especializadas y diagramas no prueban implementación | Correcciones de enlaces únicamente; sin redibujar | Media |
| README enlace a auditoría terminológica | Enlace a archivo ausente | Fue eliminado en `3e136b2` | Sustituir por este registro de continuidad | Baja |

## 4. Resultados y bloqueantes

Se completará al terminar cada área. La existencia de documentos no acredita pruebas de carga, restauración, seguridad, integración o aprobación legal/comercial.

Resultado de Codex antes de la interrupción (recuperado por Claude Code a partir del diff): 6 archivos, 782 líneas añadidas y 10 eliminadas (ADR, persistencia, seguridad, infraestructura, contrato de coordinación y este registro). Codex no llegó a actualizar esta sección ni a sincronizar los ajustes CO.

## 5. Continuación por Claude Code (17/11/2026)

| Campo | Estado |
|---|---|
| Tareas completadas | Fase 1: recuperación del estado y verificación de los puntos 1–10 en los documentos de Codex (completos; no se rehacen). CO-03/04/06/07/10 en el orquestador v1.1. CO-01/05 en RAG v1.1, con la consulta híbrida reescrita para no materializar el filtro y anular HNSW. CO-02 en materiales v1.1. CO-02/04/05, INF-01 y SC-16 en API v2.1. CO-06 en interfaces v2.1. Pruebas API-05/06/09/14 ajustadas y API-15 a API-18 añadidas (calidad v1.1). CO-08 en diseño interno v3.2 (solo notas y contratos de la sección 10.1; código intacto). Registro especializado v1.1 (sección 8: resoluciones, CO, DS-01–DS-10, compatibilidad y pendientes). README v2.1 (estado, índice y enlace). Rutas de C4 nivel 4 corregidas. Clave R2 3D alineada. Nota de estado en el contrato de coordinación. Referencias con el símbolo de sección y con la palabra entre comillas angulares normalizadas a la palabra sección o secciones en 16 documentos (script local, sin cambiar saltos de línea). 12 rutas de imagen rotas del diseño interno, ya presentes en `3e136b2`, corregidas a los PNG existentes |
| Archivos modificados | Este registro; orquestador; RAG; 3D; motor visual (solo normalización); materiales; calidad; registro especializado; API; interfaces; diseño interno; persistencia (estado `PURGADO` y normalización); seguridad e infraestructura (solo normalización); contrato de coordinación (nota y normalización); ADR (solo normalización); README; C4 nivel 4 |
| Decisiones cerradas | Las de Codex se conservan sin cambios: SC (5 aceptadas, 11 modificadas, 1 diferida), SEG/INF, ADR-056–072 y DeepSeek V4.1 Flash como selección documental sujeta a BP-01. Nuevas de sincronización: respaldo de las rutas de razonamiento y degradación de la ruta profunda inactiva (DS-01/02) |
| Verificaciones ejecutadas | `git diff --check` sin errores; 0 enlaces relativos rotos en los archivos nuevos o modificados; bloques JSON válidos salvo el ejemplo intencional de la API v1.0 (sección 1); sin ADR/RF/HU/EQ/AC/RC/DA fuera de rango; sin términos retirados (solo la mención descriptiva del registro especializado, sección 7). No hay pruebas de software, SQL, BSON ni de proveedores |
| Tareas pendientes | Ninguna de definición arquitectónica. Fuera de esta etapa: CO-09 y lo indicado en el registro especializado, sección 8.5 |
| Bloqueantes | Ninguno documental. Legales, de producto y experimentales según el contrato de coordinación, sección 6, y el registro especializado, sección 8.5 |
| Siguiente acción exacta | Evaluación de atributos de calidad (skill `mentelyx-calidad-sdd`) sobre EQ-01–EQ-31; después, el SDD consolidado. Sin implementación, commits ni pushes |

## 6. Cierre definitivo de datos y decisiones (17/11/2026, Claude Code)

| Campo | Estado |
|---|---|
| Tareas completadas | Revisión RF-01–RF-99 frente a persistencia; persistencia v2.1: campos añadidos (secciones 7.3–7.5), entidades complementarias (sección 7.8), MongoDB (sección 8.3), Redis (sección 9.3) y R2 (sección 9.4) |
| Completado además | Persistencia, secciones 13 (matriz), 14 (vectorial) y 15 (siete ER por módulo y esquema documental). Flujo RAG, sección 3, actualizado al modelo de generaciones. ADR v2.3, sección 10: clasificación, contingencias, ADR-073, P-01 a P-10 y banderas legales. CO-09 resuelto: `HabilitacionDocentePort` sin ciclo M1↔M4; fuentes draw.io y SVG corregidas; pies M2-S y M7-S. API: soporte, reembolsos, contratos M4→M7, cola transversal y `ConsultarCatalogoUseCase`. Infraestructura: cola transversal. Textos «candidato» alineados en C4 nivel 2, arquitectura inicial, componentes, diseño interno, principios y orquestador. README actualizado |
| Verificaciones ejecutadas | `git diff --check` sin errores; 0 enlaces relativos rotos; en persistencia, 85 entidades de la matriz definidas, 7 ER sin entidades huérfanas, vallas balanceadas y 6 bloques JSON válidos; sin identificadores fuera de rango (ADR hasta 073); P-01 a P-10 únicos; sin marcas de sección ni artefactos gramaticales de la normalización. No ejecutado: SQL, validadores BSON reales, renderizado Mermaid ni pruebas de software |
| Git | Commit `f9b8caa` de robert (17/11/2026 17:37), hecho durante esta tarea; incluye el trabajo hasta la sección 13 de persistencia. Lo posterior queda sin commit. Claude Code no hizo commits ni pushes |
| Pendiente | Reexportar 3 PNG desde sus fuentes corregidas (sin herramienta instalada). **Resuelto el 21/11/2026 (etapa I).** |
| Bloqueantes | Ninguno técnico. Producto: P-01 a P-10. Legal: banderas de ADR, sección 10.4 |
| Siguiente acción exacta | Evaluación de atributos de calidad (`mentelyx-calidad-sdd`) sobre EQ-01–EQ-31 y, después, SDD consolidado |

## 7. Evaluación de calidad y SDD consolidado (20/11/2026, Claude Code)

| Campo | Estado |
|---|---|
| Punto de reanudación | Sección 6 completa; sin commits nuevos desde `f9b8caa`; 21 archivos modificados sin commit |
| Completado | C4 niveles 1–3: pendientes sustituidos por su estado y proveedores nombrados en el texto (sin redibujar); P-11 (grupos privados docentes) añadido a ADR, sección 10.3 |
| Completado además | SDD v1.0 en `docs/06-SDD/documento-de-diseño-de-software.md`: evaluación inspirada en ATAM (no formal), trazabilidad de los 31 EQ, 33 pruebas nuevas (K6, FAL, CON, CAC, MIG, UNI, UX, PIL, ARQ, E2E), RTO/RPO, 16 criterios docentes sin puntaje, bloqueos, incrementos I-0 a I-7 y definición de terminado. ADR-073 añade k6 y reglas ESLint de arquitectura. Enlace desde `08-escenarios`, sección 3. README v2.2 |
| Verificaciones ejecutadas | `git diff --check` sin errores; 0 enlaces rotos en 21 archivos; trazabilidad del SDD: 31 EQ sin huecos ni duplicados, 11 AC cubiertos, todos los RF, DA, ADR y pruebas citadas definidos; persistencia sin regresiones; sin identificadores fuera de rango (ADR hasta 073, P hasta 11); sin marcas de sección. Ninguna prueba de software ejecutada |
| Pendiente | Reexportar 3 PNG (resuelto el 21/11/2026, etapa I); ejecutar las pruebas a partir de I-0; respuestas de producto P-01 a P-11 y legales |
| Siguiente acción exacta | Revisión del SDD por el responsable del proyecto y decisión sobre P-01 a P-11; después, incremento I-0 con instrucción explícita de implementar |

## 8. Corrección integral por la instrucción maestra (20/11/2026, Claude Code)

**Autoridad:** [instrucción maestra](instruccion-maestra.md), leída completa: 27 secciones y 1.557 líneas. Las resoluciones P-01 a P-11 de la sección 7 de este registro quedan sustituidas por su sección 20. Hay una sola copia canónica de los acuerdos: la propia instrucción maestra; no se crea un archivo de acuerdos duplicado (instrucción, sección 2).

| Etapa | Alcance | Estado |
|---|---|---|
| 0. Organización | Registro trasladado a `00-gestion-del-proyecto/sprint-02/`, SDD a `06-SDD/`, carpeta `05-evaluacion-arquitectonica/`; enlaces corregidos en 8 archivos; AGENTS.md (política permanente), CLAUDE.md y skill `mentelyx-calidad-sdd` actualizados | Completada |
| A. Análisis | Actores (planes, edad, permisos de grupos, BYOK y recompensas, sistemas externos); HU-54/55/60/63/69/70 reescritas y HU-71 a HU-90; 32 RF reescritos y RF-100 a RF-122; AC-06/07 y degradación de IA; 13 RC reescritas y RC-38 a RC-47; DA-26 a DA-29 reescritos y DA-32 a DA-35; ADR v2.4 con 19 ADR marcadas y ADR-074 a ADR-092, P-01 a P-11 resueltas y banderas; EQ-24/25/27 a 30 adaptados y EQ-32 a EQ-45. Redacciones anteriores conservadas como sustituidas | Completada |
| B. Arquitectura | Arquitectura inicial 1.7 (OpenNext, Workers AI, Culqi, modelo docente, Tutor/pizarra/biblioteca); componentes C01–C07; estilo; enfoque (cuatro niveles, Drizzle/Kysely); seguridad 1.1 (sección 8: edad, BYOK, Culqi, publicidad, pizarra, biblioteca, grupos, SSR; SEC-11 a SEC-17); infraestructura 1.1 (OpenNext, Browser Run, 4 colas nuevas, sección 9 con cotas por plan, tarifas por verificar y comisiones Culqi) | Completada |
| C. Diseño | Persistencia v2.2 (119 entidades, 7 ER, ciclo de vida de recursos); API v2.2 (endpoints nuevos, contratos 2.8 en recursos de plan, DTO 4.6, 5 colas, errores, autorización, 6 secuencias); interfaces v2.2 (lienzo principal en lugar de 40/60, lazo, capas, recorridos E11–E16 y D8–D9, UI-10 a UI-17); diseño interno 3.3 (inventarios M1–M7, código M5/M6 con `PlanResourcesPort`, contratos 10.1); principios (sección 5.8) y patrones (Envelope Encryption, reserva y compensación, verificación en servidor, Operation Log, Search-before-generate); contrato de coordinación con sección 7 de estado. Figuras PNG con nombres anteriores listadas para la etapa E | Completada |
| D. Especializado | Orquestador 2.0 (Workers AI, extensiones desactivadas, GENERAL/MIXTA, recursos en M5, 90 días, BYOK, falla común); RAG 2.0 (BGE-M3 1024, fuentes privadas, biblioteca, retiro); motor visual 2.0 (lienzo, lazo, capas); 3D 2.0 (todas las cuentas); materiales 2.0 (10 pasos, Browser Run, recursos); calidad 2.0 (API-04, API-18, MEN-02/03); registro con la resolución por la IM | Completada |
| E. Diagramas | Textos de C4 niveles 1–3 actualizados (OpenNext, Workers AI, CulqiOnline, recursos de plan); secuencias Mermaid de Culqi y renovación, consumo audiovisual y devolución, recompensas, BYOK, evaluaciones y grupos en la API, sección 10; lienzo y selección en interfaces, sección 8, y motor visual, sección 17. **Reexportación completada el 21/11/2026 en la etapa I** (sección 11). Lista original pendiente: `m2-interno`, `m2-secuencia`, `m4-interno`, `m5-interno`, `m5-clases`, `m5-secuencia`, `m6-interno`, `m6-clases`, `m6-secuencia`, `m7-interno`, `principios-solid-m1`, `principios-solid-mentelyx`, `principios-solid-m4`, `principios-solid-m6`, `principios-solid-m7`, `patrones-diseno-m5` y las figuras C4 de los niveles 1 a 4 | Completada (texto); exportación pendiente |
| F. Evaluación | `05-evaluacion-arquitectonica/` 01–04 creados con el contenido trasladado de las secciones 8–10 del SDD v1.0 y ampliado (EQ-32–EQ-45, R-11–R-20, T-09–T-11, TUT/PIZ/BIB/EVA/BYK/PUB/CUL/AUD/RET/EDA/GRU, COS-04, RAG-SEC-06, MIG-04, K6-07, FAL-09) | Completada |
| G. SDD | `06-SDD/documento-de-diseño-de-software.md` v2.0 con los 22 elementos, criterios docentes sin puntaje y secuencia I-0 a I-7 reordenada; Next.js híbrido en lugar de «estático en Pages» | Completada |
| H. Auditoría | README 3.0; verificación de decisiones prohibidas, enlaces, identificadores, JSON y `git diff --check`; matrices de las secciones 9 y 10 de este registro | Completada |

**Siguiente acción exacta:** revisión del responsable del proyecto; después, solo con instrucción explícita, el incremento I-0 (SDD, sección 22). Sin commits ni pushes.

## 9. Matriz de acuerdos de la instrucción maestra

| Acuerdo (IM) | RF | ADR | Evidencia (archivo y sección) | Datos | Contrato | EQ y prueba | Estado |
|---|---|---|---|---|---|---|---|
| Modelo educativo centrado en el Tutor (3, 6) | RF-42, RF-101–RF-108 | 078, 083 | Orquestador 2.0, secciones 12.2 y 20; interfaces 2.2, sección 8 | `tutor_conversaciones` | `POST /tutor-ia/consultas` | EQ-33, TUT-01–03 | Cumplido |
| Planes estudiantiles y precios (14) | RF-12–RF-14, RF-43, RF-73 | 080 | README, sección 3; infraestructura, sección 9 | `plan_resource_limits`, `resource_balances` | `GET /planes`, `reservarRecursoPlan` | EQ-24, EQ-45, CON-02, COS-04 | Cumplido |
| Docente Inicial y Live (15, 15.3) | RF-21, RF-115, RF-116 | 081 | API 2.2, secciones 2.4, 2.5 y 10.2; interfaces, recorrido D9 | `audiovisual_balances`, `live_period_closures` | `reservarCapacidadAudiovisual` | EQ-41, AUD-01–03 | Cumplido |
| CulqiOnline (19) | RF-121, RF-122 | 082 | API 2.2, secciones 2.5 y 10.1; seguridad, sección 8.3 | `payment_orders`, `payment_fee_records` | `POST /pagos/ordenes`, webhook | EQ-40, CUL-01–05 | Cumplido |
| Comisión mínima y reglas por medio (19.2) | RF-121 | 082 | Infraestructura, sección 9; persistencia 7.9 | `payment_fee_schedules` | `PaymentPort` | EQ-40, CUL-04 | Cumplido |
| Renovaciones y devoluciones (19.3, 19.4) | RF-116, RF-122 | 081, 082 | API, secciones 2.5 y 10.1–10.2 | `recurrence_authorizations`, `payment_receipts` | `/suscripciones/:id/renovacion-automatica`, `/pagos/devoluciones/me` | EQ-40, EQ-41, CUL-03, AUD-02 | Cumplido |
| Siete módulos (4.2) | — | 001 | SDD 2.0, sección 8; diseño interno 3.3 | — | API, sección 2.8 | EQ-05, ARQ-01 | Cumplido |
| Next.js híbrido (4.1) | — | 074 | Infraestructura, sección 1; C4 nivel 2; SDD, sección 5 | — | — | EQ-01, PR-INF-01 | Cumplido (compatibilidad por probar) |
| Hono (4.1) | — | 003 (modificada) | Arquitectura inicial 1.7 | — | API v2.2 | EQ-08, API-01 | Cumplido |
| Persistencia SQL, documental y vectorial (5) | — | 006, 023, 075, 076 | Persistencia v2.2, secciones 3, 7–9 y 13–15 | 119 entidades | Repositorios | EQ-05, EQ-20, MIG-01–04 | Cumplido |
| BGE-M3 con 1024 dimensiones (7.1) | RF-102 | 076 | RAG 2.0, sección 8; persistencia, sección 14 | `rag_document_chunks` `vector(1024)` | `EmbeddingPort` | EQ-11, BP-07 | Cumplido (Recall por medir) |
| Drizzle y Kysely (5.2) | — | 075 | Persistencia, sección 11; ADR, sección 10.2 | Drizzle Kit | — | MIG-04 | Cumplido |
| Seguridad y privacidad | RF-04, RF-100, RF-120 | 004, 085, 089 | Seguridad 1.1, sección 8 | `audit_logs` | — | EQ-04, SEC-01–17 | Cumplido |
| Perfil académico (5.4) | RF-100 | 089 | Seguridad 8.1; interfaces E1 | `user_academic_profiles` | `/usuarios/me/perfil-academico`, `consultarCondicionEdad` | EQ-43, EDA-01/02 | Cumplido |
| Tutor GENERAL (6) | RF-42 | 078 | Orquestador, sección 12.2; RAG, sección 10.4; calidad API-18 | — | `modoFuentes` | EQ-33, TUT-01 | Cumplido |
| Fuentes privadas (7) | RF-101, RF-102 | 090 | RAG 2.0, secciones 5, 10.1 y 18; interfaces E9 | `study_spaces`, `study_space_sources` | `/espacios/:id/fuentes` | EQ-32, RAG-SEC-06 | Cumplido |
| Evaluaciones personalizables (8) | RF-103, RF-105 | 092 | API, secciones 2.3 y 10.5; interfaces E12 | `assessment_generation_requests` | `/evaluaciones/generaciones` | EQ-37, EVA-01–03 | Cumplido |
| Mínimo de 15 preguntas (8) | RF-104 | 092 | DTO 4.6; diseño interno M3 | — | `GeneracionEvaluacionRequest` | EQ-37, EVA-01 | Cumplido |
| Pizarra extensible (9) | RF-106–RF-108 | 083 | Motor visual 2.0, sección 17; interfaces, sección 8 | `lienzos`, `lienzo_elementos`, `lienzo_operaciones` | `/lienzos/:id/operaciones`, `obtenerSeleccionLienzo` | EQ-34, EQ-35, PIZ-01–03 | Cumplido (prototipo pendiente) |
| Biblioteca BR-01 a BR-12 (10) | RF-109–RF-111 | 084 | RAG, sección 18; API 2.2; interfaces E13 | `resource_publications`, `resource_shares`, `recursos_biblioteca` | `/biblioteca`, `/recursos/:id/publicar|retirar` | EQ-36, BIB-01–03 | Cumplido |
| Historial de 90 días (11) | RF-112 | 079 | Orquestador, sección 10.7; persistencia 8.2; interfaces 8.6 | `tutor_conversaciones` (TTL) | `/tutor-ia/conversaciones` | EQ-42, RET-01/02 | Cumplido |
| Studio profesional (13) | RF-114 | 088 | Materiales 2.0, sección 12 | `studio_ai_quotes` | `/studio/cotizaciones-ia` | EQ-27, MAT-01–07 | Cumplido |
| Grupos privados docentes (15; P-11) | RF-117 | 087 | API, secciones 2.4 y 10.6; interfaces D8 | `private_groups`, `group_members`, `group_invitations` | `/grupos`, `verificarMembresiaGrupo` | EQ-44, GRU-01/02 | Cumplido |
| Publicidad recompensada (16) | RF-119 | 086 | API, secciones 2.7 y 10.3; patrones | `ad_reward_offers`, `ad_reward_events`, `resource_grants` | `/publicidad/recompensas/*`, `RecompensaVerificada` | EQ-39, PUB-01–03 | Cumplido (red por seleccionar) |
| BYOK (17) | RF-120 | 085 | Seguridad 8.2; orquestador, sección 20; API 10.4 | `byok_credentials` | `/tutor-ia/byok` | EQ-38, BYK-01–03 | Cumplido |
| Diagramas (22) | — | — | Etapas E e I de este registro | — | — | — | Cumplido el 21/11/2026: fuentes draw.io corregidas y PNG/SVG exportados con draw.io Desktop; tres fuentes duplicadas sin figura publicada (sección 11) |
| ATAM (24) | — | — | `05-evaluacion-arquitectonica/01` y `02` | — | — | EQ-01–EQ-45 | Cumplido (inspirado en ATAM, no formal) |
| Pruebas (25) | — | — | `05-evaluacion-arquitectonica/03` | — | — | Todas | Cumplido como diseño; **ninguna ejecutada** |
| Trazabilidad | — | — | `05-evaluacion-arquitectonica/04`; esta sección | — | — | EQ-01–EQ-45 | Cumplido |
| SDD (26) | — | — | `06-SDD/documento-de-diseño-de-software.md` v2.0 | — | — | — | Cumplido |
| Organización documental (23) | — | — | `00-gestion-del-proyecto`, `05-evaluacion-arquitectonica`, `06-SDD`; README, sección 8 | — | — | — | Cumplido |

## 10. Verificación de la sección 27 (20/11/2026)

| Comprobación | Resultado |
|---|---|
| Decisiones prohibidas vigentes (Next.js solo estático, Gemini Embedding 2, `vector(1536)`, GENERAL deshabilitado, 14/30 días, planes antiguos, cuatro créditos, S/8 por crédito, Kysely como autoridad de migraciones, pizarra subordinada al chat, grupos excluidos, pasarela indefinida) | 0 vigentes. Las menciones restantes están en secciones de historial, filas marcadas como sustituidas, el registro histórico de Codex (contrato, secciones 1–6, con estado en la sección 7) o el registro 07 (con su resolución final) |
| Enlaces relativos | 0 rotos |
| Identificadores (ADR ≤ 092, RF ≤ 122, HU ≤ 90, EQ ≤ 45, RC ≤ 47, DA ≤ 35) | 0 fuera de rango |
| JSON | Bloques `json` válidos; el ejemplo ilustrativo de la API, sección 1, se etiqueta `jsonc` |
| `git diff --check` | Sin errores |
| Duplicados | Una sola copia de los acuerdos (la instrucción maestra); la evaluación, las pruebas y la trazabilidad ya no se repiten en el SDD; `docs/05-sdd/` eliminada |
| Referencias gráficas | Todas las imágenes enlazadas existen; las figuras se regeneraron el 21/11/2026 (sección 11) |
| Consistencia de datos, contratos y flujos | Revisada a mano: recursos de plan (persistencia 7.9 ↔ API 2.8 ↔ diseño interno M5/M6 ↔ orquestador 10), devolución de Docente Live (IM 15.3 ↔ EQ-41 ↔ AUD-02: 2.000 pm → S/24 y S/21), lienzo (persistencia 8.4 ↔ API 4.6 ↔ motor visual 17 ↔ interfaces 8) |
| Observación | `docs.zip` figura como eliminado del árbol de trabajo frente al último commit; no se restauró ni se usó |

## 11. Etapa I: correcciones finales de auditoría antes de I-0 (21/11/2026, Claude Code)

Origen: auditoría del ZIP completo (Markdown, Git, SVG, PNG y draw.io). Fuentes de autoridad: la [instrucción maestra](instruccion-maestra.md) y el [SDD 2.0](../../06-SDD/documento-de-diseño-de-software.md). No se cambiaron precios, cuotas, condiciones comerciales, framework ni adaptador. No hay código, commits ni pushes.

| Bloque | Resultado | Estado |
|---|---|---|
| 1. Modelo físico M5 | [Persistencia 2.3](../../03-diseño-de-software/diseño-externo/01-diseño-de-persistencia-y-datos.md): secciones 3.4, 3.5, 7.5, 7.8, 7.9 y ER de las secciones 2 y 15.5 unificados en recursos de plan, saldo audiovisual, CulqiOnline, pagos directos y comisiones. Créditos Live/Studio, `credit_lots`, liquidación por crédito y `CLASE_DIRECTA` pasan al historial de la nueva sección 7.5.1. Alineados la API (`STUDIO_AI_REFUND` → REINTEGRO con `refund:{operationKey}`; medio de pago directo `YAPE`/`TARJETA`/`QR` según la IM), el diseño interno (`CONFIRMACION` y `AJUSTE`; estados HOLD…ASISTIDA), materiales, calidad (API-10/11), el contrato (SC-07 y SC-08) y la ADR, secciones 5.2 y 5.3 | Completado |
| 2. Diagramas | 40 draw.io, 30 SVG y 38 PNG auditados. Se corrigieron 28 fuentes draw.io (incluida la nueva `principios-solid-m5.drawio`, creada sobre la plantilla de M4 porque la figura 1 no tenía fuente) y se exportaron 27 PNG y 19 SVG con draw.io Desktop 32.6.10 ya instalado. Revisión visual de las exportaciones principales | Completado |
| 3. Git | Revisión de `.gitignore`, instrucciones locales, `docs.zip` y respaldos de draw.io; recomendaciones abajo. Sin cambios en `.gitignore` | Completado (recomendaciones) |
| 4. Evidencia técnica | ADR-077 y orquestador 5.7: `@cf/black-forest-labs/flux-2-klein-4b` verificado con su tarifa publicada. Infraestructura, sección 8 (PR-INF-01), ADR-074, riesgo R-02 y SDD I-0: Cloudflare recomienda vinext (beta) para aplicaciones nuevas; OpenNext se mantiene hasta la prueba comparativa | Completado |
| 5. Verificación | 0 enlaces rotos, 0 JSON inválidos, 0 identificadores fuera de rango, `git diff --check` sin errores (con `core.autocrlf=true`; los avisos LF→CRLF no son errores), 0 EOL mixtos; búsqueda de decisiones prohibidas con 46 coincidencias, todas en historial o falsos positivos ya revisados | Completado |

**Diagramas editados y exportados:** C4 nivel 1 (`nivel1-contexto` PNG y SVG), nivel 2 (`nivel2-contenedores` PNG y SVG), nivel 3 (`mentelyx-componentes-arquitectonicos` PNG y `nivel3-componentes.svg`) y nivel 4 (`nivel4-clases-m6`, `nivel4-secuencia` PNG y SVG); `m2-interno`, `m4-clases`, `m4-interno`, `m4-secuencia`, `m5-clases`, `m5-interno`, `m5-secuencia`, `m6-clases`, `m6-interno`, `m6-secuencia` y `m7-interno` (PNG y SVG); `estilo-arquitectonico` (PNG y SVG), `enfoque-arquitectonico` (PNG; antes `enfoque-arquitectonico-mentelyx.png`, renombrada después por el responsable junto con su SVG `fuentes-svg/enfoque-arquitectonico.svg`), `patrones-diseno-m5` y `patrones-diseno-transversales` (PNG y SVG); `principios-solid-mentelyx.png` (desde la nueva `principios-solid-m5.drawio`) y `principios-solid-m1/m2/m4/m6/m7.png`. Además se reexportó `m2-secuencia.png`, que llevaba una ruta anterior.

**Sin cambios por estar correctos:** M1 (clases, interno y secuencia), `m2-clases`, M3 (clases, interno y secuencia), `m7-clases`, `m7-secuencia`, `nivel4-clases-m3` y `principios-solid-m3`. Su SVG coincidía con la fuente.

**Fuentes corregidas sin figura publicada (resuelto el 21/11/2026):** `enfoque-arquitectonico.drawio` es ahora la fuente editable homónima de `enfoque-arquitectonico.png` y de `fuentes-svg/enfoque-arquitectonico.svg`; el responsable retiró `mentelyx-estilo-arquitectonico.drawio` y `mentelyx-enfoque-arquitectonico.drawio` (la fuente vigente del estilo es `estilo-arquitectonico.drawio`); `nivel4-clases.drawio` se eliminó en la etapa I (sección 12). Las referencias de `estilo-arquitectonico.md` y `enfoque-arquitectonico.md` apuntan a `../img/estilo-arquitectonico.png` y `../img/enfoque-arquitectonico.png`, que existen.

**Git (sin commits ni pushes):**

- `.gitignore` excluye `/AGENTS.md`, `/CLAUDE.md`, `/.claude/`, `/.agents/` y `/.codex/`. Por eso las instrucciones comunes y las skills compartidas no viajan con el repositorio. Recomendación: versionar `AGENTS.md`, `CLAUDE.md`, `.claude/skills/` y `.agents/skills/`, que no contienen secretos; conservar locales `.codex/`, cualquier `settings.local.json`, `INSTALACION.md`, `instalar-mentelyx.ps1` y `mentelyx-skills.zip`. Requiere modificar `.gitignore`, lo que queda a decisión del responsable.
- La instrucción maestra, la evaluación y el SDD están sin seguimiento, pero **no** están ignorados, así que están listos para `git add`. Hay dos traslados (`docs/05-sdd/…` → `docs/06-SDD/…` y `docs/avance-…` → `docs/00-gestion-del-proyecto/sprint-02/…`): conviene añadirlos con `git add -A docs` para que Git los registre como renombrados.
- `docs.zip` existe en `560de05` y falta en el árbol de trabajo. Contiene 43 Markdown de `docs/` con fecha de modificación máxima del 20/11/2026 a las 12:06, anterior a la corrección. Duplica el repositorio y está desactualizado, por lo que se recomienda registrar su eliminación en el próximo commit. No se restauró ni se eliminó definitivamente; el historial conserva la copia.
- Cuatro respaldos de draw.io (`docs/img/fuente_drawio/.$*.drawio.bkp`) están versionados. Se recomienda retirarlos del índice y añadir `*.bkp` a `.gitignore`, a decisión del responsable.

**Bloqueantes reales para comenzar I-0:** solo la instrucción explícita del responsable y las decisiones de Git anteriores (qué instrucciones se versionan y el destino de `docs.zip`). Para I-0 se trabaja con adaptadores simulados y datos sintéticos, por lo que no bloquean la contratación de CulqiOnline, Workers Paid, Neon, Atlas, Upstash, RealtimeKit, Resend, el dominio ni la red publicitaria, ni la validación legal del tratamiento real de menores. Sí bloquean producción y piloto con datos reales. PR-INF-01 (incluida la comparación OpenNext frente a vinext) es una tarea de I-0, no un requisito previo.

**Siguiente acción exacta:** revisión del responsable; después, solo con instrucción explícita, el incremento I-0 (SDD, sección 22). Sin commits ni pushes.

## 12. Decisiones del propietario e incremento I-0 en curso (21/11/2026, Claude Code)

**Decisiones del propietario aplicadas:** se retira `OTRO` de los pagos directos; `reference_id` según ADR-081; `qr_provider`/`proveedorQr` para el medio subyacente de un QR (persistencia 7.9 y API); CulqiOnline sigue como pasarela; sin pagos divididos automáticos de Culqi y bandera de producción `pagosDirectos.tarjetaDocente` (ADR-081 y ADR, sección 10.4).

**Git (sin commits ni pushes):** `.gitignore` permite versionar `AGENTS.md`, `CLAUDE.md`, `.claude/skills/` y `.agents/skills/` (revisados sin secretos); `.codex/` sigue local; `*.bkp` excluido y los 4 respaldos retirados del índice con copia local; `nivel4-clases.drawio` eliminado (sin información única ni referencias); `enfoque-arquitectonico.drawio` y `mentelyx-estilo-arquitectonico.drawio` se conservan porque tienen contenido propio; `docs.zip` retirado del índice tras comprobar que sus 34 archivos existen idénticos en el historial.

**I-0 en curso; NO terminado.** Implementado y verificado:

| Elemento | Estado verificado |
|---|---|
| Monorepo pnpm 10.34.9 (Corepack): `frontend/`, `backend/`, `packages/contratos` | Instalado; `frontend/` solo con `package.json` |
| Backend Hono + 7 módulos con capas, `index.ts` y raíz de composición | Typecheck OK |
| Docker Compose: PostgreSQL 17 + pgvector 0.8.1, wsproxy de Neon, MongoDB 8, Redis 8 y emulador REST de Upstash | En marcha; puertos 55432, 57017, 56379, 5488, 8079 (hay PostgreSQL y MongoDB nativos en 5432 y 27017) |
| Drizzle Kit: `0000_esquemas_base_i0` y `0001_planes_piloto_y_libro_inmutable` | Aplicadas desde base vacía: 7 esquemas, 23 tablas, 6 versiones y 40 límites de piloto, libro de solo inserción |
| M5: reservar, confirmar, liberar, reintegrar e iniciar periodo; Kysely con tipos `Kyselify` | 11/11 pruebas de integración (CON-02: 50 reservas concurrentes → 15) |
| Outbox/inbox por esquema | Pruebas de atomicidad y duplicados en verde |
| Zod `jitless` y contratos compartidos | Pruebas unitarias en verde |
| ESLint ARQ-01 (`no-cycle`, imports entre módulos, capas, dominio sin frameworks) | Lint 0 errores; 6 pruebas que demuestran que las reglas detectan infracciones |

**Pendiente para cerrar I-0:** frontend Next.js y OpenNext; pruebas en el runtime de Workers con `@cloudflare/vitest-plugin`; PR-INF-01 (OpenNext, Workers, Better Auth en workerd y comparación con vinext); script `db:verificar` y prueba automatizada de migración desde base vacía (MIG-04 completo); GitHub Actions; fijar por digest las imágenes `latest` (wsproxy y emulador de Upstash); presupuestos técnicos de M6 y autorización por recurso según SDD, sección 22. Better Auth está implementado (M1) pero **no** se ha probado todavía en ejecución.

**Notas:** `@cloudflare/vitest-pool-workers` está obsoleto y se usa su sucesor `@cloudflare/vitest-plugin` (mismo producto renombrado). TypeScript 6.0, Vitest 4.1 y ESLint 10 por compatibilidad entre dependencias.

## 13. P0, plataforma y MVP vertical del Sprint 03 (21/11/2026, Claude Code)

**Instrucción:** prioridades aprobadas por el propietario (P0 seguridad e idempotencia; P1 plataforma; P2 documentación) y continuar con el MVP vertical para el Sprint 03 (presentación del 25/11/2026). Sin commits ni pushes. Datos sintéticos y proveedor de IA simulado; sin compras ni consumos de pago.

**P0 · seguridad, integridad e idempotencia.**

- Docker Compose publica todos los puertos solo en `127.0.0.1`. Las imágenes sin versión (wsproxy de Neon y emulador de Upstash) se fijan por digest.
- El wsproxy pasa de `ALLOW_ADDR_REGEX: ".*"`, que era un reenviador TCP abierto, a `^postgres:5432$`. Comprobado: los destinos `redis:6379`, `mongo:27017` y `example.com:80` se rechazan (`allowed=false`) y el PostgreSQL de Compose se acepta.
- M5, defectos corregidos:
  - un reintento de reserva tras confirmar o liberar devolvía un `RESERVADO` sin más información; ahora añade `situacion` y `repetida`;
  - una confirmación repetida con otra cantidad devolvía `YA_APLICADO`;
  - no se comprobaba el módulo de origen al confirmar, liberar o reintegrar;
  - los periodos se validaban con un `count` previo a la inserción.
- M5, garantías nuevas en PostgreSQL (migración `0002`):
  - `EXCLUDE USING gist` contra periodos superpuestos;
  - restricciones diferidas que exigen saldo = libro al COMMIT.

| Escenario P0 (PostgreSQL 17 real, 25 llamadas concurrentes por escenario) | Operaciones | Efectos persistidos | Verificaciones |
|---|---:|---|---|
| Reserva duplicada con la misma clave | 27 | 1 RESERVA; reservado +2 | 24 repetidas; 2 rechazos (otros datos, otro módulo); saldo y libro |
| Confirmación duplicada | 29 | 1 CONFIRMACION(2) + 1 LIBERACION(1) | 24 `YA_APLICADO`; 4 rechazos; saldo y libro |
| Liberación duplicada | 27 | 1 LIBERACION(2) | 24 `YA_APLICADO`; 2 rechazos |
| Reserva reintentada tras confirmarse | 25 | 0 | situación CONFIRMADA; saldos, libro y outbox sin cambios |
| Reserva reintentada tras liberarse | 25 | 0 | situación LIBERADA; sin cambios |
| Reintegro duplicado | 26 | 1 REINTEGRO(2) + 1 evento en el outbox | 24 `YA_APLICADO`; 1 rechazo |
| Conciliación final | — | — | 6 saldos reconstruidos desde el libro |
| Periodos superpuestos concurrentes | 20 | 1 periodo (6 saldos) | 19 rechazos `PERIODO_SUPERPUESTO`; 0 pares solapados |
| Solape insertado por SQL directo | 3 | 2 periodos contiguos | SQLSTATE 23P01 |
| Transacción fallida tras modificar el saldo (reservar, confirmar, liberar, reintegrar; fallo en el libro y en el outbox) | 7 | 0 parciales; después 1 CONFIRMACION + 1 REINTEGRO | estado idéntico tras cada fallo; conciliación |
| Saldo ≠ libro por SQL directo | 2 | 0 | SQLSTATE 23000 al COMMIT |
| Entrega duplicada outbox → inbox (10 concurrentes + 2 tardías) | 12 | 1 efecto; 1 fila de inbox | 1 `PROCESADO`; 11 `DUPLICADO` |

**MIG-04:** `pnpm db:verificar` crea una base vacía, aplica las 5 migraciones con Drizzle Kit, comprueba 13 condiciones y elimina la base. Las condiciones incluyen:
- tablas y columnas iguales a la instantánea;
- semilla de piloto;
- triggers y EXCLUDE;
- pgvector 0.8.1;
- segunda ejecución sin efecto;
- ausencia de deriva.

El control de deriva se probó con una deriva inyectada, y la prueba también reveló un fallo inicial que se corrigió: una ruta relativa entre unidades distintas de Windows.

**P1 · plataforma.**
- **Frontend:** Next.js 16.4.6 con OpenNext 1.20.18.
  - Rutas SSG: `/`, `/planes`, `/auth/*`.
  - Ruta ISR: `/biblioteca`.
  - Rutas SSR autenticadas: `/espacios`, `/espacios/[id]`, `/tutor`, `/tutor/[id]`.
  - Middleware edge, PWA básica y la pasarela `/api/v1/*`, que llega a Hono por un *service binding*.
- **Backend:**
  - M2: espacios y fuentes TXT/MD con R2, reserva de `ALMACENAMIENTO_BYTES` y evento `FuenteRegistrada`.
  - M6: índice léxico, conversaciones en MongoDB con retención de 90 días, presupuestos técnicos (`ai_budgets`, `ai_usage_records`), proveedor simulado y consulta idempotente por `Idempotency-Key`.
  - M5: plan Gratuito por defecto.
  - Relay del outbox, con un cron de reintentos.
- **CSRF:** como Better Auth no aplica `trustedOrigins` a `auth.api.*`, se añadió `verificarOrigen` (403).
- **CI:** `.github/workflows/ci.yml` con calidad, integración (MIG-04 y workerd) y build con prueba de humo E2E. `despliegue.yml` es manual, con confirmación y secretos.

**PR-INF-01:** solo se ejecutó la parte local; el resultado por ruta está en infraestructura, sección 8. Hallazgos:
1. scrypt de Better Auth: unos 83 ms de CPU por hash, más que los 10 ms de Workers Free.
2. El driver de MongoDB funciona en workerd con Wrangler, pero no bajo el pool de Vitest; se carga de forma diferida.
3. OpenNext no empaqueta en Windows sin permiso para crear enlaces simbólicos; el build se hace en Linux (contenedor `node:24.15.0-bookworm-slim` en la red de Compose, o en CI).
4. `vinext check`: 93 % compatible y sin migrar.
5. Los Workers comprimidos ocupan 1,08 MiB y 0,78 MiB.

**Pruebas ejecutadas (todas en verde):**

| Suite | Resultado |
|---|---|
| `pnpm typecheck` | 3 proyectos |
| `pnpm lint` | 0 errores |
| `pnpm test` | 22/22 |
| `pnpm test:integracion` | 33/33 (M5 base 11, P0 12, MVP 10) |
| `pnpm test:workers` | 5/5 |
| `pnpm db:verificar` | 13/13 |
| `node scripts/humo-e2e.mjs http://127.0.0.1:8788` | 16/16 |

**Errores encontrados y corregidos:**
- el fragmento con señal de inyección contaminaba todo el documento; ahora se aísla;
- los textos con `$` en el `$push` de Mongo se interpretaban como rutas de campo; ahora van con `$literal`;
- `mongodb` estaba en `devDependencies`;
- los scripts raíz invocaban `pnpm` de forma anidada, lo que provocaba recursión y fallaba sin `pnpm` en el PATH;
- el Pool emitía errores de clientes ociosos sin oyente en workerd;
- quedaban procesos `workerd` huérfanos de sesiones locales.

**Comandos:**
- Servicios y datos: `corepack pnpm db:up`, `corepack pnpm db:migrate`, `corepack pnpm db:verificar`.
- Pruebas: `corepack pnpm typecheck`, `corepack pnpm lint`, `corepack pnpm test`, `corepack pnpm test:integracion`, `corepack pnpm --filter @mentelyx/backend test:workers`.
- Índices de Mongo: `node backend/scripts/preparar-mongo.mjs`.
- Build de OpenNext (en Linux): `corepack pnpm exec opennextjs-cloudflare build`.
- Recorrido E2E: `node scripts/humo-e2e.mjs <URL>`.

**Estado de I-0: NO terminado.** Faltan:
- **CI en GitHub:** requiere push, que está pendiente de tu autorización.
- **PR-INF-01 en la nube:** Neon, Atlas, Upstash, Workers AI, región desde Lima y el límite real de CPU.

**MVP del Sprint 03:** funciona de extremo a extremo en local (workerd), pero **NO está desplegado**. No existe ninguna URL pública verificada.

**Para desplegar hacen falta decisiones y acciones del propietario:**
1. Una cuenta de Cloudflare (`wrangler login`, o `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`) con R2 habilitado.
2. Un proyecto en Neon (cadena de la aplicación y de migración).
3. Un clúster de MongoDB Atlas.
4. Una decisión sobre el límite de CPU de Workers Free para el login. Las opciones son Workers Paid (USD 5 mensuales, tarifa de referencia de la IM 18.2 por verificar) o aceptar el riesgo en la demostración.
5. Una autorización para hacer push y ejecutar CI.

**Siguiente acción exacta:**
1. Con las cuentas creadas, ejecutar `despliegue.yml` o los pasos equivalentes con Wrangler.
2. Correr `scripts/humo-e2e.mjs` contra la URL pública.
3. Registrar el resultado aquí.

Sin commits ni pushes.

## 14. Tutor con Workers AI, RAG híbrido BGE-M3 y límites de M6 (21/11/2026, Claude Code)

**Instrucción:** el propietario corrigió las prioridades: continuar el desarrollo antes de las evidencias finales.
1. Terminar I-0.
2. Completar el flujo educativo real, con el Tutor en Gemma mediante Workers AI y el RAG híbrido BGE-M3.
3. Preparar el despliegue.
4. Pruebas y documentación según las Guías 05–07.

Sin commits ni pushes. Sin consumos pagados.

**Implementado:**
- **Rutas de Workers AI** (`rutas-ia.ts`, versión `2026-11-20.1` de la orquestación, sección 16):
  - `explicacion.general` usa `@cf/google/gemma-4-26b-a4b-it`, sin «pensamiento».
  - `explicacion.tecnica` usa `@cf/deepseek-ai/deepseek-v4.1-flash-1017` solo con `IA_RUTA_TECNICA=deepseek`, porque requiere Workers Paid o créditos. Por defecto se atiende con Gemma y un aviso de menor profundidad (*fallback* de la sección 5.11).
  - El costo se calcula con el `usage` del modelo y la tarifa de la ruta.
  - Un timeout o un error sin código de Workers AI → `INCIERTA` (CO-10). Un código explícito → `FALLIDA`.
- **Instrucciones del sistema versionadas** (`prompts/tutor-sistema.ts`, sección 13.2): bloques `<<<FUENTE …>>>` y `<<<PREGUNTA …>>>` con los delimitadores neutralizados dentro del contenido, citas `[[cN]]` → `[N]`, modo PISTA y redacción determinista previa de correo, teléfono, DNI y URL (sección 4.3).
- **Presupuesto por operación** (sección 10.4): estimación previa y ajuste (contexto a la mitad y ruta estándar; si nada cabe, 429) con las cotas de la IM 18.1.
  - **Supuesto por calibrar:** con 0,001 USD por consulta general, la salida de Gemma se acota a 1500 tokens (política técnica de M6, no una cuota).
- **RAG híbrido** (RAG, secciones 8–10):
  - BGE-M3 en lotes de 100, con la dimensión comprobada (1024) y vectores normalizados.
  - Migración `0005` con el HNSW parcial `rag_chunks_hnsw_bgem3_1024`.
  - Consulta KNN coseno + `ts_rank_cd` con RRF (k = 60) y τ = 0,40 (marcador por calibrar).
  - Sin embeddings, en la consulta o en la ingesta, se degrada a solo léxica y se avisa.
- **Modos de fuente** (ADR-078, API-18):
  - `GENERAL`: sin fuentes.
  - `MIXTA`: con fuentes sin citar.
  - `SIN_CONTEXTO`: con `fuentes.exclusivas` y sin fragmentos, sin inferencia y con la cuota liberada.
  - `PARCIAL`: la salida llega al tope de tokens.
- **Límite de tasa** (sección 10.5): 6 consultas por minuto en Upstash REST, con `INCR`+`EXPIRE` atómicos, clave con HMAC del actor y respaldo SQL (API-08). La simultaneidad se limita a 1 por usuario con un candado transaccional en la admisión. La respuesta es `429 LIMITE_TASA` con `Retry-After`.
- **Configuración:**
  - `IA_PROVEEDOR` (`simulado` en local y CI; `workers-ai` en `env.demostracion`, que declara el binding `AI`).
  - `IA_RUTA_TECNICA`.
  - `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` (este último, secreto).
- **OpenAPI:**
  - `Idempotency-Key` documentada como obligatoria, con `400 CLAVE_IDEMPOTENCIA_REQUERIDA` cuando falta.
  - `/salud` documentada.
  - Una prueba compara las rutas implementadas con las documentadas.
  - `PROVEEDOR_NO_DISPONIBLE` (503) se añade al catálogo.
- **Frontend:** el panel del Tutor muestra el modelo que respondió y los avisos; el número de cita coincide con el `[N]` del texto; hay mensajes para `LIMITE_TASA` y `PROVEEDOR_NO_DISPONIBLE`.

**Pruebas ejecutadas (todas en verde, datos sintéticos):**

| Suite | Resultado |
|---|---|
| `pnpm typecheck` (3 proyectos) y `pnpm lint` | OK |
| `pnpm test` | 39/39 |
| `pnpm test:integracion` | 45/45 (M5 base 11, P0 12, MVP y M6 22); estable en 3 ejecuciones seguidas |
| `pnpm test:workers` | 5/5 |
| `pnpm db:verificar` | 13/13 (6 migraciones) |
| `node scripts/humo-e2e.mjs http://127.0.0.1:8788` (OpenNext en workerd, contenedor Linux) | 16/16 |
| Límite de tasa en workerd con Redis REST, por el frontend | 6 × 200 y 429 con `Retry-After: 50`; consumidas 6 |
| `EXPLAIN` del KNN con `enable_seqscan = off` | Usa `rag_chunks_hnsw_bgem3_1024` |
| `wrangler deploy --dry-run --env demostracion` | 804,59 KiB comprimido, con `env.AI` |

**Errores encontrados y corregidos:**
- `ci.yml` no era YAML válido: el nombre de un paso tenía `: ` sin comillas, así que GitHub no habría aceptado el flujo. Se corrigió y ambos flujos se validaron con un analizador YAML.
- `GET /salud` no estaba documentada en OpenAPI; la detectó la nueva prueba de contrato.
- El costo cero devolvía `-0`.
- La prueba de simultaneidad dependía de un retardo fijo y falló una vez (dos 200): la segunda petición llegaba a la admisión cuando la primera ya había terminado. Ahora usa una barrera, de modo que si se admitieran ambas, ninguna terminaría.

**Lo que NO se ha ejecutado:**
- Ninguna llamada real a Workers AI: no hay cuenta de Cloudflare (`wrangler whoami`: sin autenticar).
- BP-07 (Recall@8) y el conjunto adversarial del Tutor con el modelo real.
- El plan HNSW con datos reales en Neon (PEND-RAG-01).
- MMR (λ = 0,7), el circuito de la sección 13.1 y la moderación con Llama Guard: pendientes.
- Swagger UI y la colección Postman con Newman: se generan y ejecutan contra la API real cuando exista una URL pública. Instalar Newman requiere autorización.

**Estado de I-0: NO terminado.** Faltan:
- CI en GitHub, que requiere push.
- PR-INF-01 en la nube: Neon, Atlas, Upstash, Workers AI, región y límite de CPU (scrypt de unos 83 ms frente a 10 ms en Workers Free).

**El MVP NO está desplegado:** no existe ninguna URL pública verificada.

**Comandos:**
- Verificación: `corepack pnpm typecheck`, `lint`, `test`, `test:integracion`, `db:migrate`, `db:verificar`, `--filter @mentelyx/backend test:workers`.
- Tipos y build de demostración: `wrangler types --env-interface Env` y `wrangler deploy --dry-run --env demostracion`.
- Build de OpenNext en el contenedor `mentelyx-build`.
- Recorrido E2E: `node scripts/humo-e2e.mjs http://127.0.0.1:8788`.

**Siguiente acción exacta:**
1. Con la cuenta de Cloudflare, el proyecto de Neon y el clúster de Atlas (y opcionalmente Upstash), configurar los secretos y la variable `URL_PUBLICA`.
2. Hacer push con autorización (ejecuta CI) y lanzar `despliegue.yml`.
3. Ejecutar `humo-e2e.mjs` contra la URL pública y registrar latencias, `usage` y costo reales de Gemma y BGE-M3.
4. Después, generar Swagger UI y la colección Postman y ejecutarlas contra la API desplegada.

## 15. Rediseño UX/UI del frontend con Hallmark y Figma (21/11/2026, Claude Code)

**Instrucción:** el propietario pidió un rediseño profesional del frontend con `/hallmark redesign ./frontend/src`, conservando la identidad de Mentelyx, el funcionamiento, las rutas, la conexión a Hono y los contratos REST. Sin commits, pushes ni consumos pagados. No se tocaron M5/M6, migraciones, esquemas, adaptadores de Workers AI ni la configuración de despliegue.

**Punto de control:** `frontend/` no tiene seguimiento en git. Antes de editar se copió en `.hallmark/punto-control-2026-11-21/` (`src`, `public`, `package.json` y `next.config.ts`, con `SHA256SUMS`). Ninguna otra sesión había modificado el frontend en las dos horas previas.

**Herramientas:**

| Herramienta | Estado |
|---|---|
| Hallmark | Usada en modo `redesign full`: registro previo, tokens, sello, `sloplint` estático y `--kept` |
| Render de Hallmark | No disponible: requiere `puppeteer-core`, cuya instalación necesita autorización. Lo sustituye un cliente propio de Chrome DevTools sin dependencias |
| `frontend-design` | No figura entre las skills instaladas |
| Figma | Autenticado (plan Starter). Se creó un archivo editable |
| Higgsfield | No hay herramientas conectadas en esta sesión. No se generaron imágenes ni se consumieron créditos |
| `cli-hub-meta-skill` | Disponible; no fue necesaria |

**Marca:**
- No existe `Mentelyx-logo-aprobado.png` ni otro recurso de marca en el repositorio, en `E:\` ni en las carpetas del usuario. Solo aparecieron logos universitarios.
- No se dibujó ni se generó un logotipo: la interfaz muestra el nombre, y `components/marca.tsx` tiene un único punto para conectar el archivo aprobado.
- La paleta (#0A1F44, #84CC16, #969BA3, blanco y negro auxiliar) es la oficial de la marca, confirmada tal cual. Está registrada en diseño de interfaces, sección 1.2.
- `icono.svg` (el monograma «M» provisional) se recoloreó a la paleta. Sigue sin ser el búho.

**Sistema implementado:**
- `tokens.css` en OKLCH, con modo oscuro derivado.
- Lexend para la interfaz y Source Serif 4 para el material de estudio, autoalojadas con `next/font`.
- Componentes propios: botones con sus estados, campos, interruptor, mensajes por estado, etiquetas, contadores e íconos SVG propios.
- El verde limón es la acción principal con tinta azul marino (8,2:1). El foco es azul marino sobre superficies claras y limón sobre el azul marino.

**Pantallas:**
- Marco de aplicación con barra lateral contraíble (cajón en móvil), en la que se listan los espacios.
- Panel del estudiante en `/espacios`:
  - «Continuar» con la conversación más reciente.
  - Espacios privados en filas.
  - Conversaciones recientes.
  - Recursos reales del mes con medidores.
- Espacio de trabajo en `/espacios/[id]` y `/tutor/[id]`:
  - fuentes a la izquierda, con el formulario de carga plegable y la lista que se actualiza sola mientras se leen;
  - lienzo central con la explicación como objeto y citas pulsables;
  - barra de consulta flotante (Ctrl + Enter, contador 0/4000);
  - panel contextual de conversación o del pasaje citado; en móvil, cajón y hoja inferior.
- Las funciones del motor visual figuran como pendientes (I-2).
- Inicio público con la captura real del producto, planes en tabla (apilados en móvil), biblioteca, acceso en dos paneles y 404.

**Defectos encontrados y corregidos:**
- **Ya existía:** `<main id="contenido">` duplicaba el `id` del campo de texto de la fuente, y la etiqueta «Contenido» no se asociaba a él. El `main` pasó a `id="principal"`.
- **Ya existía:** con `action` de React 19, un error borraba lo escrito. Afectaba al correo del ingreso, a crear espacio y al contenido de una fuente. Los tres formularios usan ahora `onSubmit` con el mismo manejador.
- **Texto inexacto:** el inicio afirmaba «el Tutor funciona con un proveedor simulado», falso en `env.demostracion` (Workers AI). Ahora dice: «Cada respuesta indica qué proveedor la generó».
- **Introducido y corregido:** la barra lateral no mostraba un espacio recién creado. Ahora refresca el diseño una vez al abrir un espacio que no tenía listado.

**Pruebas ejecutadas:**

| Suite | Resultado |
|---|---|
| `pnpm typecheck` (3 proyectos) | OK |
| `pnpm lint` | OK. Se añadió `.claude/**` a los ignorados de ESLint porque los scripts de la skill Hallmark no son código de la aplicación |
| `pnpm test` | 39/39 |
| Build de OpenNext en el contenedor | OK (modos SSG, ISR y SSR sin cambios) |
| `node scripts/humo-e2e.mjs http://127.0.0.1:8788` | 16/16 |
| `sloplint` (Hallmark), estático y `--kept` | 0 FAIL y 0 WARN (antes: 3 FAIL y 1 REFLEX). Enlaces 11/12 (1 sustituido y registrado), campos 7/7, manejadores 3/3 |
| Capturas en Chrome: 13 pantallas × 375, 768, 1280 y 1440 px | 0 desbordamientos, 0 objetivos menores de 24 px, 0 controles sin nombre, 0 saltos de encabezado, 0 pares de contraste bajo AA a 1280, 0 errores de consola |
| Recorrido funcional en Chrome (18 pasos) | 18/18 |

Los 18 pasos del recorrido funcional cubren:
- teclado y enlace para saltar al contenido;
- error de ingreso con el correo conservado;
- registro y creación de un espacio;
- carga de una fuente hasta «Lista»;
- pregunta con Ctrl + Enter;
- cita abierta con el foco en el panel y cierre con Esc;
- persistencia tras recargar;
- cambio de selección de fuentes;
- límite de tasa con «Reintentar»;
- barra contraíble;
- menú y paneles móviles;
- movimiento reducido;
- contraste en modo oscuro de 4 pantallas.

**Evidencias** (locales, ignoradas por git):
- `.hallmark/before/` y `.hallmark/after/`, con 52 capturas cada una.
- `.hallmark/recorrido/`.
- `.hallmark/compare.html`, la comparación antes y después.

**Figma:** el archivo editable «Mentelyx: rediseño UX/UI Sprint 03» (`VRGGWdEn6jLrERlIQPYj74`) contiene:
- 8 pantallas reales capturadas como capas: inicio, crear cuenta, planes, panel, espacio con cita y conversaciones a 1440 px, y panel y espacio a 375 px.
- 7 láminas del sistema de diseño generadas con el CSS de producción.

Limitaciones del archivo:
- Son capas planas, no componentes de Figma con variantes ni variables.
- La conversión superpone el texto con chips de cita en línea y pierde las marcas de las casillas y el fondo de puntos.

**Pendiente:**
- El logotipo aprobado.
- La validación de la tipografía (Lexend y Source Serif 4).
- La revisión final de Hallmark en un contexto nuevo (requiere un subagente, que no se lanzó por la regla de CLAUDE.md).
- La auditoría con axe-core: no está instalada; se usaron comprobaciones propias de contraste, nombres, foco y objetivos.
- El modo oscuro solo se revisó en 4 pantallas.
- Componentes de Figma con variantes.
- El lienzo real del motor visual (I-2).

**Ajuste posterior (misma fecha), por indicación del propietario:** se retiraron de la interfaz los avisos «Demostración del Sprint 03» y «datos ficticios», y las referencias a incrementos (I-1, I-2, I-4, I-7). Lo pendiente ahora se presenta como «Próximamente». La biblioteca pública deja de mostrar recursos de ejemplo y presenta un estado vacío. Se mantiene la etiqueta de proveedor de cada respuesta del Tutor («Demostración (sin IA real)» con el proveedor simulado local), porque informa un hecho. Sigue vigente el bloqueo legal para datos reales (seguridad y autenticación, sección 7: términos, menores, retenciones y DPA). Verificado de nuevo en `http://localhost:8788`: recorrido de interfaz 18/18 y `humo-e2e.mjs` 16/16. Las láminas de Figma conservan los textos anteriores.

**Marca oficial (misma fecha):** se confirmó que la paleta es la oficial tal cual: #0A1F44, #84CC16, #969BA3, #FFFFFF y #000000 auxiliar. Los logotipos oficiales se entregaron en `marca/`.
- Integración: el búho acompaña al nombre en la cabecera, el pie, la barra lateral (también contraída) y la barra móvil, sobre una placa blanca en el azul marino. El logotipo completo aparece junto al formulario de acceso. El favicon es el `.ico` oficial y los iconos de la PWA ponen el búho sobre blanco.
- Se eliminó el monograma provisional `icono.svg`.
- Reglas y valores registrados en diseño de interfaces, sección 1.2.
- Verificado en `http://localhost:8788`: 52 capturas sin hallazgos, recorrido 18/18, `humo-e2e.mjs` 16/16 y sloplint con 0 FAIL.
- Observación para el equipo: los píxeles de los archivos del logotipo usan tonos cercanos pero no idénticos a la paleta, y los `.svg` no son vectoriales. No se modificaron.

**Dirección oficial de la interfaz (22/11/2026):** la UI se presenta como producto real, con prioridad en la calidad visual y la coherencia de marca. Esta dirección queda registrada en diseño de interfaces, sección 1.1, y sustituye a la regla anterior de mostrar las funciones pendientes.
- Se retiraron los últimos textos de avance: «Próximamente» en el lienzo y en la carga de fuentes, y «estará disponible próximamente» en el pago y en la nota de Docente Live.
- La imagen de la portada se encuadró en las citas y el pasaje citado.
- Siguen visibles los estados vacíos reales, los errores, los límites, la retención y la etiqueta del proveedor de cada respuesta del Tutor.

**Rediseño premium de la interfaz (22/11/2026, Claude Code, con Hallmark y frontend-design):**
- **Portada:** rehecha. Hero en azul marino con un búho 3D generado con Higgsfield a partir del logotipo oficial: una sola generación de 2 créditos (de 10), original en `marca/generado/`. Le siguen una captura real del cuaderno, los pasos, la privacidad, los planes y el cierre. Lleva entrada orquestada, apariciones al desplazar, transición entre páginas e inclinación del búho al mover el puntero, todo sin movimiento con `prefers-reduced-motion`.
- **Acceso:** panel con el búho 3D y hechos reales del producto, logotipo completo junto al formulario y botón para mostrar u ocultar la contraseña.
- **Panel del estudiante:**
  - continuar en el Tutor;
  - accesos rápidos reales (nuevo espacio, agregar fuente con `?agregar=1`, preguntar con `?preguntar=1`, conversaciones);
  - espacios en tarjetas, tus fuentes con su estado, conversaciones recientes y recursos del mes.
- **Marco de la aplicación:** barra superior con la ruta y un buscador (Ctrl + K) sobre los espacios y las secciones. La barra lateral se agrupa en Estudio, Espacios privados, Explorar y Cuenta.
- **Tutor como cuaderno:**
  - las citas fijan su pasaje junto a la hoja, unido por el hilo de cita;
  - resaltados con la API CSS Custom Highlight y notas por párrafo, guardados en este navegador y borrados al cerrar sesión;
  - selección por región o lazo, cuyos fragmentos viajan en la pregunta;
  - barra contextual sobre la selección: resaltar, anotar, preguntar y copiar.
- **Fallos corregidos:**
  - «Salir» no cerraba sesión desde el 21/11: el `onClickCapture` deshabilitaba el botón y React omitía el `onClick`. Lo detectó el recorrido de interfaz.
  - Antes de la hidratación, los formularios con `onSubmit` podían enviarse de forma nativa con los datos en la URL. Ahora el botón se habilita al hidratar y los formularios declaran `method="post"`.
- **Verificación en `http://localhost:8788`:**
  - typecheck (3 proyectos), lint y 39/39 pruebas unitarias;
  - `humo-e2e.mjs` 16/16;
  - sloplint con 0 FAIL, conservando campos 7/7, manejadores 3/3 y enlaces 10/12, con 2 sustituciones registradas;
  - 52 capturas sin desbordamientos ni controles sin nombre;
  - recorrido de interfaz 22/22;
  - ningún texto de proceso visible en 9 rutas.
- **Pendiente:**
  - la selección por región y lazo no tiene equivalente de teclado;
  - los resaltados y las notas no se sincronizan entre dispositivos;
  - las láminas de Figma no se actualizaron en esta pasada;
  - en local, el Tutor responde con el proveedor simulado («Respuesta de demostración»), un texto que genera el backend y que desaparece con Gemma;
  - la frase que verifica `humo-e2e.mjs` en `/` se conserva solo en la meta descripción.

**Ajuste de la portada y el acceso (22/11/2026), por indicación del propietario:**
- **Copy:** reescrito con tono inspirador. El titular pasa a «Convierte tus apuntes en conocimiento».
- **Hero:** se retiraron el fondo de puntos y el búho 3D (rechazado: era el logotipo extruido). El hero queda centrado, con luz de estudio en azul marino y el producto real en una pantalla en perspectiva.
- **Acceso:** login y registro centrados.
- **Rutas:** alias `/dashboard`, `/login` y `/registro` en `next.config.ts`, y script `scripts/levantar-local.sh` para levantar el entorno local.
- **Pendiente:** el render esculpido estilo Blender con Higgsfield. La generación fue bloqueada por el control de permisos de consumo de créditos y espera la autorización explícita del propietario (2 créditos; quedan 8).
- **Verificación:** recorrido de interfaz 22/22, `humo-e2e.mjs` 16/16, typecheck y lint correctos, y ningún texto de proceso visible.

**Búho esculpido en el hero (23/11/2026), con autorización expresa del propietario:**
- **Generación:** una sola imagen con Higgsfield (`gpt_image_2_6`, 2k, fondo transparente), con el logotipo oficial como referencia de estilo. Costó 2 créditos y quedan 6. Es un render tipo Blender: figura volumétrica de placas de cerámica azul marino, cejas en V de esmalte verde limón y un cerebro de vidrio azul y metal gris con trazas de circuito.
- **Archivos:**
  - el original está en `marca/generado/buho-esculpido-higgsfield.png`;
  - los derivados WebP recortados con transparencia son `frontend/public/marca/buho-esculpido-960.webp` (188 KB) y `-560.webp` (77 KB).
- **Diseño:**
  - **Escritorio:** hero en dos columnas, con el texto a la izquierda y el búho a la derecha.
  - **Móvil y tableta:** el búho va sobre el titular.
  - **Luz y sombra:** un foco de estudio detrás de la figura y una sombra de apoyo, con los tokens `--color-foco-figura` y `--color-sombra-piso`. Sin halo ni brillo.
  - **Movimiento:** entrada suave y flotación lenta; ambas se desactivan con `prefers-reduced-motion`.
  - **Captura del producto:** sigue debajo y ahora carga en diferido.
  - **Accesibilidad y marca:** la imagen es decorativa (`alt=""`, `aria-hidden`) y no sustituye al logotipo.
- **Verificación:**
  - typecheck, lint y `pnpm test` (39/39) correctos;
  - sloplint sin FAIL; se conservan los 7 de 7 campos, los 3 de 3 manejadores y 10 de 12 enlaces, con 2 retirados y registrados;
  - `humo-e2e.mjs` 16/16;
  - 52 capturas en 375, 768, 1280 y 1440 px sin desbordes ni errores de consola;
  - ningún texto de proceso visible en 9 rutas;
  - recorrido de interfaz 22/22 en la segunda ejecución. En la primera, justo después de reiniciar la web, el paso «contraseña incorrecta» no encontró el mensaje en 8 s; la API respondió 401 correctamente.

**Pruebas manuales de la API con Thunder Client (23/11/2026):**
- **Colección:** `tests/api/thunder-client/mentelyx-api.thunder-collection.json`, con 37 solicitudes en 6 carpetas: cuenta y sesión, espacios y fuentes, Tutor, plan, casos de error y autorización, y cierre.
- **Entorno:** `mentelyx-local.thunder-environment.json`, con base `http://localhost:8787/api/v1`, correos sintéticos `@example.com` e identificadores que se guardan en cada respuesta.
- **Verificación:** un ejecutor equivalente (variables, cookie de sesión y pruebas de código y de `json.error.code`) dio 36 de 37 contra la API local.
- **Hallazgo:** `POST /espacios/{id}/fuentes` con la misma `Idempotency-Key` y otro cuerpo responde `202` con `repetida: true` y devuelve la fuente anterior.
  - El diseño de la API (sección 7, catálogo de errores) exige `422 CLAVE_IDEMPOTENCIA_REUTILIZADA`.
  - `POST /tutor-ia/consultas` sí cumple.
  - Causa: `espacios.use-cases.ts` solo compara el espacio de la operación previa, no el cuerpo.
  - Queda pendiente de autorización para tocar el backend.

**Reorganización del frontend por funcionalidades (25/11/2026), aprobada por el propietario:**
- **Respaldo:** commit local `5ab6a0e` en la rama `reorganizacion-frontend`, sin push. Es la primera vez que el código entra en git: 188 archivos de `frontend`, `backend`, `packages`, `scripts`, `tests`, `.github` y la configuración del monorepo.
  - Quedaron fuera la documentación en curso, `.hallmark`, `marca` y `backend/src/atlas-credentials.env`.
  - Ese archivo tiene credenciales reales de MongoDB Atlas. Se añadió `*.env` a `.gitignore` para que no se versione.
- **Movimientos:** 14 archivos con `git mv`, según la tabla aprobada:
  - componentes de cuenta → `features/auth`;
  - `espacios.tsx` → `features/espacios`;
  - `panel-tutor.tsx` y `markdown.tsx` → `features/tutor`;
  - `cuaderno.tsx` → `features/lienzo`;
  - marco, buscador y cabecera → `features/navegacion`;
  - `lib/planes.ts` → `features/planes`;
  - íconos, marca y movimiento → `components/ui`;
  - `hidratado.ts` → `hooks`.
- **Lo que no cambió:** las rutas de `src/app`, `middleware.ts` y `lib/api-cliente.ts` y `lib/api-servidor.ts`.
- **Código nuevo:** un `index.ts` por funcionalidad como API pública. Solo se actualizaron los imports, sin cambios de lógica.
- **No se crearon** carpetas vacías (opción A). La separación de `features/*/api` y Three.js o R3F quedan para después.
- **Documentación:** la sección 4 del [diseño de interfaces](../../03-diseño-de-software/diseño-externo/03-diseño-de-interfaces-y-flujos.md) pasa a la versión 2.3, con la estructura vigente, las reglas de importación y la correspondencia con la propuesta anterior.
- **Verificación:**
  - typecheck de los 3 proyectos, lint y `pnpm test` (39/39) correctos;
  - sloplint sin FAIL y con los elementos conservados intactos;
  - `opennextjs-cloudflare build` sin errores;
  - `humo-e2e.mjs` 16/16;
  - recorrido de interfaz 22/22;
  - 52 capturas sin desbordes ni errores de consola;
  - ningún texto de proceso visible en 9 rutas.
- **Incidencia:** Docker Desktop se cerró solo durante una primera ejecución del recorrido (4/22, el navegador no alcanzaba la web). Se reinició y la repetición dio 22/22.

**Limpieza del frontend (25/11/2026), aprobada por el propietario (10 de 10 puntos):**
- **Archivos y carpetas eliminados:**
  - `public/marca/mentelyx-buho.png`: copia PNG sin uso; el logo usa la `.webp`.
  - `frontend/.next` (110 MB) y `frontend/.open-next` (1,6 MB): builds del 21/11, hechas en Windows y ya obsoletas. Como `next-env.d.ts` importa `.next/types`, esos tipos se regeneraron con `next typegen` (29 KB).
- **Reglas CSS sin uso eliminadas:**
  - `.mensaje-aviso, .aviso`, `.pie-pagina` y `.panel-titulo` en `globals.css`;
  - `.container` y `.figure` en `base.css`.
  - Ninguna se construía de forma dinámica.
  - Los tokens `--color-warning-wash`, `--color-warning-edge` y `--container` quedan sin uso. Se conservan como parte de las escalas del sistema de diseño, igual que `--color-success`, `--text-display-s` y `--z-base`.
- **Fuera del repositorio versionado:**
  - las capturas de pasadas anteriores (`.hallmark/after` a `after4` y `recorrido` a `recorrido4`, unos 30 MB);
  - el render rechazado `marca/generado/buho-3d-higgsfield.png`.
- **Se conservan:**
  - `.hallmark/punto-control-2026-11-21`, `before`, `before.json`, `after5` y `recorrido5`;
  - `tsconfig.tsbuildinfo`, `next-env.d.ts`, `cloudflare-env.d.ts` y `node_modules`.
- **Verificación:**
  - typecheck, lint y `pnpm test` (39/39) correctos;
  - sloplint sin FAIL y con los elementos conservados intactos;
  - build sin errores;
  - `humo-e2e.mjs` 16/16;
  - recorrido de interfaz 22/22;
  - 52 capturas sin desbordes ni errores de consola;
  - 9 rutas sin texto de proceso.

## 16. Mentelyx V1, fase 1: sistema editorial y landing (25/11/2026, Claude Code)

**Instrucción:** el propietario definió el alcance de Mentelyx V1 para el frontend (Aprendizaje y Preparación de exámenes; Studio pospuesto; tutorías humanas sin presentarse como disponibles) y pidió ejecutar la fase 1 de diez: auditoría, identidad, sistema de diseño y landing completa. El alcance y el sistema quedan registrados en [diseño de interfaces, sección 1.3](../../03-diseño-de-software/diseño-externo/03-diseño-de-interfaces-y-flujos.md). Sin commits, pushes ni despliegues. No se tocaron el backend, las migraciones, los contratos ni el dashboard.

**Implementado:**
- **Sistema editorial:** retícula de 12/8/4 columnas, escala tipográfica fluida, ritmo entre secciones, movimiento y colores semánticos de figuras, en `tokens.css`; utilidades `.marco`, `.reticula` y textos en `globals.css`. Las reglas de la portada anterior se retiraron.
- **Landing** (`features/marketing`), en este orden:
  - hero 6 + 6 con el búho esculpido y una lámina técnica que se dibuja al cargar;
  - «Todo empieza con una pregunta», con seis preguntas y una lámina persistente: perfil NACA 2412 calculado, circulación doble, radios de Schwarzschild, poder de compra con inflación, ecuación paso a paso y La gran ola;
  - pizarra con la derivada de x² (la secante se transforma en tangente y el Tutor señala el paso 3);
  - motor de cuatro tiempos en 3D, con despiece real, ciclo de 720° y cinemática biela-manivela exacta;
  - un universo de conocimientos;
  - con tus materiales o sin ellos, con las cuatro procedencias;
  - preparación de exámenes: ocho pasos que señalan su zona en un espacio de ejemplo ilustrativo;
  - cómo funciona, con dudas frecuentes;
  - cierre y pie con créditos de recursos.
- **Cabecera:** Aprendizaje, Cómo funciona, Preparación de exámenes, Planes, Iniciar sesión y Comenzar. Menú desplegable por debajo de 70 rem. Nuevo `useSesion` en `features/auth`.
- **SEO:** título, descripción, canónica, Open Graph y Twitter con imagen real del hero (`public/og/`), `robots.txt` y `sitemap.xml`. El origen sale de `NEXT_PUBLIC_SITIO_URL`; sin dominio contratado, el valor local es `http://localhost:8788`.
- **Dependencias:** `three` 0.187.0, `@types/three` 0.187.0 y `katex` 0.19.1, con versión exacta y licencia MIT.
- **Recurso externo:** La gran ola (The Met, JP1847), de dominio público y en Open Access CC0, verificado en la API de la colección y en el repositorio oficial `metmuseum/openaccess`.
- **Prueba de humo:** `scripts/humo-e2e.mjs` comprueba ahora «Todo empieza con una pregunta» en `/`, en lugar del titular anterior.

**Verificación ejecutada:**

| Prueba | Resultado |
|---|---|
| `pnpm typecheck` (3 proyectos), `pnpm lint`, `pnpm test` | OK, 0 avisos, 46/46 |
| `opennextjs-cloudflare build` (contenedor) | OK; `/`, `robots.txt` y `sitemap.xml` estáticos |
| `humo-e2e.mjs` contra `http://localhost:8788` | 16/16 |
| Capturas en Chrome a 1920, 1440, 1280, 1024, 768, 390 y 360 px, en claro, oscuro y movimiento reducido | Sin desbordamiento horizontal. Consola: solo el 401 esperado de `/auth/sesion` sin sesión y el aviso de una precarga de React del logotipo del registro |
| Jerarquía | Un h1 y ningún salto de nivel |
| WebGL | Carga diferida verificada: Three.js no entra en la carga inicial |
| Rendimiento medido en local (Worker en 8788, Brotli, sin caché) | Escritorio: LCP 0,74–1,64 s y CLS ≤ 0,0001. Móvil con CPU ×4 y 1,6 Mbps / 150 ms: LCP 4,1–5,5 s y CLS ≤ 0,0002, **por encima del objetivo de 2,5 s** |

**Optimizaciones medidas:**
- Fuentes solo con el subconjunto latino, sin eje óptico y sin precargar la serif: de seis archivos precargados (~527 KB) a uno (Lexend, 39 KB).
- Texto del hero sin animación de entrada.
- Figuras de la lámina de escritorio montadas solo en cliente.
- Límites `Suspense` por sección y `content-visibility` bajo el hero.

**Pendiente y decisiones abiertas:**
- **LCP móvil.** Lo limita la hidratación de las islas interactivas con la CPU limitada. Propuesta: hidratar la narrativa y las demostraciones solo al hacerse visibles y medir en el borde real de Cloudflare con datos de campo.
- **Funciones sin construir.** La landing describe el alcance de V1, pero la pizarra adaptativa, los modelos 3D, la preparación de exámenes y las carpetas aún no existen en la aplicación privada (fases 3 a 8). No publicarla comercialmente antes.
- **Armonización documental.** La [instrucción maestra](instruccion-maestra.md), el README, los RF y las ADR siguen describiendo Studio, docentes y aulas como alcance. Necesitan una ADR o una actualización autorizada.
- **Planes y registro.** `/planes` sigue mostrando los planes docentes. `?objetivo=examen` en el registro aún no se usa (fase 2).
- **Páginas legales.** No existen privacidad, términos ni accesibilidad, y el pie no las enlaza.
- **Archivo de Next.** `next dev` 16.4 genera `frontend/AGENTS.md`; se retiró. Para evitarlo, `agentRules: false` en `next.config.ts`, pendiente de autorización.
- **Accesibilidad.** No hay auditoría con axe-core ni con lectores de pantalla reales.

## 17. Mentelyx V1: consolidación de la fase 1 y fases 2 y 3 (25/11/2026, Claude Code)

**Instrucción:** el propietario aceptó la fase 1 y autorizó:
- la ADR del alcance de V1;
- `agentRules: false`;
- la consolidación de la landing (rendimiento móvil y accesibilidad);
- las fases 2 (autenticación) y 3 (inicio, navegación y carpetas).

No se modificó el backend: otro agente trabaja en él. Tiene en curso un módulo de preparación de exámenes con un único plan por cuenta, que solo se leyó.

**Decisiones y documentación:**
- [ADR-093](../../01-analisis-de-sistema/07-decisiones-arquitectonicas.md), sección 12: alcance de V1. Las decisiones pospuestas (ADR-045, 046, 051, 081, 087 y 088, y en parte ADR-080, 084 y 091) quedan marcadas en su fila, sin borrarse.
- [Diseño de API, sección 12](../../03-diseño-de-software/diseño-externo/02-diseño-de-api-y-contratos.md): contratos propuestos para carpetas, varias preparaciones por cuenta y recuperación de contraseña. Incluye el conflicto con el backend en curso y una solución compatible.
- Armonizados: el README (sección 1), CLAUDE.md, el SDD (sección 1) y el diseño de interfaces (secciones 1.3 y 4).
- `AGENTS.md` no se modificó: se comparte con Codex y no se tocó sin coordinación. Conviene añadirle una línea con la referencia a ADR-093.

**Landing:**
- **Flujo público:** `/planes` muestra solo los planes de aprendizaje y `/biblioteca` sale del flujo público y del sitemap (no se indexa).
- **Llamadas a la acción:** llevan su intención (`objetivo=aprendizaje` o `objetivo=examen`) y se añadió una tras la sección de disciplinas.
- **Pies de figura:** sin la numeración académica.
- **Texto revelado por el desplazamiento:** pasa de golpe a visible, sin opacidad intermedia.
- **Rótulo** «Ejemplo ilustrativo» visible en la maqueta de examen.

**Rendimiento (causa medida con trazas de Chrome, no supuesta):**
- La hidratación no era la causa principal: con el JavaScript bloqueado el LCP no cambiaba.
- **Lo que pesaba:**
  - las maquetaciones en frío y las provocadas por la llegada de cada fuente;
  - el reparto del ancho de banda entre el búho, las fuentes en serie, las fuentes de KaTeX y el JavaScript;
  - 35 KB de CSS de la aplicación cargados en la landing.
- **Cambios:**
  - CSS de la aplicación separado en `(aprendizaje)/aplicacion.css`;
  - islas con hidratación por proximidad (`islas.tsx`);
  - `content-visibility` por sección y por paso;
  - búho de 320 px para móvil y logotipos redimensionados (26 KB a 3,2 KB y 76 KB a 18 KB);
  - sin el selector `html:has()`;
  - escena 3D creada en un momento ocioso y con un entorno de reflejos menor en móvil;
  - corte 2D del motor como estado inicial antes del 3D.
- **Mediciones locales** (sin medición en Cloudflare):

| Condiciones | Antes (fase 1) | Después |
|---|---|---|
| Móvil, CPU ×4 y 1,6 Mbps / 150 ms, Worker local | LCP 4,1–5,5 s | LCP 1,28–2,16 s |
| Mismo móvil, servidor estático tipo CDN | — | LCP 1,71–2,29 s |
| Escritorio, servidor tipo CDN | LCP 0,74–1,64 s | LCP 0,47–0,56 s |
| CLS | ≤ 0,0002 | ≤ 0,0001 |
| INP de laboratorio (interacciones reales con CPU ×4) | 304 y 536 ms | 112, 256 y 200 ms |

- **Ruido:** durante parte de la sesión el equipo estuvo muy cargado (MongoDB al 101 % de CPU) y las mismas mediciones variaron hasta 3 s. Las finales se tomaron con el equipo descargado.

**Fase 2, acceso:**
- Dos zonas en escritorio y el formulario primero en móvil.
- Intención conservada con validación de `siguiente` (lista cerrada, sin redirecciones abiertas; 5 pruebas unitarias).
- Errores por código de la API y estado de sesión ya iniciada.
- No hay recuperación de contraseña ni verificación de correo: no tienen soporte en el backend.

**Fase 3, espacio personal:**
- Rutas `/inicio`, `/aprendizaje`, `/examenes`, `/fuentes` y `/configuracion`.
- Navegación con los dos módulos separados.
- Carpetas independientes por módulo (`features/carpetas`, con 5 pruebas del árbol).
- Lo que depende de un backend inexistente (carpetas y preparaciones) informa de que no está disponible. Sin datos simulados ni `localStorage`.

**Verificación:**

| Prueba | Resultado |
|---|---|
| `pnpm typecheck` (3 proyectos), `pnpm lint`, `pnpm test` | OK, 0 avisos, 56/56 |
| OpenNext build y `humo-e2e.mjs` | OK y 16/16 (la aserción de `/planes` ahora exige que no haya planes docentes) |
| Recorrido de interfaz | 10/10, 0 excepciones: registro con intención, credenciales incorrectas, empezar un tema real, menú, eliminación con confirmación, búsqueda, salida y redirección sin sesión |
| axe-core 4.14.0 (WCAG 2.0/2.1/2.2 A y AA) en 13 vistas | 0 violaciones tras corregir el nombre del botón «Buscar» en móvil, un defecto previo |
| Contraste por tokens | 30 pares por encima de 4,5:1 (mínimo 5,57:1) |
| Teclado | 8/8 |

No se declara conformidad completa con WCAG: faltan las pruebas con lectores de pantalla reales.

**Evidencias:** en `.hallmark/v1-fase2-3/`. Las capturas «con-contrato» usan respuestas del contrato propuesto interceptadas solo en el navegador de prueba; no son datos del producto.

**Pendiente:**
- el backend de carpetas, de varias preparaciones y de la recuperación de contraseña (diseño de API, sección 12);
- `nombre` y `correo` en la sesión;
- INP por debajo de 200 ms de forma consistente (crear la escena 3D en un Worker con OffscreenCanvas);
- medición en el borde real de Cloudflare;
- renombrar «Mis espacios» como «Temas» en `/espacios`, en la fase 4;
- el detalle de cada preparación, en la fase 7.

## 18. Revalidación de hallazgos originales F01–F04 (25/11/2026, Copilot)

Esta entrada actualiza la evidencia local sin reescribir los estados históricos de las secciones 12–17. El detalle por criterio y la limitación de cada prueba están en [EVIDENCIAS](../../_auditoria/EVIDENCIAS.md); el punto activo de continuidad está en [ESTADO](../../_auditoria/ESTADO.md).

| Hallazgo / puerta | Verificación ejecutada | Resultado |
|---|---|---|
| F01, limitación de autenticación | Integración PostgreSQL de M1 (4/4) y typecheck backend | Límite compartido por correo/IP, 429/`Retry-After`, rechazo sin IP y fallo cerrado. Staging debe validar la cabecera real y el umbral provisional por IP |
| F02, Origin/CSRF | CSRF unitarias 7/7, Workers 5/5, integración PostgreSQL y Chromium local | Cookies HttpOnly/SameSite=Lax en navegador local; origen/token inválidos no mutan; preflight cross-origin es bloqueado; logout autorizado revoca sesión. No hay prueba staging/producción |
| F03, periodos M5 | `idempotencia-p0.integration.test.ts` (12/12) | Restricción EXCLUDE impide solapes; repeticiones exactas idempotentes, incompatibles rechazadas, contigüidad admitida |
| F04, ARQ-01/MIG-04/PR-INF-01 y controles I-0 | `pnpm arq` (6/6), `pnpm db:verificar` (13/13), Workerd (5/5), MVP vertical (22/22) | Autorización por recurso y presupuesto negativo verificados. CI GitHub, reinstalación limpia desde lockfile y build OpenNext E2E no se ejecutaron; I-0 sigue sin declararse terminado |

El servidor Wrangler temporal usado para la prueba de navegador fue detenido. MIG-04 creó y eliminó únicamente su base temporal local generada; no se ejecutaron migraciones remotas, despliegues ni operaciones sobre bases existentes.

## 19. Mentelyx V1, fases 4 a 6: núcleo educativo (25-26/11/2026, Claude Code)

**Instrucción:** espacio educativo, sistema de bloques y acciones, pizarra matemática, renderizadores entre disciplinas, visor 3D, visor PDF e integración con el Tutor real. No se tocaron el backend, `AGENTS.md` ni Git.

**Funcionalidades nuevas del frontend:** `estudio`, `bloques`, `matematicas`, `visor-3d` (el motor de la landing se movió aquí; la landing lo carga por `@/features/visor-3d/escena`), `visor-pdf` y `experiencias`. Detalle en el [diseño de interfaces, sección 1.3](../../03-diseño-de-software/diseño-externo/03-diseño-de-interfaces-y-flujos.md).
- `/espacios/[id]` es el espacio educativo del tema, con la sesión estable en `?sesion=` y los bloques reconstruidos desde los mensajes reales. «Mis espacios» pasa a «Temas» y «Conversaciones» a «Sesiones», sin cambiar rutas.
- `/aprendizaje/experiencias/[clave]`: derivadas, motor, obra (Hokusai, The Met 45434, CC0), documento y galería. Contenido rotulado «Ejemplo ilustrativo»; el Tutor es el real.
- Recursos propios: `public/modelos/metano.glb` y `public/documentos/apuntes-derivadas.pdf` (la página 3 es una imagen, para el aviso sin OCR).
- Dependencia: `pdfjs-dist` 6.5.438 (Apache-2.0, 01/11/2026); sus archivos estáticos en `public/pdfjs/6.5.438/`, excluidos del lint. MathLive evaluada y no incorporada.
- Configuración compartida: alias `@/` del frontend en el proyecto «unitarias» de `vitest.config.ts`.

**Contratos:** [diseño de API, secciones 12.4 a 12.8](../../03-diseño-de-software/diseño-externo/02-diseño-de-api-y-contratos.md): bloques y acciones del Tutor, guardado del estado de la sesión, PDF como fuentes, actividades y progreso, y la reafirmación de varias preparaciones.

**Verificación:**

| Prueba | Resultado |
|---|---|
| `pnpm typecheck` (3 proyectos), `pnpm lint`, `pnpm test` | OK, 0 avisos, 117/117 (61 nuevas: analizador, derivada, bloques, acciones, adaptador del Tutor, experiencias, búsqueda PDF y primera pregunta) |
| OpenNext build y `humo-e2e.mjs` | OK y 16/16 |
| Recorrido de interfaz (escritorio, 1024, 768 y 390 px, Tutor real) | 63/63, consola sin errores |
| axe-core 4.14.0 en 9 vistas | 0 violaciones |
| LCP móvil de la landing (9 corridas, Worker local) | 1,72–3,32 s; las 3 lentas con 750–920 ms de script por contención de CPU del equipo y los mismos 326 KB; CLS ≤ 0,0001 |
| INP de laboratorio (CPU ×4) | 64–232 ms por interacción. La 2.ª y 3.ª pulsación del deslizador de la pizarra no produjeron fotogramas en Chrome sin interfaz: medición no fiable, pendiente con pantalla real |

No se declara conformidad completa con WCAG. **Evidencias:** `.hallmark/v1-fase4-6/`.

**Pendiente:** backend de las secciones 12.1 a 12.7; medir INP con pantalla real o RUM (no migrar a OffscreenCanvas: los perfiles atribuyen el costo a React, no a la escena 3D); medición en el borde de Cloudflare; añadir la referencia a ADR-093 en `AGENTS.md` coordinándolo con Codex.

## 20. Mentelyx V1, fases 7 a 9: exámenes, evaluaciones y configuración (26/11/2026, Claude Code)

**Auditoría:**
- El backend de otro agente añadió en M3 (`evaluaciones-aprendizaje`, sin versionar) una preparación real: objetivo, plan determinista, completar actividad y seguimiento. Guarda **una preparación vigente por cuenta**, sin nombre ni asignatura.
- La autenticación ofrece registro, ingreso, salida y sesión (`usuarioId`, `expiraEn`).
- No hay `/preparaciones`, carpetas, banco de preguntas, intentos, tarjetas ni preferencias.
- No se modificaron archivos del backend, `AGENTS.md` ni Git.

**Entorno local:**
- El contenedor de pruebas tenía un backend anterior al módulo de preparación. Se copió en él el backend del repositorio, con respaldo previo en `/app/backend.respaldo-fase7`.
- Se aplicó la migración 0006 **solo a la base local de Docker** (`pnpm db:migrate`). No hubo migraciones remotas ni despliegues.

**Frontend:**
- `features/examenes`: preparaciones, interpretación local de la frase, temario, preguntas (`mentelyx.pregunta/v1`) y su corrección, simulacro, tarjetas, progreso, ejemplos ilustrativos, servicios y componentes. Tiene una segunda entrada, `servidor.ts`, para el SSR.
- `features/cuenta`: apariencia por dispositivo.
- `TutorEnLinea` en `features/estudio`.
- Rutas: `/examenes/nueva`, `/examenes/[id]` y `/examenes/[id]/estudiar/[tema]`. `/examenes?nueva=1` redirige a la creación.
- Tokens del modo oscuro forzado (`:root[data-tema]`) y regla de movimiento reducido elegido.
- Detalle en el [diseño de interfaces (versión 2.6)](../../03-diseño-de-software/diseño-externo/03-diseño-de-interfaces-y-flujos.md), sección 1.3. Contratos pendientes en el [diseño de API, secciones 12.9 y 12.10](../../03-diseño-de-software/diseño-externo/02-diseño-de-api-y-contratos.md).

**Verificación:**

| Prueba | Resultado |
|---|---|
| `pnpm typecheck` (3 proyectos), `pnpm lint`, `pnpm test` | OK, 0 avisos, 141/141 (24 nuevas: interpretación, fechas, temario, preguntas, corrección, equivalencia, simulacro, resultados, tarjetas, seguimiento y apariencia) |
| OpenNext build y `humo-e2e.mjs` | OK y 16/16 |
| Recorrido de las fases 7 a 9 (backend real local, escritorio, 1024 y 390 px) | 55/55, consola sin errores; los únicos 404 son los de `/preparaciones` y `/carpetas`, la detección prevista de contratos que aún no existen |
| Regresión de las fases 4 a 6 | 63/63 |
| axe-core 4.14.0 en 11 vistas, dos de ellas en tema oscuro | 0 violaciones |

No se declara conformidad completa con WCAG. **Evidencias:** `.hallmark/v1-fase7-9/`.

**Pendiente:**
- el backend de las secciones 12.1, 12.2, 12.9 y 12.10;
- vincular las sesiones del Tutor a la preparación;
- el diagnóstico inicial, que depende de un banco real;
- INP con pantalla real;
- medición en Cloudflare;
- la referencia a ADR-093 en `AGENTS.md`, coordinándola con Codex;
- restaurar el contenedor si el otro agente lo necesita con su versión anterior.

## 21. Mentelyx V1, fase 10B: auditoría integral y refinamiento del frontend (26/11/2026, Claude Code)

**Alcance:** auditoría renderizada, corrección y consolidación, sin ampliar el alcance de V1. No se modificó el backend ni `AGENTS.md`, no hubo migraciones, commits, push ni despliegues, y no se restauró el respaldo del contenedor.

**Entorno local:**
- El backend del contenedor es idéntico al del repositorio: mismo hash del árbol `src` y 7 migraciones aplicadas en local, igual que en `backend/drizzle`.
- Ningún otro agente cambió archivos desde la sección 20.
- El respaldo `/app/backend.respaldo-fase7` contiene `atlas-credentials.env`: es local, pero conviene borrarlo cuando el agente del backend lo confirme.
- El proveedor simulado del Tutor local responde «En el entorno de demostración no hay un modelo…»: es texto del backend local, no de la interfaz.

**Defectos encontrados y corregidos:**

| Defecto | Corrección |
|---|---|
| La landing anunciaba como disponibles el diagnóstico, el plan adaptativo, los simulacros sobre la propia preparación, las carpetas, la biblioteca, las fuentes externas y las citas por página | Textos y maqueta de exámenes alineados con lo que existe hoy (plan por temas, estudio y ejercicios con el Tutor, seguimiento). La escena y la animación no cambiaron |
| Migas de la barra superior con «Inicio» en Exámenes y en las experiencias, y duplicadas en los temas | `navegacion/migas.ts`, con 2 pruebas. La barra nombra el módulo y cada pantalla mantiene su ruta |
| Dos experiencias distintas para una sesión (`/tutor/[id]` con el panel anterior) | `/tutor/[id]` usa el espacio educativo (con las fuentes de su tema si lo tiene); las citas muestran un extracto |
| La barra lateral no se contraía en las experiencias ni en el estudio de un examen | Se contrae en todas las pantallas del espacio educativo |
| `/fuentes` prometía citas «de la página» | «Del pasaje» |
| Encabezados de Planes desalineados respecto de sus cifras | Alineación por especificidad |
| «Ver todo seguido» deshabilitado con un solo bloque | Se oculta |
| La corrección de expresiones se presentaba como «equivalencia numérica» | «Equivalencia aproximada por evaluación numérica (no simbólica)», con el intervalo, sin dominio ni procedimiento; 2 pruebas documentan los límites |
| El visor 3D creaba el contexto WebGL dentro del ciclo de pintado | Creación en un momento ocioso; sin mejora medible concluyente |

**Verificación:**

| Prueba | Resultado |
|---|---|
| `pnpm typecheck` (3 proyectos), `pnpm lint`, `pnpm test` | OK, 0 avisos, 145/145 (4 nuevas) |
| OpenNext build y `humo-e2e.mjs` | OK y 16/16. Una compilación falló una vez al descargar Source Serif 4 desde Google Fonts y pasó al reintentar |
| Barrido renderizado: 23 vistas en 1920, 1440, 1280, 1024, 768, 390 y 360 px | Sin desbordes horizontales; 32 enlaces internos sin 404 ni 5xx; migas correctas en todas las pantallas |
| Regresiones | Espacio educativo 63/63; exámenes y configuración 55/55 |
| Teclado y foco | 17/17: foco visible, foco en la pregunta al empezar, diálogo modal con Escape y retorno del foco, aviso al salir de un simulacro en curso, pestañas con flechas, menú móvil y movimiento reducido |
| axe-core 4.14.0 | 0 violaciones en las vistas auditadas, incluidas la landing y el ingreso en oscuro. En la landing en claro, 4 nodos de contraste del motor fuera de pantalla resultaron ser un **falso positivo**: con `content-visibility: auto` axe no resuelve el fondo; con la sección visible hay 0 |
| INP de laboratorio (390 px, CPU ×4, Event Timing) | Responder o comprobar: 0–224 ms. Marcar y resumen: 128–352 ms. Siguiente pregunta: 168–344 ms. **Empezar una práctica o un simulacro: 232–1192 ms**; el costo es sobre todo maquetación (133–236 ms) y estilos (59–80 ms), frente a 64–138 ms de script |
| LCP | Sin cambios en la ruta crítica de la landing (solo textos); no se volvió a medir |

No se declara conformidad con WCAG: no hay lector de pantalla en el entorno. Quedan pendientes NVDA o JAWS en el espacio educativo, el simulacro con temporizador y el visor PDF, y TalkBack o VoiceOver en móvil.

**Evidencias:** `.hallmark/v1-fase10b/`: barrido, públicas (también en oscuro), educativas, evaluación y resultados JSON.

**Estado por funcionalidad:**

| Clasificación | Funcionalidades |
|---|---|
| Integrada y persistente | Registro, ingreso y salida; temas; sesiones del Tutor y su continuidad; fuentes TXT y MD; plan de la preparación y completar actividades; seguimiento de actividad; plan y recursos del mes |
| Funcional localmente | Pizarra, bloques, acciones y recorridos; visor 3D; visor PDF (catálogo propio o archivo del equipo); lectura de obras; corrección de preguntas; práctica, simulacro y resultados de la visita; tarjetas; apariencia por dispositivo |
| Parcialmente integrada | Preparación (una por cuenta, sin nombre); estudio por tema con el contexto del examen en texto; temario (solo rehaciendo el plan) |
| Ilustrativa | Experiencias de Aprendizaje; preparaciones de ejemplo con banco de preguntas y tarjetas |
| Bloqueada por backend | Carpetas, varias preparaciones, banco propio, intentos guardados, diagnóstico, dominio estimado, anotaciones, PDF como fuentes, perfil, seguridad de la cuenta y preferencias de aprendizaje (diseño de API, 12.11) |

**V1 no está completa:** faltan las integraciones bloqueadas por backend.

**Pendiente antes del lanzamiento público:**
- política de privacidad, términos y condiciones, declaración de accesibilidad, página de créditos y datos comerciales (no se redactaron: requieren autorización);
- decidir si Planes debe seguir listando recursos sin interfaz todavía (razonamiento profundo, evaluaciones e ilustraciones), sin cambiar la información comercial aprobada;
- INP con pantalla real y RUM;
- medición en Cloudflare;
- pruebas con lectores de pantalla.

## 22. Cierre de la fase 10B y preparación de la integración (26/11/2026, Claude Code)

**Seguridad del entorno (para Codex, agente del backend):**
- Hay un archivo de credenciales reales de MongoDB Atlas en `/app/backend.respaldo-fase7/atlas-credentials.env`, dentro del contenedor local `mentelyx-build`.
- **Otras copias:**
  - `backend/src/atlas-credentials.env` en el repositorio: ignorada por `.gitignore` (`*.env`) y nunca versionada (`git log --all` sin resultados);
  - `/app/backend/src/atlas-credentials.env` en el mismo contenedor, porque la fase 7 copió `backend/src` completo con `docker cp`.
- No se abrió su contenido ni se copió a documentación, capturas o evidencias. Tampoco se borró el respaldo.
- **Pendiente de Codex:**
  - confirmar si el respaldo sigue siendo necesario;
  - buscar otras copias (imágenes, volúmenes, otros equipos);
  - evaluar si las credenciales estuvieron expuestas y si conviene rotarlas en Atlas.
- No se encendieron Docker ni los contenedores en esta intervención.

**Proveedor simulado:**
- El texto «En el entorno de demostración…» sale de `backend/src/modules/tutor-ia-rag/infraestructura/proveedor-simulado.adapter.ts`.
- `IA_PROVEEDOR` vale `simulado` por omisión (`backend/src/app.ts`) y nada lo impide en `staging` o `produccion`; solo el entorno `demostracion` de `backend/wrangler.jsonc` fija `workers-ai`.
- Corrección propuesta en el diseño de API, sección 12.11 (riesgos): fallar al iniciar con el simulado en esos entornos y guardar `ruta` en cada mensaje.
- El frontend no oculta nada: rotula la respuesta en vivo como «Demostración (sin IA real)».

**Comunicación comercial (autorizada):**
- En `/planes` y en Configuración, «Razonamiento profundo», «Evaluaciones de 15 preguntas» e «Ilustraciones» llevan la marca «Aún no disponible» y una nota: ningún módulo los consume.
- Precios, límites y beneficios no cambiaron, y una prueba nueva los fija.
- Las consultas generales, las técnicas y el almacenamiento sí son reales.
- No hay planes docentes ni Studio.

**Matriz de integración (diseño de API, 12.11):**
- Las 25 rutas de archivo son completas desde la raíz del repositorio y existen.
- Cada fila nombra el módulo responsable del backend (M1, M2, M3, M5 o M6), el contrato, el estado, lo que muestra la interfaz sin soporte y la prueba de aceptación.

**Rendimiento (análisis, sin cambios):**
- No hubo mejoras demostrables posibles: no se encendieron los contenedores para medir.
- Ya está cumplido, verificado en el código:
  - práctica y simulacro montan **solo la pregunta activa**;
  - la preparación monta solo la sección activa;
  - el visor 3D se crea en un momento ocioso y solo si la pregunta lo usa.
- Candidatos al costo de maquetación y estilos (133–236 ms) al empezar, por orden de probabilidad:
  1. primer uso de Source Serif 4 en el enunciado (`.pregunta-enunciado`), una fuente que se carga sin precarga (`preload: false` en `frontend/src/app/layout.tsx`, decidido por el LCP de la landing): descarga y vuelve a maquetar el documento;
  2. consultas de contenedor de `.bloque-educativo`, `.visor-3d` y `.visor-pdf`, que se evalúan al insertar un apoyo;
  3. el mapa del simulacro, con un botón por pregunta.
- **Plan para la fase 10C:**
  - traza con invalidaciones de maquetación y eventos de fuente en Chrome con pantalla, con y sin precargar Source Serif solo en `(aprendizaje)`;
  - aplicar únicamente lo que reduzca la medición.

**Páginas legales:** siguen pendientes la política de privacidad, los términos y condiciones, la declaración de accesibilidad y la página de créditos y licencias. No se redactaron ni se creó su estructura: falta la aprobación.

**Pruebas focalizadas:**
- `pnpm typecheck`, `pnpm lint` y `pnpm test`: 147/147.
- `next build` en el equipo, fuera de los contenedores: correcto.
- `/planes` renderizada en 1440 y 390 px: marcas visibles, 0 violaciones de axe, sin desborde.
- No se compiló OpenNext ni se ejecutó el humo: requieren el contenedor.

**Procedimiento de la fase 10C (por contrato que publique Codex):**
1. Inspeccionar el contrato.
2. Verificar su compatibilidad con la fila de la matriz 12.11.
3. Conectar el servicio frontend indicado.
4. Sustituir el estado provisional.
5. Probar persistencia y recuperación.
6. Verificar autorización (404 a otra cuenta).
7. Ejecutar pruebas de integración y regresiones.
8. Actualizar la fila de la matriz.

V1 sigue sin estar completa.

## 23. Mentelyx V1: backend e integración Full Stack (26/11/2026, Claude Code)

**Instrucción:** implementación backend e integración Full Stack definitiva para la presentación del 27/11/2026. Sin commits, push, despliegues ni operaciones sobre bases remotas.

**Recuperación:** rama `reorganizacion-frontend` (HEAD `8883a42`, dos commits sobre `main` = `origin/main` = `560de05`). Los cambios ajenos sin confirmar se conservaron y las eliminaciones staged (`docs.zip`, `.bkp`) no se tocaron. F01 (límite de autenticación) y F02 (Origin/CSRF), corregidos por Copilot, siguen vigentes y probados. F03 (periodos M5) está cubierto por `EXCLUDE` y la suite P0. La migración `0006` se verificó y no se duplicó.

**Implementado (detalle en el diseño de API, 12.1–12.11):**
- **M6:**
  - `IA_PROVEEDOR` no tiene valor por omisión fuera de `desarrollo`/`ci`; el simulado hace fallar el arranque en staging o producción; `deshabilitado` responde 503 sin reservar cuota.
  - Prompt `tutor-sistema/v2` con una sección `mentelyx` opcional que el servidor separa, expande y valida con el validador del cliente (14 tipos de bloque, 9 acciones). Bloques y `ruta` se guardan con cada mensaje.
  - Estado de la sesión con `If-Match`; sesiones vinculadas a una preparación.
  - Entorno `local-ia` en `wrangler.jsonc` para usar Gemma real.
- **M2:** carpetas por módulo (3 niveles, sin ciclos, nombre único sin distinguir mayúsculas, elementos solo de su módulo).
- **M3:**
  - varias preparaciones con nombre y asignatura (ADR-093) y temario editable que conserva el avance;
  - banco versionado en MongoDB, validado con `mentelyx.pregunta/v1`;
  - intentos con la hora del servidor y proyección sin soluciones;
  - calificación oficial única e idempotente;
  - rendimiento por tema, diagnóstico (solo en el servidor) y tarjetas SM-2.
- **M1:** nombre y correo en la sesión, `/cuenta/me`, preferencias, sesiones activas y cambio de contraseña que revoca las demás.
- **Compartido:** esquemas de bloques, acciones, preguntas y corrección movidos a `packages/contratos/src/educacion`. El frontend los reexporta sin cambiar su API.
- **Frontend:** Exámenes (práctica, simulacro, resultados e historial del servidor; temario), Configuración (perfil, seguridad y preferencias) y guardado del estado de los bloques. Las carpetas funcionaron sin cambios en la interfaz.
- **Datos:**
  - migración aditiva `0007`, aplicada solo al PostgreSQL local. Su única baja es el índice «una preparación activa», sustituido por decisión de ADR-093;
  - `preparar-mongo.mjs` crea los índices y el validador `$jsonSchema` de `question_banks`;
  - `scripts/sembrar-demo.mjs` crea los datos de demostración por la API.

**Verificación (todo en local; dobles del proveedor de IA, nunca Workers AI):**

| Prueba | Resultado |
|---|---|
| `pnpm typecheck`, `pnpm lint`, `git diff --check` | OK, 0 avisos |
| `pnpm test` | 153/153 (147 previas + 6 nuevas) |
| `pnpm test:integracion` (PostgreSQL y MongoDB reales) | 61/61 (51 previas + 10 de los flujos A, B y C) |
| `test:workers` | 5/5 |
| `pnpm db:verificar` (MIG-04) | 13/13: 8 migraciones, sin deriva |
| Build de OpenNext y `humo-e2e.mjs` | OK y 16/16 |
| `scripts/flujos-v1-e2e.mjs` por el frontend | 9/9; repetido tras reiniciar PostgreSQL, MongoDB y los Workers, con los datos intactos |
| Recorrido en Chrome (CDP, 1440 px) | 9/9 comprobaciones de interfaz; 1 error de consola esperado (401 de `/auth/sesion` antes de ingresar). Evidencias en `.hallmark/v1-integracion/` |

**No verificado o pendiente:**
- Workers AI real: falta `wrangler login`.
- MongoDB Atlas: el clúster rechaza el TLS desde este equipo; probablemente falta la IP en *Network Access*.
- PDF como fuente y OCR.
- Interfaz: vista de tarjetas sin conectar y anotaciones de PDF y obras sin guardar.
- Cuenta: recuperación y verificación por correo, y eliminación de la cuenta.
- Páginas legales (privacidad, términos, accesibilidad y créditos): sin redactar.
- Volumen nombrado de MongoDB en Compose: no se cambió antes de la demostración para no perder los datos sembrados.

**Seguridad de credenciales:**
- La URI de Atlas solo está en `backend/src/atlas-credentials.env`. Ese archivo está ignorado y nunca se versionó; no hay copias en el historial ni en `dist`.
- Hay dos copias más dentro del contenedor local `mentelyx-build`. No existen imágenes propias.
- Los permisos denegaron moverla fuera de `src` y borrar las copias del contenedor: queda para el propietario.
- La sincronización del contenedor excluye `*.env`.
- Rotar la contraseña de Atlas es recomendable por precaución, aunque no hay evidencia de exposición fuera de este equipo.

**Siguiente acción exacta:**
1. `wrangler login` y `wrangler dev --env local-ia` para probar Gemma.
2. Añadir la IP en Atlas.
3. Conectar las tarjetas.
4. Redactar las páginas legales.
5. Proponer los commits (todavía no se ha hecho ninguno).

## 24. Infraestructura real: NVIDIA, Neon y Atlas; tarjetas, PDF y páginas legales (27/11/2026, Claude Code)

**Protección previa:** respaldos de PostgreSQL (`pg_dump`, 42 tablas con datos) y de MongoDB (`mongodump`) en `E:\Mentelyx-respaldos\2026-11-26-local`, fuera del repositorio. Se compararon con los datos vivos: 1 banco y 86 conversaciones en los dos lados. El volumen anónimo de MongoDB es `8ddec12f…` (`/data/db`); no se tocó ningún volumen.

**Secretos:**
- Las credenciales de Neon y NVIDIA (`backend/src/.dev.vars.env`) y de Atlas (`backend/src/atlas-credentials.env`) se movieron a `backend/.secretos/`, fuera de `src` e ignorado por Git. En `.gitignore` se añadió `.secretos/` y se creó un `.dockerignore` en la raíz. Las dos copias antiguas de Atlas dentro del contenedor `mentelyx-build` se eliminaron; no queda ninguna.
- El perfil `externo` usa `backend/.dev.vars.externo`, que genera `scripts/preparar-perfil-externo.mjs` sin imprimir valores. Ese script elige la URL *pooled* de Neon por el host y convierte la URI SRV de Atlas en lista de semillas.
- Los nombres `DATABASE_URL` y `DIRECT_DATABASE_URL` del archivo del propietario están intercambiados respecto a su host; el script no depende de ellos.
- El usuario de Atlas tiene el rol `atlasAdmin`. Se recomienda crear uno con solo `readWrite` sobre `mentelyx` para la aplicación y rotar las credenciales, que estuvieron dentro de `src` y en un contenedor local.
- Perfiles: `local` (Docker, simulado), `local-ia` (Docker + Workers AI), `externo` (Neon + Atlas + NVIDIA) y `demostracion` (despliegue).

**NVIDIA (ADR-094):**
- `GET /models` lista 30 modelos para la cuenta.
- `google/gemma-3-12b-it` y `google/gemma-3-4b-it` responden 404 («Function not found for account»).
- `moonshotai/kimi-k3.1-pro` responde. Con razonamiento, gastó los 60 tokens en razonar y tardó 77 s; sin razonamiento, respondió en 36 s.
- Se implementaron el adaptador y 5 pruebas unitarias con dobles.
- **Inferencia real de extremo a extremo** (`scripts/tutor-real-e2e.mjs`): cuenta en Neon, fuente propia, conversación en Atlas; respuesta RESPONDIDA y FUNDAMENTADA con 1 cita, bloque `pasos` y acción `revelar-paso` validados en el servidor, recuperados con la ruta `nvidia`; **81 s**.

**Workers AI:** Wrangler está autenticado en este equipo, sin copiar tokens a contenedores. El binding remoto falla porque la cuenta **no tiene subdominio workers.dev**: es una acción pendiente del propietario.

**Neon:**
- PostgreSQL 18.7 con TLS verificado; base `neondb`, que estaba vacía; `vector` 0.8.7.
- Se aplicaron 0000–0007 con la conexión directa: 8 migraciones, 42 tablas, 7 esquemas.
- Verificado: EXCLUDE de M5, los 4 triggers del libro, semilla 6/40, HNSW e índices de M3 y de carpetas.

**Atlas:**
- Desde este equipo: DNS (con resolvedor explícito, porque el de Node apunta a 127.0.0.1), TLS, autenticación y ping en unos 2 s.
- Se crearon los índices, el TTL y el validador `$jsonSchema` con `preparar-mongo.mjs`.
- No se verificó la conectividad desde Cloudflare: las IP de salida de Workers no son fijas y no se abrió `0.0.0.0/0` en Network Access.

**Flujos con servicios externos** (API y frontend en Windows con el perfil `externo`; *bundle* OpenNext compilado en el contenedor):
- `sembrar-demo.mjs` sobre Neon y Atlas: 12 preguntas.
- `flujos-v1-e2e.mjs`: **9/9**, con latencias de 3 a 28 s por paso.

**Funcionalidades:**
- Tarjetas conectadas al servidor (SM-2, próxima fecha y pendientes de hoy).
- PDF como fuente: el texto se extrae por página en el navegador con PDF.js (el archivo no se sube; las páginas escaneadas se avisan). Prueba de integración: se indexa, se cita, y otra cuenta recibe 404.
- Páginas `/privacidad`, `/terminos`, `/accesibilidad` y `/creditos`, enlazadas en el pie y el sitemap, con las secciones provisionales que requieren revisión jurídica.

**Pendiente:**
- Anotaciones en los visores de PDF y obras: el contrato del estado ya las admite, pero los visores no las envían.
- Recuperación y verificación por correo: no hay proveedor de correo.
- Eliminación de cuenta: falta el procedimiento de borrado entre módulos.
- Citas con número de página.
- Gates remotos de I-0 (CI de GitHub).

**Pruebas:**
- `typecheck` y `lint`: OK.
- Unitarias: 158/158.
- Integración: 62/62 (+1 de PDF).
- Workers: 5/5.

**Despliegue: no realizado.** Bloqueos:
1. R2 no está habilitado en la cuenta (código 10042).
2. No hay subdominio workers.dev.
3. Atlas no es alcanzable desde Workers sin abrir Network Access o sin otra estrategia.
4. El hash de contraseñas (scrypt, unos 83 ms) supera la CPU de Workers Free.

**Siguiente acción exacta:** que el propietario habilite R2 y registre el subdominio workers.dev, y decida la estrategia de Atlas para Workers. Después, `wrangler secret bulk` y `wrangler deploy --env demostracion`, con autorización explícita.

## 25. Corrección del entorno educativo: pizarra interactiva (27/11/2026, Claude Code)

**Instrucción:** el espacio educativo deja de ser un chat de tres columnas y pasa a ser una pizarra donde la persona escribe y resuelve con el Tutor. No se modificó la landing ni el backend, no hubo commits y no se usaron credenciales.

**Revisión previa:**
- La tarea Full Stack (secciones 23–24) terminó a las 00:53, sin actividad después.
- Se conservaron sus contratos: estado de sesión con `If-Match`, `bloquesPropios`, `modo: PISTA`, `crearConversacion` con examen y `packages/contratos/src/educacion`.

**Implementado (frontend):**
- **`frontend/src/features/pizarra/`** (nueva):
  - `modelo.ts`: geometría, selección, borrador, historial, vista y anclas;
  - `pedagogia.ts`: 6 modos, 7 acciones rápidas según la actividad, contexto sin soluciones y rótulos;
  - `insercion.ts`: bloques propios validados y diagrama;
  - `persistencia.ts` y `memoria.ts`: memoria de la pestaña, nunca `localStorage`;
  - componentes: superficie con Pointer Events y presión, barra de herramientas, zoom, entrada del Tutor con botón + y fichas, paneles y diálogo de inserción.
- **`features/estudio`:**
  - `espacio-estudio.tsx` reescrito con la nueva composición;
  - `use-estado-sesion.ts` guarda y restaura `bloquesPropios`;
  - `tutor-api.ts` envía `modo` y permite cancelar.
- **`lib/api-cliente.ts`:** `senal` (AbortSignal) y el error `CANCELADA`.
- **Iconos:** 26 nuevos.
- **Apariencia:** claro por defecto en la pizarra si no hay una preferencia guardada (marca `data-apariencia`).
- **Experiencia nueva `turquia`** (historia, caso de aceptación): solo fechas ampliamente establecidas y sin citas inventadas.
- **Exámenes:** reutilizan la misma pizarra (estudio por tema), con la prop `asistencia` (`sin-solucion` o `ninguna`). El simulacro sigue sin Tutor.

**Contrato faltante (diseño de API, 12.12):**
- La capa de trabajo (trazos, formas, textos e imágenes) no se guarda, y la interfaz lo dice.
- Se propone el campo `trabajo` o una ruta propia para M6.

**Documentación:**
- diseño de API 12.12;
- interfaces v2.8, sección 14.

**Pruebas:**
- `pnpm test`: 190/190 (incluye 30 nuevas de la pizarra y 2 de la experiencia de historia);
- `tsc` del frontend y ESLint de lo cambiado: OK;
- `pnpm lint` global: 15 errores, todos en archivos nuevos de la otra tarea (`jest.config.cjs`, `scripts/carga/*`, `tests/jest/*`), sin tocar.

**Recorrido en Chrome por CDP** (local; API y web en el contenedor; proveedor simulado y rotulado):
- 56 de 57 comprobaciones correctas;
- el único fallo fue `net::ERR_NO_BUFFER_SPACE`, un error de red de Windows durante una precarga de Next.js, no de la aplicación.

**Qué cubre:**
- pizarra vacía, ejercicio propio guardado y la sesión en la URL;
- trabajo L1–L3, trazo, forma, deshacer y rehacer, y borrador;
- zoom común a las dos capas y rueda;
- pista y revisión, sin que la respuesta caiga encima del trabajo;
- menú + y modelo 3D, conversación bajo demanda, y recarga con bloques propios y respuestas;
- historia anotada y encuadre con «Ampliar»;
- oscuro guardado, claro para quien llega con el sistema en oscuro;
- tableta (desplazar y dibujar con el dedo) y móvil sin desborde;
- teclado y nombres accesibles;
- axe sin violaciones en la pizarra vacía, en la historia (claro y oscuro) y en móvil.

Evidencias en `.hallmark/v1-pizarra/`.

**Corregido durante la validación:**
- trabajo anclado al bloque, con espacio reservado debajo;
- desplazamiento nativo del navegador absorbido por la vista;
- un ejercicio propio cuenta como resolución;
- el modo sigue a la actividad.

**Pendiente:**
- contrato `trabajo` en M6;
- imágenes en R2;
- pruebas con lectores de pantalla y con lápiz real en tableta.

## 26. Cierre del Sprint 2 de Arquitectura de Software: implementación y validación (27/11/2026, Claude Code)

**Instrucción:** cumplir las actividades y entregables de la docente sin ampliar el alcance. Datos ficticios; base de carga aislada `mentelyx_carga`; sin carga contra NVIDIA, Neon ni Atlas; sin push ni despliegue.

**Entregables (índice y manual en `docs/05-evaluacion-arquitectonica/evidencias/README.md`):**
- **OpenAPI 3.1:**
  - generado desde los esquemas Zod reales y agrupado por módulo, con los esquemas de seguridad (cookie de sesión y CSRF);
  - Swagger UI en `/api/v1/docs` (`backend/src/shared/openapi.ts`);
  - exportado a `evidencias/openapi/openapi.json`: 43 rutas, 56 operaciones;
  - la prueba de contrato sigue en verde.
- **Jest 30** (nuevo; antes solo había Vitest):
  - `jest.config.cjs` y `tests/jest/` (7 suites);
  - cobertura real sobre el alcance declarado (dominio y aplicación de los módulos, contratos educativos, seguridad transversal y adaptadores de IA) en `evidencias/jest/cobertura/`.
  - Jest encontró y corrigió un defecto real: la `procedencia` descartada se guardaba como `null`.
- **Thunder Client:**
  - colección consolidada en `tests/api/thunder-client/` (57 solicitudes; sustituye la del 23/11, que no enviaba CSRF y queda en Git);
  - verificada como contrato con `scripts/thunder/verificar-coleccion.mjs`.
- **k6** (`scripts/carga/`):
  - escenarios EQ-01, EQ-03 y EQ-15, estrés progresivo y diagnóstico de saturación;
  - series CSV, monitor de recursos, gráficas SVG y tablas por etapa en `evidencias/k6/`.
- **Bases de datos:**
  - consultas de DBeaver y procedimientos de Compass;
  - planes reales (`explain-postgres.json`, `explain-mongodb.json`);
  - análisis en el diseño de persistencia, sección 16.
- **Caché:** medición local de caché fría y caliente; análisis en infraestructura, sección 9.7.
- **SOLID y patrones** con evidencia en el código: principios, sección 12 bis; patrones, sección final.
- **SDD**, sección 26: correspondencia entre arquitectura y código y 10 especificaciones (SDD-V1-01 a 10).
- **Matriz AC/EQ** con resultados reales: evaluación de atributos de calidad, sección 6.
- **CI:** nuevo job de Jest con cobertura; E2E con flujos V1, Thunder, k6 de humo y OpenAPI. Configurado y **pendiente de ejecución remota**.

**Hallazgos de la validación:**
1. **Rendimiento (EQ-01, EQ-03 y EQ-15 no cumplen en local).**
   - Las operaciones con bases saturan en unas 4–6 solicitudes/s, ya con 50 VU.
   - El diagnóstico atribuye el límite a la apertura de conexiones a PostgreSQL y MongoDB en cada petición: `/salud` sin bases atiende 152 solicitudes/s.
   - La táctica, sin implementar, es *pooling* (Hyperdrive o Neon pooled; reutilizar la conexión de Mongo).
2. **EQ-20.** Los fallos de conexión respondían 500. Se corrigió a 503 `SERVICIO_NO_DISPONIBLE` con `Retry-After` y prueba Jest, pero la carga no se repitió para medirlo.
3. **Integridad bajo carga (EQ-15):** 0 respuestas perdidas y 0 intentos de otro estudiante, con 200 intentos calificados.

**Advertencia metodológica:** `wrangler dev` recargó el Worker al editarse el código durante EQ-01 (00:28) y EQ-03 (00:39 y 00:41). EQ-15 y el estrés corrieron sin recargas. Docker se reinició durante una pausa entre turnos (cerca de las 05:37), y los datos persistieron: 393 intentos en la base de carga y los bancos en Mongo.

**Resultados reales (regresión final, 27/11/2026):**
- `typecheck` OK; `lint` 0 errores (se corrigieron los 15 que señala la sección 25, todos de esta tarea: globals de k6 y Jest, BOM y variables sin uso).
- Vitest: unitarias 190/190 (incluye las de la pizarra), integración 62/62, Workers 5/5.
- Jest: 7 suites, 63/63. Cobertura: sentencias 61,61 % (1 220/1 980), ramas 50,56 %, funciones 59,23 %, líneas 70 %.
- Thunder (verificador de contrato): 57/57 contra la API local.
- k6:
  - humo, 2 VU: 100 % de checks;
  - EQ-01, EQ-03 y EQ-15: no cumplen el rendimiento; EQ-15 cumple la integridad;
  - estrés: estable sin errores hasta 100 VU, saturación entre 100 y 250 VU, parada automática con 869 VU (2 000 no se alcanzaron).
- EXPLAIN: todas las consultas frecuentes usan índices (PostgreSQL 10–23 ms; Mongo `IXSCAN`).
- Caché (OpenNext local, 8793): SSG e ISR en `HIT`; privadas, nunca cacheables. Hallazgo: estáticos con `max-age=0` en local (infraestructura, 9.7).
- Hash de contraseñas: 109–173 ms de CPU, frente a los 10 ms del plan Workers Free (infraestructura, 9.8). No se redujo su coste.

**Pendiente (no realizado):**
- *Pooling* de conexiones y repetición de EQ-01, EQ-03, EQ-15 y EQ-20 bajo carga;
- ejecución remota del CI (requiere push autorizado);
- ejecución gráfica de Thunder Client por el propietario;
- bloqueos de despliegue: R2 sin habilitar, sin subdominio `workers.dev`, CPU de Workers Free, Atlas desde Workers con usuario de mínimo privilegio y rotación de credenciales;
- EQ-45 y EQ-19 no ejecutados.

**Sin commits, push, merge ni despliegue por esta tarea.** No se tocaron los archivos de la pizarra (sección 25) ni los procesos del propietario en los puertos 8787 y 8788.

## 27. Respaldo seguro y unificación del flujo Git en `main` (27/11/2026, Claude Code)

**Instrucción:** proteger todos los avances y dejar `main` como única rama habitual. Sin push, borrado de ramas o worktrees, rebase, squash ni reescritura del historial.

**Respaldo verificable:** `E:\Mentelyx-respaldos\2026-11-27-1540\` (fuera del repositorio).
- `mentelyx.bundle`, con `git bundle create --all`:
  - SHA-256 `fdf94058955524690412fd583799216a8347dda38cd5a7c1cc0ca3c586e64ef1`;
  - 31 referencias, incluidas `refs/agents/*` y `refs/codex/*`;
  - `git bundle verify` OK;
  - clonado en una carpeta temporal, las listas de archivos de `main` y `reorganizacion-frontend` coinciden.
- `arbol\`: el árbol de trabajo con los cambios sin commit y los no rastreados, sin `node_modules` ni cachés.
- `sensibles\`: credenciales locales, con acceso solo del usuario y SYSTEM (`icacls`). Nunca en Git.
- `MANIFIESTO.txt`: HEAD, ramas, SHA-256 de cada archivo y los pasos de restauración.
- Restaurar: `git clone <bundle> Mentelyx-restaurado`, luego `robocopy arbol\ . /E` y copiar `sensibles\` a `backend\`.
- **Bases de datos:** Docker estaba apagado y no hay volcados. Comandos (manifiesto):
  - `docker exec mentelyx-postgres-1 pg_dump -U mentelyx -d mentelyx -Fc > sensibles\pg-mentelyx.dump`;
  - lo mismo para `mentelyx_carga`;
  - `mongodump --archive --gzip` contra `127.0.0.1`.

**Commits:**

| Hash | Autor | Contenido |
|---|---|---|
| `a70582c` | Sesión de la pizarra (8830de83), 15:50, en paralelo | Pizarra, contratos `educacion`, Jest, k6, Thunder, scripts, evidencias, documentos, `.claude/skills`, `.agents/skills`, `AGENTS.md`, `CLAUDE.md` y `skills-lock.json`. Esa sesión hizo el fast-forward de `main` y **push** de `main` y `reorganizacion-frontend` |
| `bb6961c` | Esta tarea | `chore(marca)`: logos originales. Se excluye `marca/generado/`: la app usa los derivados WebP de `frontend/public/marca` |
| `cf1fa86` | Esta tarea | `docs`: política «Flujo Git y publicación» en `AGENTS.md` y `CLAUDE.md` |
| commit de esta sección | Esta tarea | `docs`: registro de continuidad |

**Estado de Git:**
- `main` está en el árbol de trabajo. `reorganizacion-frontend` = `origin/main` = `origin/reorganizacion-frontend` = `a70582c`.
- `main` va **3 commits por delante** de `origin/main`, sin publicar (push pendiente de autorización), y 0 por detrás.
- Sin stashes. El worktree `.claude/worktrees/plugin-usage-a05ecb` está limpio en `560de05` (ancestro de `main`), sin commits propios.

**Gitleaks 8.30.1** (con `--redact`):
- Historial: 6 hallazgos, todos el mismo ejemplo `Idempotency-Key: <uuid>` del diseño de API (falso positivo).
- Árbol de trabajo: 47 hallazgos, solo en archivos ignorados (credenciales locales y claves de vista previa de Next en `.next` y `.open-next`).
- `a70582c`, y lo preparado para `bb6961c` y `cf1fa86`: 0 hallazgos.

**Validación (27/11/2026, hacia las 16:00):**

| Prueba | Resultado |
|---|---|
| `typecheck` y `lint` en `main` | OK; lint con 0 errores |
| Vitest (unitarias y arquitectura) | 190/190 |
| Jest | 7 suites, 63/63 |
| Workers (`cd backend && corepack pnpm test:workers`) | 2/5. Las 3 que fallan necesitan PostgreSQL y Redis locales: conexión denegada (os error 10061) porque Docker estaba apagado. **No ejecutado de forma válida** |
| Integración, registro e inicio de sesión en 8787/8788, volcados | **No ejecutados** (dependen de Docker) |
| Build del backend (`wrangler deploy --dry-run`) | OK |
| `next build` (en el clon) | OK |
| OpenNext `build:worker` en Windows | Falla con `EPERM symlink` (limitación conocida de Windows). Se compila en el contenedor `mentelyx-build` |

Sin `next build` en el repositorio, para no sobrescribir el `.next` del `next dev` del propietario en 8788.

**Comandos para después, con Docker:**

```bash
bash scripts/levantar-local.sh
corepack pnpm test:integracion
(cd backend && corepack pnpm test:workers)
node scripts/flujos-v1-e2e.mjs   # registro, sesión y flujos A/B/C contra 8787/8788
node scripts/thunder/verificar-coleccion.mjs http://localhost:8787
```

**Clon limpio** (`E:\tmp-mentelyx-clon`, desde `main` local):
- `pnpm install --frozen-lockfile` **falla**: `pnpm-lock.yaml` conserva `^1.16.22`, `^0.2.39`, `^30.0.0` y `^30.5.2`, mientras que `package.json` fija `@swc/core`, `@swc/jest`, `@types/jest` y `jest` exactos. El CI fallaría igual.
- Arreglo verificado en el clon, **sin aplicar a `main`**: `corepack pnpm install --lockfile-only` cambia solo esas 4 líneas, sin cambiar versiones. Con él, la instalación congelada, `typecheck`, el build del backend y `next build` pasan.
- **Variables** (solo nombres):
  - `.env.example` documenta `DATABASE_URL`, `NEON_WS_PROXY`, `MONGODB_URL`, `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`;
  - `backend/.dev.vars.example` documenta `AUTH_SECRET`;
  - sin `.example`: `NVIDIA_API_KEY`, `NVIDIA_BASE_URL`, `NVIDIA_MODELO` y `NVIDIA_TIMEOUT_MS`;
  - `wrangler.jsonc` define con valores locales `ENTORNO`, `MONGODB_DB`, `AUTH_URL`, `AUTH_ORIGENES`, `PRESUPUESTO_IA_*` e `IA_PROVEEDOR`;
  - en el frontend, `NEXT_PUBLIC_SITIO_URL`.

  La falta de secretos no impide el build.

**Avances de otras sesiones y de Codex** (solo informe; no se integró nada):
- No hay ramas `codex/*`.
- `refs/codex/turn-diffs/*` (2) son árboles de diferencias de Codex, no commits. Su contenido exclusivo son nombres antiguos o movidos (`docs/avance-…`, `docs/05-sdd/…`), copias `.bkp` de draw.io, `docs/img/enfoque-arquitectonico-mentelyx.png` y `.codex/agents/*.toml` (este último existe ignorado en disco).
- `refs/agents/*` (23) son puntos de control automáticos de sesiones anteriores (08/10 a 25/11). Lo exclusivo es lo mismo que en los de Codex, más:
  - `analisis/*` (estructura antigua, hoy `docs/01-…`);
  - `.hallmark/*`;
  - `marca/generado/buho-esculpido-higgsfield.png` y `mentelyx-copilot/*`, presentes en disco y excluidos por decisión del propietario.
- No hay trabajo de código pendiente de integrar. Habría que revisar si se eliminó a propósito `docs/img/enfoque-arquitectonico-mentelyx.png` y `docs/img/fuente_drawio/mentelyx-enfoque-arquitectonico.drawio`.

**Defectos y pendientes conocidos:**
1. Lockfile desalineado (ver arriba). Arreglo de 4 líneas pendiente de autorización.
2. `a70582c` versionó `.claude/skills/hallmark`, `.claude/skills/cli-hub-meta-skill` y `skills-lock.json`, aunque el propietario pidió excluirlos. Ya están publicados. Quitarlos exige un commit `git rm --cached`, pendiente de autorización.
3. Los scripts raíz `build` y `test:workers` invocan `pnpm` directamente. Fallan si pnpm solo está disponible como `corepack pnpm`.
4. `8e2e5e2` no compila de forma aislada (importa `packages/contratos/src/educacion`, que entró en `a70582c`). Desde `a70582c` es coherente.
5. En la raíz siguen `bject Name` y `on` (salidas accidentales de `less`), sin versionar y sin borrar.
6. Siguen abiertos los pendientes de la sección 26: *pooling* y repetición de los EQ, CI remoto, R2, `workers.dev`, CPU de Workers Free y Atlas desde Workers.

**Siguiente paso para Codex o Claude Code:**
- con autorización, push de `main` y el arreglo del lockfile;
- después, la regresión con Docker usando los comandos de arriba.

### 27.1. Cierre de la consolidación (27/11/2026, ~16:35–17:00, Claude Code)

**Comprobación inicial:**
- Otras sesiones de Claude Code (741fbb0b, 8830de83 y a2393b50): con el turno terminado, en espera.
- Codex: sin actividad desde el 25/11.
- Ningún archivo del repositorio cambió en los 20 minutos previos y ningún worktree está bloqueado.
- No se tocaron los procesos del propietario en 8787 y 8788.

**Commits:**

| Hash | Contenido |
|---|---|
| `f4f2ad5` | `fix(build)`: `pnpm-lock.yaml` alineado con `package.json` (solo 4 especificadores; ninguna versión cambia). Variables documentadas con marcadores en `backend/.dev.vars.example` (`NVIDIA_*`) y en el nuevo `frontend/.env.example` (`NEXT_PUBLIC_SITIO_URL`) |
| `2bbffb7` | `chore`: `git rm --cached` de `.claude/skills/hallmark`, `.claude/skills/cli-hub-meta-skill` y `skills-lock.json` (siguen en disco; `skills-lock.json` solo registraba cli-hub). Se añaden a `.gitignore` junto con `.hallmark/`, que nunca estuvo versionado. Se versionan solo las skills `mentelyx-*` |

**Otras decisiones:**
- **Diagrama de enfoque:** no se restauró, porque tiene sustituto equivalente. El propietario renombró `enfoque-arquitectonico-mentelyx.png` a `docs/img/enfoque-arquitectonico.png` y la fuente vigente es `fuente_drawio/enfoque-arquitectonico.drawio`, con `fuentes-svg/enfoque-arquitectonico.svg` (sección 11 de este registro, 21/11). Los originales siguen en el historial, en `227f456`.
- **Archivos sueltos:** `bject Name` (ayuda de `less`) y `on` (avisos LF/CRLF de Git, sin ningún diff) se borraron. Hay copia en `arbol\` del respaldo.

**Validación en un clon limpio de `main` (`2bbffb7`):**
- `pnpm install --frozen-lockfile` OK (antes fallaba).
- `typecheck` OK; `lint` OK; build del backend (`wrangler deploy --dry-run`) OK; `next build` OK.
- Vitest (unitarias y arquitectura): 190/190. Jest: 7 suites, 63/63.
- El clon no tenía cambios ni commits propios. **No se pudo borrar**, porque el sistema de permisos bloquea eliminar `E:\tmp-mentelyx-clon`. Queda para el propietario.

**No ejecutadas (Docker apagado):** integración, Workers con PostgreSQL y Redis, registro e inicio de sesión, flujos E2E y volcados de las bases. OpenNext `build:worker` no se ejecuta en Windows (`EPERM symlink`).

**Gitleaks antes de publicar:**
- `origin/main..main` (5 commits, de `bb6961c` a `2bbffb7`): 0 hallazgos.
- Árbol de trabajo: los mismos 47 de antes, todos en archivos ignorados. Ninguno nuevo.

**Pendiente en este punto:** el push, el estado del CI y la limpieza de ramas y del worktree (ver 27.2).

### 27.2. Publicación, CI y ramas (27/11/2026, ~16:45, Claude Code)

**Publicación:**
- `git push origin main` sin `--force`: `a70582c..2c06175`.
- `origin/main` = `main` = `2c06175` antes de este commit de cierre. Contiene `a70582c`, `bb6961c`, `cf1fa86`, `b3fd3bc`, `f4f2ad5`, `2bbffb7` y `2c06175`.
- El commit de esta sección se publica con un segundo push. Su hash queda en `git log -1 origin/main`.

**CI** (una sola consulta; no se esperó):
- `2c06175`: **en curso**, pendiente de verificación: https://github.com/100robert/Mentelyx/actions/runs/46072214165
- El anterior, de `a70582c`, **falló**: https://github.com/100robert/Mentelyx/actions/runs/46066438028. Sus 4 jobs se detuvieron en `pnpm install --frozen-lockfile`, que es el defecto que corrige `f4f2ad5`.
- `gh` no está instalado en este equipo. La consulta se hizo por la API pública de GitHub.

**Ramas y worktrees:**
- `reorganizacion-frontend`: eliminada en local (`git branch -d`) y en remoto (`git push origin --delete`). Antes se verificó que estaba íntegra en `origin/main` (`git branch -r --merged`, 0 commits fuera) y que no tenía PR abierto.
- Worktree `.claude/worktrees/plugin-usage-a05ecb` y rama `claude/plugin-usage-a05ecb` (`560de05`): quitados con `git worktree remove` (sin `--force`) y `git branch -d`. Estaban limpios y sin commits propios, y la única sesión que los usó no tenía actividad desde el 21/11.
- Se conservan las 25 referencias de recuperación (`refs/codex/*` y `refs/agents/*`) y el respaldo `E:\Mentelyx-respaldos\2026-11-27-1540\`.
- Ramas actuales: solo `main`, y `origin/main` en el remoto.

**Pruebas:**

| | Resultado (27/11/2026) |
|---|---|
| Ejecutadas, en un clon limpio de `2bbffb7` | `pnpm install --frozen-lockfile`, `typecheck`, `lint` (0 errores), build del backend, `next build`, Vitest 190/190 y Jest 63/63 |
| Fallidas | Ninguna de las ejecutables sin Docker |
| No ejecutadas (Docker apagado) | Integración, Workers con PostgreSQL y Redis (sin Docker, 3 de 5 fallan por conexión denegada), registro, inicio de sesión y sesiones en 8787/8788, flujos E2E y volcados de las bases |
| No ejecutable en Windows | OpenNext `build:worker` (`EPERM symlink`). Se compila en el contenedor Linux `mentelyx-build` |

**Registro e inicio de sesión:** no verificados en esta tarea. Su último resultado real es el de las secciones 23 y 26, con la pila de Docker.

**Cómo levantar Mentelyx** (Git Bash, en la raíz, con Docker Desktop encendido):

```bash
bash scripts/levantar-local.sh                          # bases, API en 8787 y web en 8788
curl http://localhost:8788/api/v1/salud                 # estado: ok con los 7 módulos
node scripts/sembrar-demo.mjs http://127.0.0.1:8787     # datos de demostración (idempotente)
node scripts/humo-e2e.mjs http://127.0.0.1:8788         # 16 pasos
node scripts/flujos-v1-e2e.mjs http://127.0.0.1:8788    # 9 pasos: registro, sesión y flujos A, B y C
corepack pnpm test:integracion && (cd backend && corepack pnpm test:workers)
```

Si 8787 u 8788 ya están ocupados por procesos del host (`workerd` o `next dev` del propietario), el contenedor `mentelyx-build` no puede publicar esos puertos. Hay que cerrarlos antes (lo decide el propietario) o usar los servidores del host.

**Defectos y pendientes:**
1. Verificar el CI de `2c06175` y del commit de cierre (enlace arriba).
2. Regresión con Docker: integración, Workers, E2E, registro e inicio de sesión.
3. Los scripts raíz `build` y `test:workers` invocan `pnpm` directamente y fallan si pnpm solo está disponible como `corepack pnpm`.
4. `E:\tmp-mentelyx-clon` no se pudo borrar (el sistema de permisos lo bloqueó). Está verificado sin cambios propios y lo borra el propietario.
5. `marca/generado/` y `mentelyx-copilot/` siguen en disco sin versionar, por decisión del propietario.
6. Siguen abiertos los pendientes de la sección 26: *pooling* y repetición de los EQ, R2, `workers.dev`, CPU de Workers Free y Atlas desde Workers.

**Siguiente tarea (Codex):** recuperar y validar en el navegador el registro, el inicio de sesión y las sesiones (incluidos el cierre de sesión y la expiración), con la pila de Docker levantada y cuentas ficticias. Debe registrar el resultado real en este documento.

## 28. Autenticación y entorno de desarrollo local (27/11/2026, Claude Code)

**Base:** `main` = `origin/main` = `4ca9573`. Solo bases locales de Docker. `backend/.dev.vars` contiene únicamente `AUTH_SECRET` y `wrangler.jsonc` apunta a 127.0.0.1. `.dev.vars.externo` (Neon y Atlas) no se usó.

**Verificación en el navegador** (Chrome DevTools, contexto aislado, `http://localhost:8788`, cuenta `navegador-01@example.test`):
1. Registro: 201 y redirección a `/inicio`.
2. Inicio de sesión desde el formulario: lleva a `/inicio`.
3. La sesión persiste al recargar (`/auth/sesion` 200). La cookie es HttpOnly: no es visible desde JS.
4. Recurso protegido: `/cuenta/me` 200.
5. Cierre de sesión con CSRF: 200. Después, `/cuenta/me` 401.
6. Logout sin CSRF o con CSRF inválido: 403.

Además, `humo-e2e.mjs`: 16/16 por API.

**Causa raíz** (tres hipótesis comprobadas):
- **H1, descartada:** `getCloudflareContext` funciona en `next dev`.
- **H2, confirmada:** `levantar-local.sh` daba el entorno por listo con `/salud`, que no consulta ninguna base (`backend/src/app.ts:179`), y con cualquier proceso que respondiera en 8787/8788. Con Docker o PostgreSQL caídos, o con servidores del host ocupando los puertos (situación real a las 15:40: Docker apagado y 8787/8788 con `workerd` y `next dev` del host), anunciaba «listo» y luego fallaban el registro y el inicio de sesión. Con `next dev` sin la API en el mismo equipo, `/api/v1/*` responde 503 «Worker "mentelyx-api" not found» (reproducido en 8798).
- **H3, sin defecto de código:** con PostgreSQL inaccesible, el registro responde un 503 `SERVICIO_NO_DISPONIBLE` controlado.

El código de autenticación (Better Auth, cookies, CSRF y Origin) funciona y no se modificó. No hace falta ningún cambio de arquitectura.

**Solución:**
- `scripts/verificar-entorno.mjs`, con las reglas puras en `scripts/entorno/reglas.mjs`. Sin dependencias nuevas.
  - `previo`: Docker, los 5 servicios y su salud, `mentelyx-build`, puertos 8787/8788 ocupados por procesos ajenos, `AUTH_SECRET` (solo longitud y marcador; el valor no sale del contenedor) y migraciones (archivos `.sql` frente a `drizzle.__drizzle_migrations`).
  - `final`: inicio de sesión ficticio por `http://localhost:8788`, que debe responder 401.
  - Cada fallo dice qué falta y qué comando lo arregla.
- `levantar-local.sh` las llama antes y después de levantar la API y la web.
- Los scripts raíz `build` y `test:workers` usan `corepack pnpm`.
- Jest transforma `.mjs`.
- README, paso 1, actualizado.

**Pruebas:**
- Regresión del defecto: `tests/jest/entorno-arranque.test.ts`, 8/8.
- `levantar-local.sh` completo, con las comprobaciones previa y final en OK.
- Regresión final (Docker en marcha): `typecheck` OK; `lint` 0 errores; Vitest unitarias 190/190, **integración 62/62** y **Workers 5/5** (con `corepack pnpm test:workers` desde la raíz); Jest 8 suites, 71/71.
- **No ejecutadas:**
  - el arranque con un fallo real provocado (Docker cerrado, puerto ocupado o migración pendiente); está cubierto por las pruebas de las reglas;
  - `flujos-v1-e2e.mjs`;
  - OpenNext `build:worker` en Windows.

**Pendiente:**
- `mentelyx-build` sirve su propia copia en `/app`, que no se monta desde el repositorio. Le faltan 2 archivos de `main`: `preparaciones-v1.use-cases.ts` (corrección de `procedencia`) y `shared/http.ts` (503 de EQ-20). Hay que sincronizarlo y recompilar antes de la demo.
- El sondeo final cuenta como un intento en el límite de inicio de sesión (≤ 120 por minuto e IP).
- Sin push: commits locales en `main`.

## 29. Auditoría de seguridad OWASP y correcciones (02/12/2026, Claude Code)

**Alcance:** OWASP Top 10 (2025) y ASVS V6.2 contra el entorno local (Docker y `wrangler dev`), con cuentas sintéticas; sin producción, Neon ni Atlas. Detalle y riesgos aceptados en [seguridad y autenticación, sección 10](../../02-arquitectura-software/seguridad-y-autenticacion.md).

**Corregido (con prueba de regresión):**
- Contraseñas débiles aceptadas (A07): política compartida en `packages/contratos/src/contrasena.ts`, aplicada en `POST /auth/registro` y `POST /auth/contrasena/cambio` y anticipada en los formularios de la web.
- JSON malformado o `Content-Type` inesperado → 500 (A10): ahora 400 `ENTRADA_INVALIDA` (`backend/src/shared/http.ts`).
- Sin CSP en la web (A02): `Content-Security-Policy` en `frontend/next.config.ts`.

**Datos de prueba afectados por la política:** la demostración pasa a `Cuaderno-Ficticio-2026` y la carga a `Simulacro-Ficticio-2026` (`sembrar-demo.mjs` y `preparar-datos-carga.mjs` migran solas las cuentas antiguas). Thunder usa `Coleccion-Ficticia-2026` y el nombre «Estudiante Prueba». La prueba V1 de integración usa `clave-de-prueba-123`.

**Resultados reales:**
- Batería OWASP: 52/53 tras corregir (el caso de tiempo se descartó con mediciones repetidas).
- typecheck y lint OK; Vitest unitarias 210/210 e integración 62/62; Jest 71/71.
- Humo E2E 16/16, flujos V1 9/9 y contrato Thunder 57/57 contra el entorno local.
- `pnpm audit --prod`: 2 avisos moderados en herramientas de compilación (fuera del Worker).

**Entorno:** se resolvió el pendiente de la sección 28: el código de `backend`, `frontend` y `packages` se copió a `mentelyx-build` (sin archivos `.env`; copia previa en `/tmp/app-src-antes-2026-12-02.tgz` dentro del contenedor) y la web se recompiló con OpenNext.

**Pendiente:**
- `README.md` (línea 205) y SDD (sección de reglas de M1) todavía citan la contraseña de demostración anterior y «8 a 128 caracteres» sin la política; tienen cambios sin commit de otra sesión y no se tocaron.
- La prueba de integración inestable de `mvp-vertical.integration.test.ts` (presupuesto `PROVEEDOR:prueba-incierta`) sigue sin corregir.
- Decisiones del propietario: plan Workers (CPU de scrypt), `bodyLimit` por ruta y comprobación de contraseñas filtradas.

## 28. Ajustes pedidos por el propietario: Inicio, historial por asignatura y tipo de pizarra (02/12/2026, Claude Code)

**Cambios:**
- **Inicio**, al estilo Figma o Miro:
  - campo grande y centrado como prioridad;
  - botón visible «Prepararme para un examen»;
  - pizarras recientes como tarjetas que se abren con un clic (sin «Continuar» ni «Ver la sesión»);
  - galería «Explora y aprende» con ejercicios resueltos, diseños 3D explicativos e ilustraciones.
- **Barra lateral:** «Aprendizaje» pasa a llamarse «Historial de conversaciones».
- **`/aprendizaje`:** asignaturas (carpetas por curso, con subcarpetas) y conversaciones sueltas. Se puede mover una conversación a una carpeta y empezar una nueva dentro de ella.
- **Carpetas:** al crearlas se pregunta «¿Habrá cálculos numéricos?». La respuesta se guarda en la carpeta (backend M2: columna `board_type`, migración aditiva 0008 aplicada solo al PostgreSQL local, y ruta `GET /carpetas/ubicacion`; detalle en el diseño de API, 12.1).
- **Pizarra:**
  - el modo sale de la entrada del Tutor y pasa a un botón flotante abajo a la derecha, solo en la pizarra numérica;
  - en la de letras no hay modos, ecuación ni gráfico;
  - cada experiencia declara su tipo de pizarra.
- **Tarjeta «Continúa donde lo dejaste»** en `/espacios`: también se abre con un clic.

**No se tocaron** los archivos de autenticación y de auditoría que otra sesión tenía en edición.

**Pruebas:**
- `pnpm test`: 210/210;
- integración nueva `pizarra-carpetas.integration.test.ts`: 2/2, con PostgreSQL real;
- `tsc` del backend y del frontend, y ESLint de lo cambiado: OK;
- recorrido en Chrome: 13/13 (Inicio, historial, diálogo de carpeta, pizarra numérica con modos, pizarra de letras sin modos y móvil sin desborde).

**Pendiente:**
- miniaturas reales de cada pizarra (hoy, dibujos genéricos);
- quitar una conversación de una carpeta (falta la ruta);
- barra de desplazamiento horizontal en Inicio con la barra lateral abierta, que ya existía antes de este cambio.

**Desplazamiento en la pizarra (02/12/2026, a pedido del propietario):**
- Clic derecho sostenido, o clic central, y arrastrar mueve la pizarra en cualquier dirección.
- Un clic derecho quieto sobre el contenido conserva el menú del navegador (por ejemplo, para copiar).
- Barras de desplazamiento vertical y horizontal, como en Figma: muestran la parte visible del total y se arrastran o se pulsan para avanzar una pantalla. La horizontal se oculta cuando todo cabe a lo ancho.
- En pantallas táctiles no hay barras: el dedo desplaza.
- Verificado en Chrome: 4/4.

## 30. Perfil académico: nivel educativo y condición de edad (02/12/2026, Claude Code)

**Petición del propietario:** «Mentelyx es por niveles educativos y eso nos falta». Decisiones del 02/12/2026: preguntar si la persona es mayor de edad (sin fecha de nacimiento) y tomar de la documentación lo que pasa con cada tipo de usuario. Formalizado en **ADR-095** (modifica ADR-089 en V1). Contrato: diseño de API, 12.13.

**Qué hay ahora:**

- **Registro:** pide el nivel educativo (Primaria, Secundaria, Preuniversitario, Universitario) y «¿Eres mayor de edad (18 años o más)?». Ambos son obligatorios en la API y en el formulario.
- **Configuración:** nueva sección «Perfil académico» para ver y cambiar los dos datos (`GET`/`PUT /usuarios/me/perfil-academico`). Una cuenta creada antes ve el aviso para completarlo.
- **Persistencia:** migración `0009_perfil_academico` (aditiva), tabla `m1_users.user_academic_profiles`. Aplicada solo a la base local de Docker. Neon sigue en 0007 y le faltan 0008 y 0009.
- **Tutor:** prompt `tutor-sistema/v3`. El nivel va en el mensaje del sistema; el texto fijo «secundaria y preuniversitarios» pasa a «desde Primaria hasta la Universidad».
- **Menores (R-PRIV-3, MEN-01):** con un proveedor fuera de `PROVEEDORES_ZDR` (NVIDIA en las demos locales; en el despliegue, cualquier proveedor externo sin contrato de retención cero; el propietario confirmó el 02/12/2026 que NVIDIA no se usará desplegado), un menor o una cuenta sin perfil recibe `403 FUNCION_NO_DISPONIBLE_PARA_CUENTA` antes de consumir la tasa o reservar recursos. Con Workers AI y con el simulado no hay bloqueo.
- **Tipos de usuario en V1:** solo Estudiante (Docente sigue pospuesto por ADR-093). Lo que la documentación reserva al «universitario adulto», como las tutorías remuneradas, sigue pospuesto.
- **Llamadas al registro actualizadas:** pruebas de integración y de Workers, `humo-e2e`, `tutor-real-e2e`, `sembrar-demo` (además completa el perfil de las cuentas de demostración existentes), `preparar-datos-carga` y la colección de Thunder Client (60 solicitudes, 3 nuevas).
- **Corrección menor:** la prueba nueva de carpetas de otra sesión no compilaba (`proveedorIa: null`) y se arregló. Además, los `fieldset` de Configuración pierden el borde por defecto del navegador.

**Validación (ejecutada el 02/12/2026):**

| Comprobación | Resultado |
|---|---|
| `tsc` (contratos, backend, frontend) y ESLint con 0 avisos | OK |
| Vitest unitarias y arquitectura | 23 archivos, 226 pruebas |
| Vitest integración (PostgreSQL y MongoDB locales) | 8 archivos, 72 pruebas, de ellas 8 nuevas del perfil académico |
| Vitest en workerd | 2 archivos, 5 pruebas |
| Jest | 8 suites, 71 pruebas |
| MIG-04 (base vacía local) | 10 migraciones, sin deriva |

En el navegador (API `local-nvidia` en 8790 y `next dev` en 8791):

- el formulario envía `nivelEducativo` y `condicionEdad`;
- Configuración muestra y guarda el perfil;
- un menor recibe 403 con 0 consumidas y 0 reservadas;
- con NVIDIA real, la misma pregunta («¿Qué es una fracción?») devuelve para Primaria un ejemplo con una pizza en 4,0 s, y para Universitario «el cociente de dos números enteros… el denominador no puede ser cero» en 9,9 s.

**Limitación del entorno, no del código:** en `next dev` el registro y el inicio de sesión responden 503. El limitador de M1 falla cerrado sin `CF-Connecting-IP`, y Node no la añade. La web servida por Wrangler (OpenNext, compilado en Linux) sí la añade.

**Pendiente:** consentimiento parental por correo y verificación de edad (proveedor de correo y PEND-02) antes de abrir el registro a menores reales; aplicar 0008 y 0009 en Neon antes de desplegar. Sin commit: según lo acordado, lo publica la otra sesión.

## 31. Despliegue académico en Cloudflare: verificación y preparación (02/12/2026, Claude Code)

**Estado encontrado (solo lectura, sin imprimir valores):**
- `mentelyx-api` responde en workers.dev con la versión `031ddb71`, del código de `origin/main` `5590c89`, y el entorno `demostracion`. `/api/v1/salud` da 200.
- Un registro sintético (`@example.test`) da 201 y el listado de conversaciones da 200. Esto prueba que el Worker desplegado llega a Neon y a Atlas.
- En la versión activa, `AUTH_SECRET` figura como variable de texto plano. La versión posterior `d13a87b0` ya lo guarda como secreto, pero no está desplegada. El siguiente despliegue toma los tres secretos.
- `mentelyx-web` aún no existe (error 1042).

**Cambios:**
- `backend/wrangler.jsonc` (`env.demostracion`):
  - `AUTH_URL` y `AUTH_ORIGENES` con `https://mentelyx-web.roberamqui.workers.dev`;
  - `workers_dev` y `preview_urls` en `false`.
- `worker-configuration.d.ts` regenerado.
- Infraestructura, sección 9.6, actualizada.
- `wrangler deploy --env demostracion --dry-run`: bindings `ARCHIVOS` (R2 `mentelyx-archivos`), `AI` y las vars nuevas.

**Datos:**
- Neon `development`: el registro sintético aparece con las credenciales locales, lo que identifica la rama. Se aplicaron 0008 y 0009 por la conexión directa; las migraciones pasaron de 8 a 10. `production` no se tocó.
- Atlas: `backend/scripts/preparar-mongo.mjs` es idempotente; el validador y los índices de `tutor_conversaciones` y `question_banks` están confirmados. El resolvedor DNS local rechaza SRV, por eso el script se ejecuta con resolvedores públicos precargados.

**Regresión:**

| Prueba | Resultado |
|---|---|
| typecheck | OK |
| lint | OK |
| Vitest unitarias y de arquitectura | 226 |
| Vitest integración | 72 |
| Workers | 5 |
| Jest | 71 |
| Gitleaks, cambios pendientes | 0 hallazgos |
| Gitleaks, historial | 6, el falso positivo conocido de 27.1 |

**Pendiente:**
- el commit coordinado y el push (autorización del propietario);
- crear `mentelyx-web` en Workers Builds;
- la regla permanente de Atlas para Workers;
- retirar el usuario antiguo de Atlas si ya no se usa.

**Fórmulas y formato de las respuestas del Tutor (02/12/2026, a pedido del propietario):**
- **Problema:** el Markdown anterior solo entendía párrafos, listas con «- » y **negrita**. Las fórmulas ($…$, $$…$$, \(…\), \[…\]), las cursivas, los títulos, las listas numeradas, las tablas y el código salían como texto crudo, con asteriscos y signos de dólar.
- **Corrección:**
  - analizador seguro nuevo `frontend/src/features/tutor/markdown-analisis.ts`, puro y probado (9 pruebas);
  - el componente `Markdown` lo dibuja con nodos de React y las fórmulas con KaTeX en modo seguro (`trust: false`), sin interpretar HTML;
  - los precios con «$» quedan como texto.
- `MarkdownEnLinea` aplica el mismo formato a los pasos de un procedimiento, las celdas de tabla, los puntos de una comparación, los eventos de una línea de tiempo y el enunciado, las opciones, la pista y la explicación de una actividad.
- **Verificado en Chrome (5/5):** 7 fórmulas dibujadas, la ecuación en bloque centrada, sin asteriscos sueltos, título y lista numerada, y los precios como texto.
- `pnpm test`: 235/235.

### 31.1. Publicación y pruebas sobre el despliegue (02/12/2026, Claude Code)

**Publicación:**
- Las otras dos sesiones confirmaron que habían terminado.
- Se publicaron `be29a8f` y `8c72890` en `origin/main`. Gitleaks: 0 hallazgos en esos commits.
- `marca/generado/` (PNG de origen) quedó sin versionar.

**Secreto `AUTH_SECRET`:** se rotó con un valor aleatorio que no se imprimió:
- `wrangler versions secret put` creó la versión `46c482b2`, que se desplegó;
- Workers Builds heredó el secreto en la versión `6b7d09e7`.

**Resultado del despliegue:**
- **GitHub CI:** las 5 comprobaciones en verde.
- **API (`6b7d09e7`):**
  - entorno `demostracion`;
  - tres secretos cifrados;
  - `workers.dev` y las versiones de vista previa desactivados (comprobado por la API de Cloudflare).
- **`mentelyx-web`:** desplegado por el propietario con Workers Builds (compilación `49743c50`).

**Pruebas sobre `https://mentelyx-web.roberamqui.workers.dev`:**
- **`scripts/humo-e2e.mjs`: 16/16 OK.** Cubre:
  - SSG e ISR;
  - cabeceras;
  - middleware;
  - CSRF;
  - registro por el *service binding*;
  - R2;
  - indexación;
  - Tutor con citas;
  - persistencia;
  - autorización por recurso;
  - cierre de sesión.
- **Comprobaciones complementarias: 18/18 OK.** Cubren:
  - registro con perfil académico y `GET` del perfil;
  - 400 ante un valor inválido;
  - cierre e inicio de sesión;
  - 401 con contraseña incorrecta;
  - cookies `__Host-mentelyx.csrf` y `__Secure-mentelyx.session_token`;
  - 403 sin token CSRF y 403 desde un origen ajeno;
  - Tutor con `workers-ai` (`@cf/google/gemma-4-26b-a4b-it`), también para una cuenta MENOR, porque es una ruta ZDR;
  - 404 a otra cuenta;
  - 307 en las páginas protegidas sin sesión;
  - `private, no-store` en las respuestas privadas.
- **Verificación directa, solo lectura:**
  - Neon `development`: 6 cuentas sintéticas con su perfil;
  - Atlas: 5 conversaciones nuevas;
  - R2 `mentelyx-archivos`: se recuperó el original de la fuente.

**Errores bloqueantes:** ninguno.

**Pendiente:**
- confirmar el usuario de Atlas del secreto `MONGODB_URL`: el nivel de Atlas impide `$currentOp` y `usersInfo`;
- la regla permanente de Atlas;
- Bunny Stream: solo existe en el diseño (ADR-014 y ADR-051, video publicado y grabaciones pospuestos en V1); no hay integración en el código.

### 31.2. Fase de integración y estabilización de la demostración (02/12/2026, Claude Code)

**Rama:** `feature/demo-integrations`, creada desde `main` `8c72890` por instrucción del propietario. Sin push.

**Alcance de las integraciones** (infraestructura 9.9):
- **Culqi:** dentro de V1 solo para los planes estudiantiles y en modo TEST con una bandera; no concede recursos premium.
- **Bunny Stream** (ADR-014 y ADR-051) y **RealtimeKit** (ADR-045, ADR-046 y ADR-081): pospuestos por ADR-093; no se integran.

**Pruebas:**
- **`scripts/flujos-despliegue-e2e.mjs`** (nuevo):
  - recibe la URL;
  - usa cuentas sintéticas con contraseñas aleatorias;
  - mide los tiempos por paso y hace un resumen (mediana, p90, máximo);
  - opciones `--sin-ia`, `--limite-tasa` y `--json`;
  - sale con 1 si algo falla.
  - Contra el despliegue: **22/22 OK**. 429 en el intento 31 con `Retry-After`. Mediana 1,6 s; p90 12,0 s; máximo 23,8 s (Tutor).
  - Evidencia: `evidencias/despliegue/flujos-despliegue-2026-12-02.json`.
- **`scripts/sembrar-demo.mjs`:**
  - fuera de local exige `DEMO_CONTRASENA`;
  - sustituye las contraseñas públicas del repositorio en cuentas ya existentes.
- **Siembra online** con una contraseña privada en `backend/.secretos/demo-online.env`, que no se versiona. Las dos contraseñas públicas responden 401 para `demo.ana` y `demo.beto`.
- **`flujos-v1-e2e.mjs`** online: **9/9 OK**.

**Revisión en el navegador** (Chrome, 1366×768 y 390×844 táctil, cuenta sintética):
- sin errores de consola en Inicio, Historial, Exámenes, Sesiones ni en la pizarra con respuesta;
- un aviso de accesibilidad: un campo sin `id` ni `name`;
- la pizarra muestra la respuesta de Workers AI;
- antes de `096f9d5` las fórmulas salían en crudo; con la versión de las 23:13 UTC se ven bien.

**Pendiente de la otra sesión:** las erratas de texto que se le avisaron («Explicamelo», «envia», «?.» y «..»).

**Hallazgos:**
- en Neon `development` hay dos cuentas con correo real `@gmail.com`, que no se tocaron; la decisión es del propietario;
- el plan Gratuito limita a 15 consultas técnicas: los ensayos deben usar cuentas sintéticas;
- la barra horizontal del Historial en escritorio ya estaba registrada.

**Documentación:**
- `guion-demostracion-academica.md` (nuevo);
- infraestructura 9.9 (integraciones) y 9.10 (dominio propio);
- 9.8 marcada como resuelta con Workers Paid.

### 31.3. Seguimiento del 02/12/2026

- **Cuentas `@gmail.com` de Neon `development`:** las creó el propietario para probar. Se conservan.
- **Erratas de la otra sesión:**
  - «Explícamelo» y «envía» ya estaban bien escritas.
  - «?.», «..» y el contador por tipo de consulta se corrigieron en `ee77026` (en `origin/main`).

## 32. Dominio propio, Resend y Queues: decisiones y preparación (02/12/2026, Claude Code)

**Decisiones del propietario:**
- **Sin Google OAuth por ahora:** se mantiene Better Auth (ADR-004/033/044).
- **Resend:** se formaliza como proveedor seleccionado de correo transaccional, en plan gratuito → **ADR-096**.
- **Dominio:** transición segura a `https://mentelyx.org.pe` (Punto.pe; Cloudflare DNS, zona Free), con workers.dev de respaldo → **ADR-097**.
- **Sin activar:** Culqi TEST, Bunny Stream y RealtimeKit están configurados fuera del repositorio, pero no se integran (ADR-093).

**Cambios preparados, sin desplegar ni confirmar** (rama `feature/demo-integrations`):
- **`backend/wrangler.jsonc`** (`env.demostracion`):
  - `AUTH_URL` = `https://mentelyx.org.pe`;
  - `AUTH_ORIGENES` = dominio + workers.dev.
- **`backend/worker-configuration.d.ts`:** regenerado con `wrangler types`; solo cambian esas variables.
- **`frontend/wrangler.jsonc`:** ruta `custom_domain` para `mentelyx.org.pe` y `workers_dev: true` explícito.
- **`NEXT_PUBLIC_SITIO_URL`:** se cambia en el panel de Workers Builds; no se versiona porque `.env.*` está ignorado.
- **Verificación:** `wrangler deploy --dry-run` de ambos Workers correcto. Las pruebas sobre el dominio quedan pendientes porque aún no responde (NS en Cloudflare, sin registro del apex al momento de la consulta).

**Documentación:**
- ADR-096 y ADR-097;
- RC-37;
- seguridad 3.1 y 3.3;
- arquitectura inicial (correo);
- diseño de API 12.3;
- infraestructura 9.1, 9.3, 9.10 y la nueva 9.11, con los pasos externos de Queues (`mentelyx-transversal` y su DLQ, binding `COLA_TRANSVERSAL`) y de Resend (subdominio `correo.mentelyx.org.pe`, registros DNS, clave `sending_access` y secreto `RESEND_API_KEY`).

**Pendiente:**
1. Terminar el enlace del dominio y comprobar `humo-e2e` y `flujos-despliegue-e2e --sin-ia` contra `https://mentelyx.org.pe`.
2. Autorización para integrar en `main`; Workers Builds desplegaría ambos Workers.
3. Verificación DNS del dominio de Resend y nueva clave restringida.
4. Implementar el puerto y el adaptador de correo, el consumidor de la cola y los flujos de RF-02. Requiere autorización: no entra en la versión del 04/12.

### 32.1. Revisión del dominio y ruta sobrante (02/12/2026)

- **Ruta de Workers sobrante:** la ruta `mentelyx.org.pe` → `mentelyx-web` no tenía registro DNS. Se eliminó por la API, la única acción externa de esta revisión, con comprobación previa de que era la única ruta de la zona.
- **`www.mentelyx.org.pe`:** dominio personalizado activo, 200 en `/` y en `/api/v1/salud`.
- **Apex:** 530.
- **workers.dev:** 200 y habilitado.
- **`frontend/wrangler.jsonc`:** ahora declara apex y `www`. El despliegue de Wrangler reemplaza los dominios del Worker por los del archivo, comprobado en el código de Wrangler 4.166.
- **Token de Workers Builds:** no se pudo leer con OAuth (403); queda la verificación en el panel.
- No se publicó nada. Secuencia propuesta: infraestructura, sección 9.10.

## 33. Inicio por nivel, envío automático de la primera pregunta y barra lateral (02/12/2026, Claude Code; integrado en `main` el 03/12/2026 en un commit propio, después del dominio)

Ajustes pedidos por el propietario. Ninguno cambia contratos de la API, Neon ni el alcance de ADR-093. No se publicó nada.

- **Primera pregunta sin un segundo clic.** Al pulsar Enter en Inicio se crea el tema y la primera consulta se envía sola al abrir la pizarra. Mientras llega la respuesta, la pizarra muestra «Preparando tu explicación…» y se puede cancelar.
  - La consulta se envía una sola vez por tema, con una marca en `sessionStorage`. Volver atrás, recargar o abrir un enlace guardado con `?pregunta=` no la repite.
  - La pregunta empieza por las palabras de la persona y no repite «explícamelo».
  - El título del bloque y de la sesión muestra solo el tema, sin la instrucción añadida por Inicio, con `tituloDePregunta` en `features/bloques`. La pregunta completa se conserva en el contenido del bloque. El servidor sigue titulando la sesión con los primeros 80 caracteres del primer mensaje; la limpieza es solo de presentación.
  - Archivos: `espacio-estudio.tsx`, `espacios/[id]/page.tsx`, `primera-pregunta.ts` y `bloques/tutor.ts`.
- **Barra lateral.** «Nueva conversación» pasa al grupo Principal, justo debajo de Inicio (`marco-app.tsx`).
- **Inicio según el nivel educativo (ADR-095).** Cada experiencia preparada declara los niveles a los que se dirige (`niveles` en `experiencias/tipos.ts`).
  - Inicio muestra solo las recomendadas para el nivel de la cuenta, con `recomendadasPara` en `experiencias/catalogo.ts`.
  - Los ejemplos sugeridos también dependen del nivel (`EJEMPLOS_POR_NIVEL` en `empezar-tema.tsx`): Primaria no recibe cálculo y Universitario no recibe la galería escolar.
  - Una nota aclara que son ejemplos preparados por Mentelyx y que las pizarras de la persona son privadas.
  - «Ver todo» mantiene el catálogo completo con la etiqueta «Para …», porque el nivel orienta y no restringe.
  - En V1 no hay contenido publicado por otras personas: lo que aparece en «Explora y aprende» es contenido preparado por Mentelyx y rotulado como ejemplo.
- **Fórmulas.** El despliegue del 03/12, 00:00 UTC, que incluye ee77026, ya muestra KaTeX con sus fuentes cargadas, comprobado con capturas. Si alguien ve LaTeX sin formato, se recomienda una recarga forzada (Ctrl+Mayús+R), porque suele ser una versión antigua en caché.
- **Verificación.**
  - `tsc` sin errores.
  - Vitest unitarias + arquitectura: 26 archivos, 246/246 pruebas; las nuevas son `recomendadas.unit.test.ts` y `titulo-primera-pregunta.unit.test.ts`.
  - ESLint sin errores en las áreas tocadas.
  - Prueba manual en local con una cuenta sintética de Primaria y el Tutor NVIDIA local:
    - envío automático;
    - respuesta renderizada con fracciones en KaTeX;
    - título limpio;
    - sin reenvío al reabrir el enlace (11 consultas antes y después en el registro de la API).
- **Integración.** Autorizada por el propietario el 03/12/2026; regresión y Gitleaks en la sección 35, despliegue y E2E en la sección 36.

## 34. Dominio raíz vinculado: comprobaciones sin desplegar (03/12/2026, Claude Code)

El propietario vinculó `mentelyx.org.pe` como dominio personalizado de `mentelyx-web` desde el panel. No hubo despliegue ni push. Resultados completos en [infraestructura, sección 9.10](../../02-arquitectura-software/infraestructura-escalabilidad-y-recuperacion.md), «Comprobación del 03/12/2026».

- **Versiones para revertir:**
  - API `d40b7dac-2bb2-4cac-8df5-c8c95c4afda6` (anterior: `30fa0dcc-…`).
  - Web `d5af5027-b548-4f00-9a8e-13ca89162dbf` (anterior: `86944f49-…`).
- **Apex y `www`:** TLS 1.3 con certificado válido hasta 03/03/2027; `/`, `/auth/ingresar` y `/api/v1/salud` responden 200; cabeceras de seguridad presentes.
- **Bloqueo esperado:** las mutaciones en el apex reciben 403 «Origen no permitido» porque la API activa aún no incluye el dominio en `AUTH_ORIGENES`. El cambio ya está preparado en `backend/wrangler.jsonc` y espera la autorización de publicación.
  - E2E en el apex, sin IA: 8 aprobados, 11 fallidos (todos por esa causa), 3 omitidos.
  - Línea base en workers.dev: 21/21 aprobados.
- **Pendientes del propietario:**
  - `NEXT_PUBLIC_SITIO_URL` en Workers Builds: los enlaces canónicos y el sitemap siguen apuntando a workers.dev;
  - *Always Use HTTPS*: el puerto 80 responde 200;
  - la redirección `www` → apex;
  - los permisos de los tokens de compilación.

## 35. Registro e inicio de sesión en el dominio: diagnóstico, colas y preparación de la integración (03/12/2026, Claude Code)

El propietario informó que `https://mentelyx.org.pe` carga, pero no permite registrarse ni iniciar sesión. Detalle completo en [infraestructura, sección 9.10](../../02-arquitectura-software/infraestructura-escalabilidad-y-recuperacion.md), «Diagnóstico del registro y del inicio de sesión en el dominio (03/12/2026)».

- **Causa.** La API activa (`d40b7dac-…`) tiene `AUTH_URL` y `AUTH_ORIGENES` solo con workers.dev.
  - `verificarOrigen` responde 403 «Origen no permitido» a toda mutación que llega con `Origin: https://mentelyx.org.pe`, antes del CSRF y de Better Auth.
  - No son la causa: el CSRF, las cookies `__Host-`/`__Secure-`, Better Auth, el DNS, el TLS ni `NEXT_PUBLIC_SITIO_URL`.
- **Corrección preparada (sin desplegar).** En `backend/wrangler.jsonc`, `env.demostracion`:
  - `AUTH_URL = https://mentelyx.org.pe`;
  - `AUTH_ORIGENES` = el dominio y `https://mentelyx-web.roberamqui.workers.dev`, que queda como respaldo.
  - Tipos regenerados en `worker-configuration.d.ts`.
  - No se desactiva ninguna defensa.
- **Comprobación local de esa configuración.** API en el puerto 8794 con `ENTORNO=staging`, PostgreSQL de Docker y una cuenta sintética `@ejemplo.test`:
  - apex: registro 201, inicio de sesión 200 con `__Secure-mentelyx.session_token`, sesión 200, cierre 200;
  - workers.dev: inicio de sesión 200;
  - `www` y un origen ajeno: 403, como se espera. `www` necesita la redirección a apex.
- **Colas creadas por el propietario.** `mentelyx-transversal` (`e5801265886b465a95fbdf9bea308ddf`) y `mentelyx-transversal-dlq` (`cbae52182fec430b9ccf126dab4e8996`):
  - jurisdicción global, retención de 4 días;
  - 0 productores y 0 consumidores;
  - sin *bindings* a propósito: no entran en este despliegue. Ver [infraestructura, sección 9.11](../../02-arquitectura-software/infraestructura-escalabilidad-y-recuperacion.md).
- **Auditoría.** [Auditoría de la arquitectura implementada](../../05-evaluacion-arquitectonica/05-auditoria-de-la-arquitectura-implementada.md), con fecha 03/12/2026.
- **Regresión (03/12/2026)** sobre la copia de trabajo:

  | Paso | Resultado |
  |---|---|
  | `tsc` | sin errores |
  | ESLint | sin errores |
  | Vitest unitarias + arquitectura | aprobadas |
  | Jest con cobertura | aprobada |
  | Migraciones locales | aplicadas |
  | Integración | 72/72 |
  | Workers (`workerd`) | 5/5 |
  | `wrangler deploy --env demostracion --dry-run` | correcto |

  - En la primera pasada fallaron 2 pruebas de Redis (integración 71/72 y workers 4/5): Docker no pudo publicar Redis en el puerto 56379, que Windows reserva (rango excluido 56304–56403).
  - Se levantó Redis sin publicar ese puerto, con un *override* temporal fuera del repositorio, y ambas suites pasaron completas.
  - Observación: con Redis inalcanzable, la prueba de Redis obtuvo `Retry-After: 61` y espera como máximo 60. No afecta a la demostración, que no tiene secretos de Upstash y usa el límite SQL, pero queda anotado.
- **Gitleaks 8.30.1.** 88 hallazgos en el directorio, todos en archivos ignorados por git (`.dev.vars*`, `.secretos`, `.next`, `.open-next`, `.wrangler`, `dist`). Ninguno en los archivos que entran en la integración.
- **Integración preparada (no ejecutada).** Dos commits sobre `origin/main` (`ee77026`), sin cambiar de rama ni tocar la copia de trabajo:
  1. Re-aplicar 96d6603 (flujos E2E, siembra segura, guion). El registro de continuidad se fusiona a tres vías, con el párrafo del compañero primero.
  2. Dominio: `backend/wrangler.jsonc`, `worker-configuration.d.ts`, ADR-096, ADR-097, RC-37, seguridad, API 12.3, infraestructura 9.10 y 9.11, la auditoría y las evidencias E2E del 03/12.
  - Fuera de la integración:
    - `frontend/wrangler.jsonc` (rutas): los dominios ya existen en el panel y un despliegue sin rutas los conserva;
    - los cambios de experiencia de la sección 33;
    - la cobertura HTML regenerada;
    - `marca/generado/`;
    - Redis, Resend y los *bindings* de colas.
  - Despliegue: la versión activa de la API se subió 71 s después de ee77026, que no tocaba el backend. Eso indica que Workers Builds despliega ambos Workers al publicar en `main`; es una inferencia que el propietario debe confirmar en el panel. Si no fuera así: `npx wrangler deploy --env demostracion` desde `backend/`, con el mismo commit.
  - Revertir: `npx wrangler versions deploy d40b7dac-2bb2-4cac-8df5-c8c95c4afda6@100% --env demostracion` desde `backend/`.
- **Pendiente.**
  - Del propietario: `NEXT_PUBLIC_SITIO_URL = https://mentelyx.org.pe` en Workers Builds antes del push, la redirección `www` → apex y *Always Use HTTPS*.
  - Autorización del push a `main`.
  - Después del despliegue: `node scripts/flujos-despliegue-e2e.mjs` contra el apex y contra workers.dev.

## 36. Dominio propio en producción de la demostración: despliegue y E2E (03/12/2026, Claude Code)

El propietario autorizó el push a `main` y completó la configuración externa:

- `NEXT_PUBLIC_SITIO_URL = https://mentelyx.org.pe` en Workers Builds, con `NODE_VERSION` 24;
- *Always Use HTTPS*;
- la regla de redirección `www` → apex.

- **Integración del dominio.** `ee77026..510785c`: `3e33a56` (flujos E2E, siembra segura, guion) y `510785c` (dominio).
  - Gitleaks sobre los dos commits: sin hallazgos.
  - Workers Builds desplegó los dos Workers en unos 60 s, lo que confirma la inferencia de la sección 35.

  | Worker | Versión desplegada | Versión para revertir |
  |---|---|---|
  | `mentelyx-api` (`demostracion`) | `d109a0f5-94e9-4c96-8a2d-d766791f1d3a` | `d40b7dac-2bb2-4cac-8df5-c8c95c4afda6` |
  | `mentelyx-web` | `82cece46-043b-4a3f-9d35-4cceab9f3845` | `d5af5027-b548-4f00-9a8e-13ca89162dbf` |

- **Configuración comprobada en la versión activa de la API:**
  - `AUTH_URL = https://mentelyx.org.pe`;
  - `AUTH_ORIGENES` con el dominio y workers.dev;
  - *bindings*: solo `ai`, `r2_bucket`, variables y secretos;
  - 0 colas, sin Upstash, Resend ni Culqi.
- **Comprobaciones HTTP:**
  - `http://` → 301 a `https://`;
  - `www` → 301 al apex, conservando la ruta y la consulta;
  - el apex y workers.dev del frontend responden 200;
  - `mentelyx-api.roberamqui.workers.dev` responde 404: la API sigue privada;
  - el enlace canónico y el sitemap ya apuntan a `https://mentelyx.org.pe`.
- **E2E con IA** (`scripts/flujos-despliegue-e2e.mjs`): 21 aprobados, 0 fallidos y 1 omitido (límite de intentos, opcional), tanto en el apex como en workers.dev. El recorrido cubre:
  - registro, perfil académico, cierre de sesión y sesión revocada;
  - contraseña incorrecta (401);
  - inicio de sesión con `__Host-mentelyx.csrf` y `__Secure-mentelyx.session_token` (HttpOnly, Secure, SameSite=Lax);
  - CSRF sin token (403) y origen ajeno (403);
  - Tutor IA (Workers AI, `@cf/google/gemma-4-26b-a4b-it`) con reintento idempotente;
  - persistencia en MongoDB, `Cache-Control: private, no-store`;
  - cuenta menor solo por proveedor sin retención;
  - autorización por recurso (404), páginas protegidas (307) y API sin sesión (401).
  - Evidencias: `flujos-despliegue-2026-12-03-{apex,workersdev}-desplegado.json`.
- **E2E de evaluaciones** (nuevo `scripts/flujos-evaluaciones-e2e.mjs`): 9/9 en el apex y 9/9 en workers.dev. Cubre:
  - preparación con plan, banco validado sin soluciones expuestas;
  - práctica con corrección inmediata;
  - simulacro con calificación oficial única en el servidor (2/3);
  - resultados y seguimiento;
  - aislamiento entre cuentas (404) y cierre de sesión.
  - Evidencias: `flujos-evaluaciones-2026-12-03-{apex,workersdev}.json`.
  - En la primera ejecución, un paso del script falló por una suposición del propio script: esperaba una carpeta de Exámenes por omisión, pero las cuentas nuevas no tienen ninguna y `carpetaId` es opcional. Se corrigió el script, no el producto.
- **Datos.** Solo cuentas sintéticas `@ejemplo.test` en la base del entorno de demostración. Neon production no se tocó.
- **Experiencia de usuario (sección 33).** Se integró en un commit separado, `510785c..d103ac2`, para poder revertirla por sí sola. Gitleaks: sin hallazgos.
  - Workers Builds desplegó la API `56129dac-98d1-4896-b3e4-1cb5b620ed6b` y la web `6251135a-a694-45a7-b050-fde39333fdde`.
  - Versiones para revertir solo este cambio: API `d109a0f5-…` y web `82cece46-…`.
  - E2E con IA: 21/21 en el apex y en workers.dev. E2E de evaluaciones: 9/9 en ambos. Evidencias: `*-experiencia.json`.
  - Prueba en el navegador sobre `https://mentelyx.org.pe`, con una cuenta sintética:
    - registro por pasos desde el formulario (el validador rechazó, como corresponde, una contraseña que contenía parte del correo);
    - Inicio con ejemplos «para Secundaria» y «Nueva conversación» bajo Inicio;
    - «La fotosíntesis»: la primera consulta se envió sola, el bloque se titula «Tu pregunta: La fotosíntesis» sin la instrucción y las fórmulas se renderizan con KaTeX;
    - al recargar no se reenvió (2 mensajes y 59 consultas, igual que antes);
    - `www` → apex con la sesión activa;
    - cierre de sesión que vuelve a la portada;
    - inicio de sesión desde el formulario, con el tema en «Temas recientes».
  - Este último registro queda en la copia de trabajo para el próximo commit autorizado: publicarlo ahora dispararía otro despliegue idéntico.

## 37. Pagos con Culqi en modo TEST (03/12/2026, Claude Code; rama `feature/pagos-culqi-test`, sin desplegar)

**Pedido del propietario:** integrar Culqi en modo TEST en M5 (ADR-082, ADR-093), con precio validado en el backend, idempotencia, activación del plan solo tras verificar el pago y webhook. Sin llaves LIVE, sin cobros reales, sin tocar Neon production y sin Resend. Decisión registrada como **ADR-098**.

**Planes de M5 informados al propietario** (versión `piloto-2026-11-20`, PEN, mensuales; migración 0001):

| Plan | Precio | Generales | Técnicas | Razonamiento | Evaluaciones | Ilustraciones | Almacenamiento |
|---|---|---|---|---|---|---|---|
| Estándar (`EST_ESTANDAR`) | S/ 39.90 | 250 | 100 | 20 | 10 | 10 | 2 GB |
| Plus (`EST_PLUS`) | S/ 59.90 | 450 | 200 | 50 | 20 | 25 | 5 GB |
| Premium (`EST_PREMIUM`) | S/ 89.90 | 750 | 350 | 100 | 40 | 50 | 10 GB |

El plan Gratuito (S/ 0) no se compra. Los planes docentes quedan fuera de V1 (ADR-093).

**Implementado:**
- **Contratos:** `packages/contratos/src/pagos.ts`.
- **Dominio:**
  - `compra-plan.ts` reúne las reglas: céntimos sin coma flotante, fin del periodo y correspondencia cargo-compra.
  - `pasarela-pagos.port.ts` define los puertos.
- **Casos de uso:** `compras-plan.use-cases.ts`.
- **Adaptador:** `culqi-pasarela.adapter.ts` usa `fetch`, rechaza cualquier llave que no sea `sk_test_` y trata la red y los 5xx como INCIERTOS.
- **Repositorio:** `postgres-compras-plan.repository.ts`, con bloqueo por persona y activación transaccional.
- **Controlador:** `pagos.controller.ts`.
- **Migración 0010:** crea `plan_purchases`.
- **Correo de la sesión:** se obtiene con la API pública de M1 `correoDeSesion`.
- **Frontend:** página `/configuracion/plan` con Culqi Checkout Custom y un aviso de modo de prueba. Lleva una CSP propia limitada a esa ruta (`https://*.culqi.com`). Se enlaza desde Configuración solo si los pagos están habilitados.
- **`asegurarPlanGratuito`:** el periodo gratuito empieza donde terminó uno pagado dentro del mismo mes, para no chocar con `rb_periodos_sin_solape_ex`.

**Rutas:**
- `GET /api/v1/pagos/configuracion`
- `POST /api/v1/pagos/compras` (sesión, Origin, CSRF e Idempotency-Key; el cuerpo es `{producto, token}`)
- `GET /api/v1/pagos/compras/{id}`
- `POST /api/v1/webhooks/culqi`: va antes de Origin/CSRF y vuelve a consultar el cargo a Culqi.

**Variables:**
- `PAGOS_MODO` (`deshabilitado` o `test`).
- `CULQI_LLAVE_PUBLICA` (var).
- `CULQI_LLAVE_SECRETA` (secreto).
- Opcionales: `CULQI_WEBHOOK_USUARIO` y `CULQI_WEBHOOK_CLAVE` (secretos).

Las llaves RSA no hacen falta: la tarjeta se tokeniza en el navegador.

**Resultados reales:**
- Unitarias y arquitectura: 27 archivos, 254/254.
- Integración: 9 archivos, 82/82. Incluye 10 pruebas de compra con la pasarela de prueba:
  - éxito con reintento idempotente;
  - Idempotency-Key reutilizada → 422;
  - segunda compra en el periodo pagado → 400 `PLAN_DE_PAGO_VIGENTE`;
  - rechazo;
  - 3DS sin cobro;
  - monto del cliente rechazado;
  - tres compras simultáneas → un solo cargo;
  - respuesta incierta → PENDIENTE y confirmación por webhook;
  - evento falso ignorado;
  - cargo con otro monto → ERROR sin activar;
  - Basic del webhook.
- Runtime de Workers: 5/5.
- `tsc` del backend y del frontend, y ESLint: sin errores.
- Gitleaks sobre los archivos cambiados: sin hallazgos. Las llaves ficticias de las pruebas se arman en tiempo de ejecución.
- La migración 0010 se aplicó solo al PostgreSQL local de Docker.

**Pruebas reales contra Culqi TEST** (03/12/2026, noche):
- **Credenciales:** `backend/.secretos/culqui.env`, excluido de Git (`.gitignore`: `.secretos/`) y sin archivos rastreados. Se cargan con `scripts/con-secretos-culqi.mjs`, que:
  - acepta solo `PAGOS_MODO` y `CULQI_*`;
  - rechaza llaves que no sean de prueba;
  - quita `DATABASE_URL` para usar solo el PostgreSQL local;
  - no escribe copias ni imprime valores.
- **Resultado:** `compras-plan-culqi-real.integration.test.ts`, 5/5. Evidencia sin secretos en `docs/05-evaluacion-arquitectonica/evidencias/pagos/culqi-test-2026-12-04.json`.
  - Exitoso (4111…): `PAGADA`, cargo verificado con `GET /v2/charges/{id}` y plan Estándar activo (6,1 s).
  - Misma Idempotency-Key: misma compra, sin otro cargo (263 ms).
  - Otra clave en el periodo pagado: 400 `PLAN_DE_PAGO_VIGENTE`.
  - Fondos insuficientes: `RECHAZADA`, con el mensaje del emisor.
  - Token reutilizado: Culqi lo deniega → `ERROR`, sin activar nada.
  - Webhook con un cargo real y el evento en la forma documentada: compra PENDIENTE → `PAGADA` y plan Premium. El evento repetido no tiene efecto.
- **Hallazgo y corrección:** el rechazo real llega como HTTP 400 con `type: "operacion_denegada"`, `decline_code` y `charge_id`, no como `card_error`. El adaptador lo clasificaba como ERROR; ahora lo clasifica como RECHAZADA (prueba unitaria con la forma real).
- **Checkout Custom en el navegador:** Chrome, con playwright-core instalado fuera del proyecto, en un arnés con la misma CSP de `/configuracion/plan` y la misma configuración de `CompraPlan`.
  - El formulario se abre en un iframe de `checkoutview.culqi.com`, sin violaciones de CSP ni errores de consola.
  - Las tarjetas 4111… y 4000 0400… emitieron `tkn_test_`.
  - Esos tokens del navegador, enviados al backend real: Plus `PAGADA` y Premium `RECHAZADA`.
  - Se corrigió el botón, que repetía el monto («Pagar S/ 39.90 S/ 39.90»).
  - La página `/configuracion/plan` dentro de Next.js no se probó en el navegador: el build de OpenNext falla en Windows (EPERM).
- **Webhook, según la especificación OpenAPI oficial (`apidocs.culqi.com/apiculqi.yaml`):**
  - Eventos de cargo: `charge.creation.succeeded` (configurar) y `charge.creation.failed` (opcional).
  - Cuerpo: `{object:"event", id, type, creation_date, data}`, con `data` como texto JSON. En CulqiPanel: Eventos → Webhook → +Añadir.
  - La documentación no ofrece firma ni autenticación. La seguridad descansa en volver a consultar el cargo con la llave secreta, como ya está implementado.
- **Migración 0010:** MIG-04 OK (11 migraciones desde una base vacía, idempotente y sin deriva).
- **Despliegue preparado:** `PAGOS_MODO: "deshabilitado"` explícito en `env.demostracion`. `wrangler deploy --dry-run --env demostracion` compila. No se aplicó en Neon ni se desplegó.
- **Regresión:**
  - Unitarias y arquitectura: 258/258.
  - Integración: 81/82. La que falló es la de Redis de `mvp-vertical`, en archivos que Copilot está modificando; pasó al repetirla (22/22).
  - Workers: 5/5.
  - Gitleaks sobre los archivos de pagos: sin hallazgos.

**Pendiente (no simulado como operativo):**
- 3D Secure, renovaciones, cambios de plan, devoluciones, comprobantes y conciliación periódica.
- Autenticación del webhook según la documentación de Culqi.
- Nombres exactos de los eventos.
- Despliegue y migración en Neon: requieren autorización.
- Afiliación de producción.

## 38. Redis para el límite de tasa de M6 (03/12/2026)

- Implementación en la rama `feature/redis-integration` desde el checkout existente; no se creó un worktree adicional.
- Upstash REST ejecuta `INCR` + `PEXPIRE` mediante `EVAL` atómico, con clave HMAC y TTL de 60 s; timeout 200 ms. Fallo/timeout degrada a SQL; cuotas de M5 permanecen autoritativas en PostgreSQL.
- `Retry-After` SQL queda entre 1 y 60 s cuando `createdAt` supera por milisegundos el reloj de admisión.
- No se añade Circuit Breaker: `worker.ts` crea infraestructura por petición; un breaker local no se comparte entre solicitudes y uno distribuido requeriría otro componente.
- Pruebas unitarias 4/4. El adaptador ahora envía `EVAL` atómico al endpoint REST raíz (no a `/multi-exec`). En Upstash TEST, una prueba temporal del adaptador con timeout diagnóstico de 10 s admitió 6 de 12 llamadas concurrentes, rechazó 6 y no usó SQL; una prueba directa observó contadores únicos 1–12 y TTL válido. Con el timeout real de 200 ms, la integración local de la aplicación agotó el timeout en todas las llamadas y pasó por SQL, que mantuvo 6 × 200 + 429. Una petición directa aislada tardó 1,09 s; medir la meta de 200 ms requiere Workers en la región objetivo. El emulador local no valida EVAL (devuelve `QUEUED` o error). El fallo previo de 7 × 200 no se reprodujo. La prueba temporal se retiró; no se cargaron secretos remotos, desplegó ni modificó Neon production.

## 39. Cloudflare Queues, Outbox/Inbox y DLQ (03/12/2026, Codex; sin desplegar)

- **Implementado en `E:\Mentelyx`, rama abierta `feature/redis-integration`:** Outbox M2 → productor `COLA_TRANSVERSAL` → `worker.queue()` → Inbox e índice RAG M6. Se conserva el cron `*/5 * * * *`, el contrato `FuenteRegistrada` y el id SQL. ACK después de COMMIT; duplicados concurrentes no repiten lectura/embeddings. Tres reintentos de consumo (5/30/120 s + jitter) y DLQ nativa; errores definitivos usan el binding adicional `COLA_TRANSVERSAL_DLQ`. Se protegen los cierres del lease del relay con el número de intento.
- **Trazabilidad:** ADR-008, ADR-017, ADR-042; SDD-V1-04 (HU-73, RF-101/RF-102, EQ-32). Contrato único en [API §3.2](../../03-diseño-de-software/diseño-externo/02-diseño-de-api-y-contratos.md#32-incremento-queues-para-las-fuentes-privadas-de-v1-03122026). [Infraestructura §9.11](../../02-arquitectura-software/infraestructura-escalabilidad-y-recuperacion.md#911-cloudflare-queues-y-resend-pasos-externos-adr-008-adr-096-02122026) contiene configuración, comandos de despliegue y recuperación manual. Uso acotado de la cola transversal para las fuentes de V1; no se crean nuevas colas ni se sustituyen las colas especializadas del diseño de ampliación.
- **Archivos de esta intervención (17):**
  - Compartidos: `backend/src/app.ts` (solo puerto opcional `entregarEventos` y su selección), `backend/src/worker.ts` (productor, `queue()` y cierre de conexiones), `backend/wrangler.jsonc` (bloques `queues`, conservando variables ajenas), `backend/vitest.workers.config.ts` (observador DLQ solo local).
  - Mensajería: `backend/src/shared/bd/relay.ts`, `backend/src/shared/colas/transversal.ts`, `backend/src/shared/colas/bindings.d.ts`.
  - Indexación M6: `backend/src/modules/tutor-ia-rag/aplicacion/indexar-fuente.use-case.ts`, `backend/src/modules/tutor-ia-rag/dominio/tutor.ts` (solo `IndexadorPort`), `backend/src/modules/tutor-ia-rag/infraestructura/postgres-indice-rag.repository.ts`.
  - Pruebas: `backend/src/shared/colas/tests/transversal.unit.test.ts`, `backend/src/tests/colas.integration.test.ts`, `backend/tests-workers/colas.test.ts`.
  - Documentos: este registro, `docs/02-arquitectura-software/infraestructura-escalabilidad-y-recuperacion.md`, `docs/03-diseño-de-software/diseño-externo/02-diseño-de-api-y-contratos.md`, `docs/06-SDD/documento-de-diseño-de-software.md`.
- **Verificaciones ejecutadas:** 15/15 unitarias, 11/11 integración y 3/3 workerd/Miniflare; TypeScript del backend, ESLint focalizado y `git diff --check` sin errores. Build Wrangler `--dry-run --env demostracion` exitoso, sin despliegue; conserva avisos de variables locales no heredadas y del adaptador `whatwg-url`. Pruebas SQL en una base temporal propia del PostgreSQL local, eliminada al terminar; embeddings sintéticos de 1024 dimensiones, no consumo de Workers AI real. El runtime comprobó el paso nativo a DLQ después de cuatro entregas; únicamente las esperas de reintento se aceleran en esa prueba. Las esperas reales se comprueban en las unitarias.
- **Comandos de pruebas desde la raíz:** `node node_modules/vitest/vitest.mjs run --project unitarias backend/src/shared/colas/tests/transversal.unit.test.ts`; `node node_modules/vitest/vitest.mjs run --project integracion backend/src/tests/colas.integration.test.ts`; `node node_modules/typescript/bin/tsc -p backend/tsconfig.json`. Desde `backend/`: `node ../node_modules/vitest/vitest.mjs run --config vitest.workers.config.ts tests-workers/colas.test.ts` y `node node_modules/wrangler/bin/wrangler.js deploy --dry-run --env demostracion --outdir dist/queues`.
- **Límites y siguiente paso:** integración remota y alertas operativas pendientes. Validar los cambios compartidos con Culqi/Redis y seguir §9.11 antes de cualquier publicación autorizada. No se modificaron adaptadores Culqi/Redis, autenticación ni frontend; no se implementó Resend. Sin cambios de dependencias ni migraciones propios, sin commit/push/despliegue y sin acceso a Neon production. La auditoría del 03/12 se conserva como fotografía del despliegue anterior.
- **Corrección del modo de trabajo:** antes de la corrección del propietario se creó `E:\Mentelyx-queues` desde `origin/main` y se prepararon dependencias allí. No se editó código en ese worktree; su `git status --short` se verificó vacío. Se conserva sin borrar. Todos los cambios de esta intervención se hicieron después en el checkout original, con sus dependencias existentes.

## 40. Coordinación de Culqi, Redis y Queues (04/12/2026; despliegue y validación)

- **Publicación:** commits `8dc6bf9` (backend) y `fd86973` (frontend) están en `main`. Tras el push se desplegaron `mentelyx-api` versión `00f0c611-c974-4818-abd1-5c999561027f` y `mentelyx-web` versión `6faebf6b-7a00-4dba-8b20-79cc37f4e364`, ambas al 100 %. `wrangler secret list --name mentelyx-api` mostró los nombres `AUTH_SECRET`, `DATABASE_URL`, `MONGODB_URL`, las dos claves Culqi y las dos variables Upstash; no se expusieron valores. `PAGOS_MODO=test`, confirmado también por la página de compra. El intento con `--env demostracion` falló porque Wrangler buscó el Worker `mentelyx-api-demostracion`, que no existe; no se usó ese error como prueba de falta de secretos.
- **Configuración remota:** `wrangler triggers deploy --dry-run --show-diff` informó que no hubo cambios en dominios, rutas, cron, `workers.dev` ni Preview URLs. `mentelyx-transversal` tiene un productor y un consumidor; `mentelyx-transversal-dlq`, un productor y ningún consumidor. Los secretos opcionales `CULQI_WEBHOOK_USUARIO` y `CULQI_WEBHOOK_CLAVE` no están configurados.
- **Flujos desplegados:** los E2E previos dieron 16/16 y 9/9, incluyendo registro/login, Tutor IA, fuente procesada por Queues hasta `LISTA` e indexación RAG con cita. La salud pública vía frontend respondió 200; rutas privadas sin sesión respondieron 401. El Worker de API continúa sin ruta pública directa.
- **Checkout y pago:** la página autenticada cargó el iframe seguro de Checkout Custom. El 04/12 se completó un único pago con tarjeta Culqi TEST oficial; Mentelyx informó el plan Estándar activo hasta el 03/01/2027. Tras recargar, el plan siguió vigente. La guía de [tarjetas de prueba de Culqi](https://docs.culqi.com/es/documentacion/pagos-online/tarjetas-de-prueba) identifica estos datos como exclusivos del ambiente de integración; no se realizó un cobro real.
- **Webhook pendiente de evidencia:** la activación del plan queda demostrada por el flujo de compra que crea el cargo y consulta su estado a Culqi. No se capturó un log que pruebe la entrega externa de `charge.creation.succeeded`; no afirmar recepción hasta verificarla en observabilidad o en CulqiPanel. Una prueba previa con un cargo ficticio respondió 503 al no poder confirmarlo con Culqi, sin activar un plan. La autenticación Basic es opcional en el código y no está configurada.
- **Redis:** desde Workers se registró `TimeoutError` al superar el timeout de 200 ms y se usó el respaldo SQL. El Tutor continuó funcionando. No se midió la latencia de una respuesta Redis exitosa; el objetivo de 200 ms sigue sin validarse.
- **Migración y entorno:** 0010 ya estaba aplicada en Neon `development`; no se repitió. Neon production no se modificó. Se conserva el historial de versiones anteriores de Workers para rollback. El build local OpenNext en Windows sigue fallando al crear un symlink (`EPERM`); la versión frontend publicada fue generada por el build remoto.

## 41. Cierre de integraciones sobre el despliegue: webhook, Queues y Redis (04/12/2026, Claude Code; sin commit ni despliegue)

Evidencia: [`evidencias/integraciones/fase-b-2026-12-04.json`](../../05-evaluacion-arquitectonica/evidencias/integraciones/fase-b-2026-12-04.json). Fuente: `wrangler tail mentelyx-api` (solo nombres de evento y campos permitidos por `shared/registro.ts`). Ningún secreto se imprimió ni se copió.

- **Webhook Culqi, entrega real confirmada.** A las 05:04:12 UTC llegó `charge.creation.succeeded` a `POST /api/v1/webhooks/culqi`: 200, `pagos.webhook.culqi resultado ACTIVADA`, 1301 ms. Llegó mientras la compra iniciada desde el navegador (8892 ms; cargo 201 `venta_exitosa`) aún respondía. El candado por usuario resolvió la activación concurrente sin duplicarla. Esto cierra el pendiente «Webhook pendiente de evidencia» de §40.
- **Defecto demostrado y corregido: 503 ante un cargo inexistente.** Culqi TEST responde `HTTP 400 parameter_error` (código `CNP0002`) al consultar un cargo que no existe, no 404. `consultarCargo` lo trataba como INCIERTO, de modo que el webhook respondía 503 y Culqi reintentaría un evento falso. Ahora ese 400 equivale a «no existe» y el evento queda IGNORADO con 200; un 401 o un 5xx siguen siendo inciertos. Archivos: `culqi-pasarela.adapter.ts` y una prueba nueva en `compra-plan.unit.test.ts` (9/9). La seguridad del webhook sigue siendo la consulta del cargo con la llave secreta. Culqi no documenta firma, y la autenticación Basic sigue opcional y sin configurar.
- **Queues remotas confirmadas.** Fuente subida (202, 05:06:13). El consumidor `cola:mentelyx-transversal` registró `colas.procesado M6 PROCESADO` a las 05:06:21 y la fuente quedó `LISTA`; el relay cron (05:05:47) tenía 0 pendientes. Aviso observado: `bd.pool.cliente_ocioso descartado`, sin error de la petición. `humo-e2e` sobre `mentelyx.org.pe`: 16/16.
- **Redis desde Workers, medición.** Se usó un Worker temporal con `wrangler dev --remote`, una vista previa efímera que no deja un Worker desplegado; ya se detuvo. Ejecutó la misma operación del limitador (EVAL INCR+PEXPIRE) con las credenciales TEST de `.secretos/`.
  - La vista previa corrió en el colo **MIA**. Producción atiende a este cliente desde **EZE**, que no pudo medirse.
  - Régimen estable: 104–113 ms.
  - Hay un segundo modo de 190–209 ms: 7 de 30 EVAL (23 %) llegaron a ≥200 ms.
  - La primera llamada de un isolate nuevo superó siempre los 200 ms (PING 352 ms; EVAL `TimeoutError`) por el handshake TLS.
  - En producción, 2 de 3 consultas del Tutor registraron `limite_tasa.redis_no_disponible TimeoutError` y usaron SQL, con respuesta 200.
  - **Conclusión:** con 200 ms y poco tráfico (isolates fríos), el límite opera casi siempre por el respaldo SQL. La corrección no se ve afectada, pero Redis aporta poco. **El timeout no se cambió.**
  - Opciones, para decisión documentada:
    1. ~~Mover la base Upstash~~: descartado. Sus IP pertenecen a AWS `sa-east-1` (São Paulo), según los rangos públicos de AWS; es la región más cercana a Perú. Upstash no cambia de región una base existente: habría que crear otra.
    2. Ajustar el presupuesto con base en la medición desde el colo real (la instrumentación de abajo la hará posible tras el despliegue).
    3. Mantener 200 ms y aceptar SQL como vía habitual en los isolates fríos.
  - El timeout se explica por la primera conexión TLS de cada isolate, no por la distancia.
- **Coherencia Redis/SQL.**
  - Redis cuenta intentos en una ventana fija de 60 s; SQL cuenta las consultas admitidas en una ventana deslizante de 60 s.
  - Si un EVAL abortado por timeout llega a aplicarse, Redis cuenta una consulta de más: es conservador. En la muestra no se aplicó.
  - Las admisiones resueltas por SQL no incrementan Redis. Al alternar ambas vías, el tope efectivo puede superar 6 por minuto: hasta 6 más las admitidas por SQL en la misma ventana, además del borde conocido de la ventana fija.
  - No afecta las cuotas comerciales: M5 sigue siendo autoritativo en PostgreSQL.
  - Pendiente de decidir si se acepta esta tolerancia o se replica la admisión SQL en Redis.
- **Instrumentación añadida.** El limitador registra ahora `limite_tasa.redis {ms, resultado}` y añade `ms` al aviso de timeout. Solo usa campos permitidos, sin clave ni actor, para medir el presupuesto desde el colo real en el próximo despliegue. Prueba: `limite-tasa.unit.test.ts` (4/4); TypeScript del backend sin errores.
- **Hallazgo sin corregir: CSP y el beacon de Cloudflare Web Analytics.** Cloudflare inyecta `static.cloudflareinsights.com/beacon.min.js` en `mentelyx.org.pe` y la CSP lo bloquea, lo que deja un error en consola. Sin efecto funcional. Pide una decisión:
  - permitir `static.cloudflareinsights.com` en `script-src` y `cloudflareinsights.com` en `connect-src`; o
  - desactivar la inyección automática en el panel.
- **Pendientes de verificación:** usuario restringido de MongoDB y acceso de red de Atlas. El worktree `E:\Mentelyx-queues` está limpio y se conserva hasta autorizar su retiro.
- **Cambios locales de otras sesiones, conservados:** pizarra (`barra-herramientas.tsx`, `entrada-tutor.tsx`, `pizarra.css`, `herramientas-compactas.css`, `pedagogia.ts`, `index.ts`), `espacio-estudio.tsx` e `iconos.tsx`. No están publicados ni se dan por terminados.
- **Publicación autorizada por el propietario (04/12/2026)** en `main`, junto con:
  - la pizarra compacta del 03/12, probada en local por el propietario y nunca publicada hasta ahora (por eso no aparecía en el celular);
  - botones «Empezar gratis» y «Elegir plan» en `/planes`, que llevan a la compra y conservan el plan elegido al iniciar sesión;
  - las tarjetas de prueba de Culqi visibles en la compra cuando el modo es TEST;
  - [ADR-099](../../01-analisis-de-sistema/07-decisiones-arquitectonicas.md#13-cuenta-docente-con-verificación-automática-y-revisión-por-excepción-adr-099-04122026).

## 42. Cuenta docente, verificación automatizada y administración con MFA (04/12/2026, Claude Code; sin desplegar)

**Decisiones del propietario (04/12/2026).**

- Upstash sigue en São Paulo, y se mantienen el timeout de 200 ms y la telemetría de §41.
- **Pendiente registrado:** la consistencia del límite entre Redis y SQL. Las admisiones resueltas por SQL no incrementan Redis (§41). La regresión de integración del 04/12 lo reprodujo: bajo carga, la 7.ª consulta pasó porque la primera llamada a Redis superó los 200 ms. Aislada, la misma prueba pasa.
- Se conserva ADR-099, con cuatro procesos separados: identidad, credenciales, autorización para enseñar y suscripción. Extraer datos de un documento no acredita su autenticidad. Una persona revisa los casos no verificables y la atención a menores.

**Implementado (bloques 1–4).** Pruebas: 290 unitarias y de arquitectura; 11 de integración de M4 y 12 de M1; regresión de integración 103/104 (la única falla es el pendiente Redis/SQL).

- **Migración 0011** (`0011_docentes_habilitacion_mfa`), aditiva:
  - en M1: `users.account_type`, `users.two_factor_enabled`, `user_two_factors`, y `education_level` anulable solo para adultos;
  - en M4: `teacher_profiles`, `teaching_accreditations`, `accreditation_documents` y `accreditation_decisions` (INSERT-only).
  - Aplicada en el Docker local. MIG-04 correcta. **No está aplicada en Neon.**
- **Registro diferenciado.** `POST /auth/registro` acepta `tipoCuenta`:
  - `SUPERADMIN` responde 400 `TIPO_CUENTA_NO_PERMITIDO`;
  - un docente menor de edad recibe 422 `EDAD_INSUFICIENTE_DOCENTE` antes de crear la cuenta;
  - el docente elige la modalidad y no tiene nivel educativo.
  - M4 crea el perfil docente mediante un enlace tardío en `app.ts`.
- **Correo.** `POST /auth/correo/verificacion` y `GET /auth/correo/verificar` (302 a Configuración), con `CorreoPort` y tres adaptadores:
  - Resend, con `RESEND_API_KEY` y `CORREO_REMITENTE`;
  - consola, solo en desarrollo y CI;
  - no configurado, que responde 503 y deja el correo sin verificar.
  - **Pendiente:** validar el envío real cuando exista la llave de Resend.
- **Segundo factor (TOTP).**
  - Activación y confirmación: `/auth/segundo-factor/activacion|confirmacion`. Confirmar cierra todas las sesiones.
  - Ingreso en dos pasos: `/auth/login` y luego `/auth/segundo-factor`, que acepta el código TOTP o un código de respaldo de un solo uso.
  - La administración exige `SUPERADMIN` y MFA: sin MFA responde 403 `MFA_REQUERIDA`; a otras cuentas, 404.
  - El superadministrador se aprovisiona con `backend/scripts/aprovisionar-superadmin.mjs`, que solo funciona en localhost salvo autorización expresa.
- **Habilitación (API 2.4 y 4.5).**
  - Rutas del solicitante: `GET /habilitacion/me`, `POST /habilitacion/verificaciones-documentales|credenciales-academicas|solicitudes-tutoria` y `GET|PUT /docentes/me/perfil`.
  - Rutas de administración: `GET /admin/habilitacion/:cola`, `POST …/:id/decision`, `POST …/:id/revocacion` y `GET /admin/habilitacion/documentos/:id`.
  - Comprobaciones deterministas: firma del archivo, formato del número, coincidencia del nombre, HMAC del documento en otra cuenta, SHA-256 del archivo, rechazos previos y correo.
  - La autenticidad queda `NO_VERIFICABLE`, así que la identidad y las credenciales siempre pasan por una persona.
  - La autorización para enseñar se aprueba sola con identidad aprobada, correo verificado, mayoría de edad y sin menores. Si atenderá a menores, va a revisión humana. Revocar la identidad revoca la autorización.
  - El cron elimina los documentos 90 días después de la decisión final.
- **Frontend.**
  - Registro «Para estudiar / Para enseñar».
  - Ingreso con código.
  - Configuración: verificación del correo y verificación en dos pasos.
  - `/habilitacion` (Docencia) y `/administracion` (colas, documentos, decisiones y revocación).

**Desviaciones documentadas.**

1. Los documentos se suben en `multipart/form-data` directamente al Worker, en lugar de URL prefirmadas (`/habilitacion/documentos/url-subida`): el bucket no expone credenciales S3.
2. Se guardan en el bucket privado existente, bajo `privado/habilitacion/`, y no en un bucket aparte.
3. La bitácora de decisiones de M4 (`accreditation_decisions`) reemplaza por ahora a `audit_logs` (no existe en M1) y a `registrarHabilitacionAprobada`: M4 es la autoridad de su estado.
4. No se implementó `GET /docentes/:id` (perfil público), porque aún no lo consume ninguna pantalla.

**Pendiente antes de publicar.** Aplicar 0011 en Neon (desarrollo/demostración) requiere autorización: el código desplegado lee `users.account_type`, y sin la migración fallarían el registro y la sesión.

## 43. Suscripción docente: Docente Inicial con Culqi (04/12/2026, Claude Code; sin desplegar)

**Implementado (bloque 5).** Reutiliza la compra con Culqi de M5 (§40), los precios y los límites de la migración 0001 (IM, sección 15.1). No se añadió ningún requisito comercial.

- **Migración 0012** (`0012_compras_plan_docente`): `pp_producto_ck` admite `DOC_INICIAL`. Aplicada en el Docker local; **no está aplicada en Neon.**
- **Planes por tipo de cuenta** (`PRODUCTOS_POR_TIPO_CUENTA` en contratos): la cuenta Estudiante compra EST_ESTANDAR/PLUS/PREMIUM y la cuenta Docente, DOC_INICIAL (S/55). Otro plan responde 400 `TIPO_CUENTA_NO_PERMITIDO` antes de crear el cargo. M5 lee el correo y el tipo de cuenta de la sesión mediante `compradorDeSesion` de M1. La suscripción no habilita para enseñar (IM, sección 15).
- **Docente Live** no se vende: depende de las clases en vivo y de la medición audiovisual (IM, sección 15.2), que no existen. `/planes` lo muestra con su precio aprobado y «Aún no disponible».
- **Almacenamiento.** Docente Inicial trae `ALMACENAMIENTO_DOCUMENTAL_BYTES` (10 GB) y no `ALMACENAMIENTO_BYTES`. Cuando la cuenta tiene almacenamiento documental vigente, M5 descuenta de él lo que M2 reserva como almacenamiento; un reintento con la misma clave se reconoce. Sin esto, la cuenta docente no podría subir archivos al terminar el mes del Gratuito.
- **Derechos.** Al comprar a mitad de mes, las filas del Gratuito que el plan docente no incluye siguen hasta el fin de su mes. `GET /suscripciones/me/derechos` informa el producto y el periodo del plan pagado.
- **Frontend.** `/planes` muestra la tabla docente y un enlace a `/auth/registro?tipo=docente`. `/configuracion/plan` ofrece solo los planes del tipo de cuenta y explica cuando el plan elegido es de otro tipo. Configuración muestra los recursos docentes y oculta el almacenamiento del Gratuito con un plan docente.
- **Recursos marcados «Aún no disponible»:** documentos educativos, almacenamiento de video y transferencia audiovisual, porque ningún módulo los consume todavía.
- **Pruebas.** Compra docente activada con S/55, límites de la versión, descuento del almacenamiento documental y rechazo cruzado de planes: 12/12 de integración de compras y unitarias de las reglas.

**Pendientes.**
- La cuenta docente sin plan recibe la base Gratuito de Estudiante: la documentación no define un plan docente gratuito.
- Validar en el navegador las páginas autenticadas: la API local en marcha corría código anterior a 0011.
- Aplicar 0011 y 0012 en Neon antes de publicar (requiere autorización).

## 44. Publicación de los bloques 1–5 y verificación del correo con Resend (04/12/2026, Claude Code)

**Publicación de §42 y §43 (autorizada).**
- **Neon development** (demostración; no producción):
  - Punto de recuperación previo: `2026-12-04T12:28:10.078Z` (LSN `0/23123E8`), con un respaldo `pg_dump` fuera del repositorio.
  - Estado previo: 11 migraciones. Se aplicaron 0011 y 0012 sin repetir las anteriores; quedan 13.
  - Datos existentes: los 55 usuarios quedan como `ESTUDIANTE` y las 2 compras `PAGADA` se conservan.
- **Push `a6517e3..b112ff6`** (Gitleaks sin hallazgos). Workers Builds desplegó al 100 %:
  - API `c6750074-3511-4fd9-8683-9580c87725ff`;
  - web `a878a52d-bdef-4b9b-a442-f0d9715b9c9f`.
  - Versiones de rollback: API `eea4ae31-…`, web `1c252aa8-…`.
- **Validación en `mentelyx.org.pe`** con cuentas sintéticas `@ejemplo.test`:
  - `scripts/flujos-despliegue-e2e.mjs`: 21/21. Evidencia: `evidencias/despliegue/flujos-despliegue-2026-12-04-docentes.json`.
  - `scripts/flujos-docentes-e2e.mjs`: 17/17. Evidencia: `evidencias/despliegue/flujos-docentes-2026-12-04.json`. Cubre:
    - registro de estudiante y de docente;
    - rechazo de un docente menor de edad y de `SUPERADMIN`;
    - inicio de sesión de ambos;
    - PDF de identidad sintético y solicitud de tutorías, que quedan en espera del correo;
    - 401/404 en la administración para quien no es administrador;
    - compra de Docente Inicial con Culqi TEST (S/55, `PAGADA`), persistencia del plan y rechazo cruzado `TIPO_CUENTA_NO_PERMITIDO`;
    - almacenamiento documental;
    - que pagar no habilita para enseñar.
  - Humo `scripts/humo-e2e.mjs`: 16/16. Incluye RAG por Queues y el Tutor con cita. La aserción de `/planes` se actualizó a ADR-099.

**Verificación del correo con Resend (ADR-096; seguridad, sección 3.3).**
- **Token propio de M1.** El JWT de verificación de Better Auth era reutilizable hasta vencer y no se podía invalidar. Lo reemplaza un token de M1 en `m1_users.email_verification_requests` (migración **0013**, aditiva):
  - token aleatorio de 256 bits; solo se guarda su SHA-256;
  - de un solo uso: queda `USADO` en la misma transacción que verifica la cuenta;
  - vence a las 24 h;
  - ligado al correo vigente de la cuenta;
  - pedir otro invalida los anteriores.
- **Reenvíos.** Uno por minuto y cinco cada 24 h por cuenta, además del límite por IP de M1. Si se excede, `429 LIMITE_TASA` con `Retry-After`.
- **Asíncrono.** La solicitud registra el aviso y `CorreoVerificacionSolicitado {avisoId}` en el outbox de M1, en la misma transacción. El relay (al pedir el enlace y en el cron) lo publica en `mentelyx-transversal` y `queue()` lo enruta por tipo al consumidor de M1. El consumidor es idempotente (inbox de M1) y Resend recibe `Idempotency-Key` por aviso y token.
- **Errores.**
  - Error transitorio (red, 408/409/429, 5xx): no se confirma nada y la cola o el relay reintentan; luego DLQ o DEAD.
  - Rechazo definitivo de Resend (otros 4xx) o falta de proveedor: el aviso queda `FALLIDO` y la persona lo ve en Configuración.
  - El correo y el token no viajan en la cola ni en los registros.
- **Orden de bloqueo.** Solicitar, entregar y confirmar bloquean primero la cuenta y luego el aviso. La prueba de integración reveló un interbloqueo con el orden inverso.
- **Remitente.** `Mentelyx <notificaciones@correo.mentelyx.org.pe>` en las vars de `demostracion`. `RESEND_API_KEY` es un secreto de Workers.
- **Frontend.** La pantalla de verificación muestra:
  - la confirmación de envío y el caso de correo ya verificado;
  - el tiempo de espera ante un 429;
  - `enlace-vencido` y el aviso `FALLIDO`;
  - la vigencia de 24 horas.
- **Pruebas.**
  - Integración de la verificación: 4/4, estable en tres corridas seguidas.
  - Unitarias de reglas y adaptador.
  - Regresión: unitarias 292/292, arquitectura 6/6, integración 110 (5 omitidas) y Workers 8/8.
  - El cron corre cada tarea por separado: si una falla al arrancar, las otras siguen.

**Publicación de la verificación del correo (autorizada).**
- **Neon development:**
  - Punto de recuperación `2026-12-04T13:13:34.905Z` (LSN `0/23B6DC8`) y respaldo `pg_dump` previo, fuera del repositorio.
  - Se aplicó solo la migración 0013; quedan 14 migraciones.
- **Secreto.** `RESEND_API_KEY` es un secreto de `mentelyx-api` en `demostracion`; su valor no se imprimió.
- **Pushes.** `b112ff6..627e712` y `627e712..d0bd89d`; Gitleaks sin hallazgos.
- **Versiones desplegadas:**
  - API `5c41ace8-1bc7-4440-bee4-ef7af38d4228`;
  - web `4d3ea37a-d9a0-403a-942a-eacaee40d7c9`.
- **Rollback:**
  - API `edec6d5e-1c71-491b-b887-20f490acdc8a` (código anterior con el secreto) o `c6750074-…`;
  - web `edee55cd-…` o `a878a52d-…`.
- **Cabecera corregida.** La regla general de Next.js reemplazaba el `no-referrer` del enlace; ahora tiene su propia regla, más estricta (`d0bd89d`).
- **Validación en `mentelyx.org.pe`.** `scripts/correo-verificacion-e2e.mjs`: 7/7. Evidencia: `evidencias/despliegue/correo-verificacion-2026-12-04.json`.
  - Envío real a la dirección de prueba de Resend (`delivered+…@resend.dev`): 202 inmediato y `ENVIADO` unos 10 s después por la cola, con vigencia de 24 h.
  - Reenvío inmediato: 429 con `Retry-After`.
  - Enlace inventado: `302 enlace-invalido` sin Referer, y la cuenta sigue sin verificar.
  - En Neon, los eventos se publicaron al primer intento y el inbox de M1 los procesó.
  - **Regresión en el dominio:** docentes 17/17, despliegue 21/21 (1 prueba opcional omitida), humo 16/16 (RAG por Queues y Tutor con cita).
- **Sin validar en el dominio:**
  - **Apertura del enlace real.** El token solo está en el correo; las pruebas de integración la cubren. Para cerrarla en el dominio hace falta un buzón autorizado.
  - **Continuación de la habilitación tras verificar el correo.** Depende del paso anterior.
  - **Panel de administración con MFA.** No existe un superadministrador en la demostración; crearlo es una decisión del propietario.

**Pendientes registrados (sin cambios).**
- **Redis/SQL.** Sigue registrado el problema de consistencia entre Redis y SQL. No hay Circuit Breaker distribuido ni caché Cache Aside.
- **Plan docente gratuito.** No se define sin contrastarlo con los requisitos comerciales.
- **Docente Live** sigue deshabilitado hasta M4 en vivo y la medición audiovisual.
- **CSP.** No se debilita por los reportes beacon.

## 47. Editor científico en el asistente: entrega 1 del refinamiento científico (05/12/2026, Claude Code; sin commit ni despliegue)

Primera entrega de la especificación «Refinamiento del editor científico, experiencia pedagógica y personalización» (secciones 22–45). Detalle de diseño en el diseño de interfaces, sección 16; contratos pendientes en la API, 12.15.

**Alcance (sección 22).**
- Se comprobó ADR-093 con ADR-099.
- El editor amplía el asistente existente: no crea otro chat ni otra pizarra.
- No habilita Comunidad, Studio ni Aulas Live.
- Las entregas 2–6 siguen pendientes.

**Cambios:**
- **Nueva funcionalidad `frontend/src/features/editor-cientifico/`:**
  - `modelo.ts`: árbol de casillas y plantillas, edición, navegación, validación y límites;
  - `latex.ts`: ida y vuelta con LaTeX, saneado, forma lineal y texto plano;
  - `lectura.ts`: lectura en español;
  - `teclado.ts`: catálogo, búsqueda, categoría por contexto, recientes y favoritos;
  - `disciplina.ts`: categorías y disciplina sugerida (módulo pequeño que la pantalla carga sin el catálogo);
  - `mensaje.ts`: marcas ①–⑩ y envío como `\(…\)`;
  - los componentes `EditorCientifico`, `TecladoCientifico` y `VistaEditable`, la hoja `editor-cientifico.css` y la API pública `index.ts`;
  - las pruebas `tests/editor.unit.test.ts` (67).
- **`pizarra/components/entrada-tutor.tsx`:**
  - botón Σ junto al «+»;
  - fichas de expresiones (editar o quitar);
  - panel sobre el campo, con el alto limitado al espacio libre, o panel inferior en el móvil;
  - envío y reintento con el texto compuesto;
  - aviso si con las fórmulas el mensaje pasa de 4 000 caracteres.
- **`estudio/components/espacio-estudio.tsx`:**
  - `enviar(accion, compuesto)`;
  - el contexto del teclado: la disciplina sale del título del tema, del bloque en foco y de las migas; el nivel, del perfil académico (`GET /usuarios/me/perfil-academico`), que una cuenta sin perfil (docente o administración) no tiene.
- **`bloques/components/formula-segura.tsx`:** carga mhchem sola si la fórmula contiene `\ce` (también en la conversación).
- **`components/ui/iconos.tsx`:** ícono `sigma`.
- **Verificación reproducible:**
  - `scripts/editor-cientifico-e2e.mjs` (pide `DEMO_CONTRASENA`);
  - `scripts/editor-cientifico-cuentas-e2e.mjs` (por tipo de cuenta; solo contra la demostración local).
- **Documentación:** diseño de interfaces, 16; API, 12.15; evidencia `evidencias/integraciones/editor-cientifico-2026-12-05.json`.

**Decisión de arquitectura:**
- KaTeX ya presente (0.19.1, MIT) y un modelo propio de casillas con campos nativos.
- Sin `contenteditable` y sin dependencias nuevas.
- Sin servicio Python o SymPy.
- **MathLive sigue abierto.** El propietario aceptó la entrega 1 provisionalmente (la interfaz la revisará en persona) y no da por cerrado su descarte. La comparación está en el diseño de interfaces, 16.6. Se propone una prueba acotada con carga diferida después de la entrega 2; no se instala nada antes.
- **Sin dependencias sin publicar.** `deLatex` quita los delimitadores externos con una función local. Antes usaba `limpiarLatex` de `packages/contratos/src/educacion/latex.ts`, un archivo de otra sesión que todavía no tiene commit.

**Verificaciones:**
- `tsc` del frontend correcto y ESLint con 0 problemas en lo cambiado.
- Unitarias y de arquitectura: 34 archivos, 384/384.
- La compilación OpenNext de la demostración local termina sin errores. Se hizo con `scripts/actualizar-local.sh`, un script local de otra sesión que todavía no tiene commit.
- **En el navegador:** `scripts/editor-cientifico-e2e.mjs` recorre la demostración local en Chrome sin interfaz con la cuenta ficticia demo.ana. El envío al Tutor se intercepta en la página, sin llamar al modelo.
  - Resultado: 18/18 comprobaciones y 0 errores de consola. Evidencia: `docs/05-evaluacion-arquitectonica/evidencias/integraciones/editor-cientifico-2026-12-05.json`.
  - Cubre los casos 1–4, 12 y 19 de la sección 44, el reintento, el modo oscuro, la cabecera visible con la entrada alta y Esc.
- **Por tipo de cuenta:** `scripts/editor-cientifico-cuentas-e2e.mjs` crea en la demostración local tres cuentas sintéticas nuevas, cada una en un contexto de navegador aislado. El envío también se intercepta. Resultado: 3/3 y 0 errores de consola. Evidencia: `evidencias/integraciones/editor-cientifico-cuentas-2026-12-05.json`.

  | Cuenta | Llega al Tutor desde su menú | Derechos del Tutor (base local) | Categoría inicial en «Repaso general» | Examen y experiencia |
  |---|---|---|---|---|
  | Estudiante preuniversitario | Nuevo estudio, Mis cursos, Exámenes | General 60/60, técnica 15/15 | Álgebra (nivel) | Cálculo (disciplina) |
  | Docente libre | Nuevo estudio (en Herramientas) | General 60/60, técnica 15/15 | Básico (sin perfil académico) | Cálculo |
  | Superadministración | Sin entrada: su menú es Verificaciones y Configuración; abre la pantalla por su URL | General 60/60, técnica 15/15 | Cálculo (nivel universitario) | Cálculo |

  En las tres, Σ inserta la fracción y el mensaje sale como `Simplifica \(\frac{1}{x+1}\)`.
- **Corregido en esta verificación:** una cuenta sin perfil académico (el docente) recibía datos nulos de `/usuarios/me/perfil-academico` y la pantalla registraba un `TypeError` en la consola. Ahora queda sin nivel.
- **Repetida la verificación principal** sobre esa compilación: 18/18 y 0 errores de consola.
  - La espera del reintento pasó de 600 ms fijos a un sondeo de hasta 5 s: en la primera corrida tras compilar el reenvío tardó más.
  - El tiempo de apertura depende de la carga del equipo: 1 086–1 190 ms en local con carga normal y 5 792 ms con la CPU al 94 %.
- **Regresión tras los cambios:** `tsc` y ESLint correctos; unitarias y de arquitectura 384/384.
- **Gitleaks** sobre los archivos de la entrega: sin hallazgos.
- **Carga diferida.** El panel y el catálogo forman un fragmento aparte (27 836 B; 9 709 B con gzip) que se descarga al abrir Σ.

  | Fragmento de la pantalla de estudio | Bytes | Con gzip |
  |---|---|---|
  | Antes de la carga diferida | 185 175 | 58 271 |
  | Después | 122 389 | 38 270 |

  Entre compilaciones los límites de los fragmentos pueden moverse, así que la diferencia no es solo del editor.

**Corregido tras las capturas:**
- la cabecera del panel quedaba bajo la barra superior cuando la entrada tenía aviso y fichas;
- Esc solo cerraba desde un campo;
- faltaba un espacio tras una expresión al final del texto;
- la casilla exterior se resaltaba como una fila de la matriz;
- «Insertar» pasaba a otra línea en pantallas táctiles.

**Hallazgo ajeno a esta entrega.** El README indica una contraseña de demostración que no coincide con la que siembran `scripts/sembrar-demo.mjs` y los demás scripts (`DEMO_CONTRASENA`). Hay cambios de otra sesión pendientes en el README, así que no se editó.

**Límites y pendientes:**
- La vista no es WYSIWYG: se escribe en la casilla activa y la expresión se dibuja arriba.
- El Tutor y el historial reciben LaTeX dentro de `pregunta`, no el árbol (API 12.15).
- El campo de «Nuevo estudio» (`EmpezarTema`) no tiene Σ: la primera pregunta es texto.
- El editor aún no está en «Insertar ecuación» de la pizarra (entrega 2). Está en el estudio de los temas de un examen; las restricciones de un examen sin asistencia, aplicadas por el backend, son de la entrega 6.
- Las preferencias del teclado viven en `localStorage` (no son trabajo académico).
- Entregas 2–6 pendientes.
- Sin commit, push ni despliegue.
