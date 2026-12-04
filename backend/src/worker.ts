import { crearApp, EntornoApp } from './app';
import { R2AlmacenObjetos } from './modules/cursos-contenidos';
import { R2Documentos } from './modules/docentes-clases';
import { clienteMongoPerezoso, type BindingIa } from './modules/tutor-ia-rag';
import { crearConexionBd } from './shared/bd/conexion';
import { registrar } from './shared/registro';
import { consumirLote, crearPublicadorCola } from './shared/colas/transversal';

/**
 * Infraestructura por petición: PostgreSQL (Neon serverless), MongoDB perezoso, R2 y Workers AI. Nada se comparte
 * entre peticiones. El binding `AI` solo existe en el entorno de despliegue (wrangler.jsonc, env.demostracion).
 */
function crearInfra(env: Env) {
  const entorno = EntornoApp.parse(env);
  const ia = (env as { AI?: unknown }).AI as BindingIa | undefined;
  const conexion = crearConexionBd(entorno);
  // El driver se carga solo si la petición usa MongoDB (conversaciones del Tutor): menos trabajo en el arranque en frío.
  const mongo = clienteMongoPerezoso(async () => new (await import('mongodb')).MongoClient(entorno.MONGODB_URL, { maxPoolSize: 1, serverSelectionTimeoutMS: 5000 }), entorno.MONGODB_DB);
  const tareas: Promise<unknown>[] = [];
  const { app, m2, m4, m6 } = crearApp(entorno, conexion, {
    almacen: new R2AlmacenObjetos(env.ARCHIVOS),
    documentosHabilitacion: new R2Documentos(env.ARCHIVOS),
    mongo: mongo.db,
    ia,
    entregarEventos: crearPublicadorCola(env.COLA_TRANSVERSAL),
    segundoPlano: (t) => {
      tareas.push(t.catch((e: unknown) => registrar('warn', 'segundo_plano.fallo', { tipo: e instanceof Error ? e.name : typeof e })));
    },
  });
  /** Cierra conexiones DESPUÉS de las tareas en segundo plano (p. ej. el relay del outbox), no antes. */
  const cerrar = async () => {
    await Promise.allSettled(tareas);
    await Promise.allSettled([conexion.cerrar(), mongo.cerrar()]);
  };
  return { app, m2, m4, m6, cerrar };
}

/**
 * Entrada de Cloudflare Workers. Conexión por petición (infraestructura, sección 1). El cron reintenta los eventos
 * pendientes del outbox de M2 (entrega al menos una vez); el consumidor de M6 es idempotente.
 */
export default {
  async queue(batch, env): Promise<void> {
    const { m6, cerrar } = crearInfra(env);
    try {
      await consumirLote(batch.messages, m6.consumirEvento, env.COLA_TRANSVERSAL_DLQ);
    } finally {
      await cerrar();
    }
  },
  async fetch(request, env, ctx): Promise<Response> {
    const { app, cerrar } = crearInfra(env);
    try {
      return await app.fetch(request, env, ctx);
    } finally {
      ctx.waitUntil(cerrar());
    }
  },
  async scheduled(_evento, env, ctx): Promise<void> {
    const { m2, m4, cerrar } = crearInfra(env);
    ctx.waitUntil(
      Promise.allSettled([
        m2.publicarEventos().then((r) => registrar('info', 'outbox.relay', { modulo: 'M2', resultado: `${r.publicados}/${r.fallidos}` })),
        // Documentos de habilitación con el plazo de conservación vencido (API 4.5: 90 días tras la decisión final).
        m4.purgarDocumentos().then((n) => registrar('info', 'habilitacion.purga', { modulo: 'M4', resultado: String(n) })),
      ]).finally(cerrar),
    );
  },
} satisfies ExportedHandler<Env>;
