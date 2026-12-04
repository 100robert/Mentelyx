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
  const { app, m1, m2, m4, m6 } = crearApp(entorno, conexion, {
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
  return { app, m1, m2, m4, m6, cerrar };
}

const resumen = (r: { publicados: number; fallidos: number }) => `${r.publicados}/${r.fallidos}`;

/**
 * Entrada de Cloudflare Workers. Conexión por petición (infraestructura, sección 1). El cron reintenta los eventos
 * pendientes de los outbox de M1 y M2 (entrega al menos una vez); los consumidores de M1 y M6 son idempotentes.
 */
export default {
  async queue(batch, env): Promise<void> {
    const { m1, m6, cerrar } = crearInfra(env);
    try {
      // Una sola cola transversal: cada tipo de evento va al consumidor de su módulo.
      await consumirLote(batch.messages, (e) => (e.tipo === 'CorreoVerificacionSolicitado' ? m1.consumirEvento(e) : m6.consumirEvento(e)), env.COLA_TRANSVERSAL_DLQ);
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
    const { m1, m2, m4, cerrar } = crearInfra(env);
    // Cada tarea corre aparte: si una falla (aunque sea al arrancar), las demás siguen.
    const tareas: Array<() => Promise<void>> = [
      async () => registrar('info', 'outbox.relay', { modulo: 'M1', resultado: resumen(await m1.publicarEventos()) }),
      async () => registrar('info', 'outbox.relay', { modulo: 'M2', resultado: resumen(await m2.publicarEventos()) }),
      // Documentos de habilitación con el plazo de conservación vencido (API 4.5: 90 días tras la decisión final).
      async () => registrar('info', 'habilitacion.purga', { modulo: 'M4', resultado: String(await m4.purgarDocumentos()) }),
    ];
    ctx.waitUntil(Promise.allSettled(tareas.map((t) => t())).finally(cerrar));
  },
} satisfies ExportedHandler<Env>;
