import { migrate } from 'drizzle-orm/neon-serverless/migrator';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearConexionBd, type ConexionBd } from '../shared/bd/conexion';
import { publicarPendientes } from '../shared/bd/relay';
import { registrarEnOutbox } from '../shared/bd/mensajeria';
import { outboxEvents, inboxEvents } from '../modules/cursos-contenidos/infraestructura/schema';
import { PostgresIndiceRag } from '../modules/tutor-ia-rag/infraestructura/postgres-indice-rag.repository';
import { crearIndexarFuente } from '../modules/tutor-ia-rag/aplicacion/indexar-fuente.use-case';
import { consumirLote, crearPublicadorCola, type EventoFuenteRegistrada } from '../shared/colas/transversal';

// Base TEMPORAL local, migraciones existentes y pgvector real; nunca se consulta Neon ni se limpia una base ajena.
const url = new URL('postgres://mentelyx:mentelyx_local@127.0.0.1:55432/mentelyx');
const nombre = `mentelyx_queues_${crypto.randomUUID().replaceAll('-', '')}`;
let admin: ConexionBd; let conexion: ConexionBd; let creada = false;
const tablas = { outboxEvents, inboxEvents };
const texto = 'La fotosíntesis transforma la luz solar en energía química mediante la clorofila.';
const evento = (): EventoFuenteRegistrada => ({ id: crypto.randomUUID(), tipo: 'FuenteRegistrada', payload: {
  contentId: crypto.randomUUID(), version: 1, propietarioId: crypto.randomUUID(), espacioId: crypto.randomUUID(), titulo: 'Fotosíntesis', formato: 'TXT',
} });
const mensaje = (body: unknown, attempts = 1) => ({ body, attempts, ack: vi.fn(), retry: vi.fn() });
const dlq = { send: vi.fn(async (_body: unknown) => undefined) };
const fila = async (id: string) => (await conexion.db.execute<{ status: string; attempts: number }>(sql`select status, attempts from m2_contents.outbox_events where id = ${id}`)).rows[0]!;
const contar = async (tabla: string) => Number((await conexion.db.execute<{ n: string }>(sql`select count(*) as n from ${sql.raw(tabla)}`)).rows[0]!.n);
async function registrar(e: EventoFuenteRegistrada) {
  // La API original genera el id en SQL; para probar redelivery usamos el id que retornó esa misma fila.
  await conexion.db.transaction((tx) => registrarEnOutbox(tx, tablas, { tipo: e.tipo, agregadoId: e.payload.contentId, versionAgregado: 1, payload: e.payload }));
  const r = await conexion.db.execute<{ id: string }>(sql`select id from m2_contents.outbox_events where aggregate_id = ${e.payload.contentId}`);
  e.id = r.rows[0]!.id;
}
function consumidor() {
  const leer = vi.fn(async (): Promise<{ texto: string } | undefined> => ({ texto }));
  const embeber = vi.fn(async (textos: string[]) => ({ vectores: textos.map(() => Array.from({ length: 1024 }, (_, i) => i === 0 ? 1 : 0)), tokens: 20 }));
  const indice = new PostgresIndiceRag(conexion.db);
  return { leer, embeber, indice, consumir: crearIndexarFuente({ leerContenido: leer, indexador: indice, embeddings: { modelo: 'bge-m3', precioUsdPorM: 0.012, embeber } }) };
}

beforeAll(async () => {
  admin = crearConexionBd({ DATABASE_URL: url.toString(), NEON_WS_PROXY: '127.0.0.1:5488' });
  await admin.pool.query(`CREATE DATABASE "${nombre}"`); creada = true;
  url.pathname = `/${nombre}`;
  conexion = crearConexionBd({ DATABASE_URL: url.toString(), NEON_WS_PROXY: '127.0.0.1:5488' });
  await migrate(conexion.db, { migrationsFolder: 'backend/drizzle' });
}, 60000);
afterAll(async () => {
  await conexion?.cerrar();
  if (creada) await admin.pool.query(`DROP DATABASE "${nombre}"`);
  await admin?.cerrar();
});
beforeEach(async () => {
  // Solo estas tablas en la base temporal de ESTA suite; no hay datos de otras sesiones.
  await conexion.db.execute(sql`truncate m2_contents.outbox_events, m6_ai_tutor.inbox_events, m6_ai_tutor.rag_document_chunks, m6_ai_tutor.rag_index_documents cascade`);
  dlq.send.mockClear();
});

describe('Queues · Outbox/Inbox y RAG con PostgreSQL local aislado', () => {
  it('Outbox → productor → consumidor → índice consultable con aislamiento de propietario', async () => {
    const e = evento(); await registrar(e);
    const enviados: unknown[] = [];
    const publicar = crearPublicadorCola({ send: async (body) => { enviados.push(body); } });
    expect(await publicarPendientes(conexion.db, tablas, publicar)).toEqual({ publicados: 1, fallidos: 0 });
    expect((await fila(e.id)).status).toBe('PUBLISHED');
    expect(await contar('m6_ai_tutor.inbox_events')).toBe(0);
    const c = consumidor(); const m = mensaje(enviados[0]);
    await consumirLote([m], c.consumir, dlq);
    expect(m.ack).toHaveBeenCalledOnce();
    expect(await contar('m6_ai_tutor.inbox_events')).toBe(1);
    expect((await c.indice.buscar(e.payload.propietarioId, [e.payload.contentId], { texto: 'fotosíntesis', vector: null }, 5))).toHaveLength(1);
    expect((await c.indice.buscar(crypto.randomUUID(), [e.payload.contentId], { texto: 'fotosíntesis', vector: null }, 5))).toHaveLength(0);
    expect((await conexion.db.execute(sql`select vector_dims(embedding) as dims from m6_ai_tutor.rag_document_chunks`)).rows[0]!.dims).toBe(1024);
  });

  it('dos entregas concurrentes y otra posterior ejecutan lectura/embeddings una sola vez', async () => {
    const e = evento(); const c = consumidor(); const a = mensaje(e); const b = mensaje(e);
    await Promise.all([consumirLote([a], c.consumir, dlq), consumirLote([b], c.consumir, dlq)]);
    await consumirLote([mensaje(e)], c.consumir, dlq);
    expect(a.ack).toHaveBeenCalledOnce(); expect(b.ack).toHaveBeenCalledOnce();
    expect(c.leer).toHaveBeenCalledOnce(); expect(c.embeber).toHaveBeenCalledOnce();
    expect(await contar('m6_ai_tutor.rag_index_documents')).toBe(1);
    expect(await contar('m6_ai_tutor.inbox_events')).toBe(1);
  });

  it('detecta colisión de payload sin repetir lectura y la envía a DLQ', async () => {
    const e = evento(); const c = consumidor(); await c.consumir(e);
    const m = mensaje({ ...e, payload: { ...e.payload, titulo: 'Contenido distinto' } });
    await consumirLote([m], c.consumir, dlq);
    expect(dlq.send).toHaveBeenCalledOnce(); expect(m.ack).toHaveBeenCalledOnce();
    expect(c.leer).toHaveBeenCalledOnce(); expect(await contar('m6_ai_tutor.rag_index_documents')).toBe(1);
  });

  it('un fallo revierte el Inbox; la siguiente entrega puede completar RAG', async () => {
    const e = evento(); const c = consumidor(); c.leer.mockRejectedValueOnce(new Error('R2 temporal'));
    const primero = mensaje(e); await consumirLote([primero], c.consumir, dlq, () => 0);
    expect(primero.ack).not.toHaveBeenCalled(); expect(primero.retry).toHaveBeenCalledWith({ delaySeconds: 5 });
    expect(await contar('m6_ai_tutor.inbox_events')).toBe(0);
    const segundo = mensaje(e, 2); await consumirLote([segundo], c.consumir, dlq);
    expect(segundo.ack).toHaveBeenCalledOnce(); expect(await contar('m6_ai_tutor.rag_index_documents')).toBe(1);
  });

  it('un fallo al persistir revierte Inbox e índice; un reintento persiste juntos', async () => {
    const e = evento(); const c = consumidor(); c.embeber.mockResolvedValueOnce({ vectores: [[1, 0]], tokens: 2 });
    const m = mensaje(e); await consumirLote([m], c.consumir, dlq, () => 0);
    expect(m.ack).not.toHaveBeenCalled();
    expect(await contar('m6_ai_tutor.inbox_events')).toBe(0); expect(await contar('m6_ai_tutor.rag_index_documents')).toBe(0);
    await consumirLote([mensaje(e, 2)], c.consumir, dlq);
    expect(await contar('m6_ai_tutor.inbox_events')).toBe(1);
  });

  it('una fuente inexistente o sin acceso se aparca sin reintentar el caso de uso', async () => {
    const e = evento(); const c = consumidor(); c.leer.mockResolvedValueOnce(undefined);
    const m = mensaje(e); await consumirLote([m], c.consumir, dlq);
    expect(m.ack).toHaveBeenCalledOnce(); expect(m.retry).not.toHaveBeenCalled(); expect(dlq.send).toHaveBeenCalledOnce();
    expect(await contar('m6_ai_tutor.inbox_events')).toBe(0); expect(c.embeber).not.toHaveBeenCalled();
  });

  it('conserva la recuperación léxica si el proveedor de embeddings falla', async () => {
    const e = evento(); const c = consumidor(); c.embeber.mockRejectedValueOnce(new Error('embeddings no disponibles'));
    const m = mensaje(e); await consumirLote([m], c.consumir, dlq);
    expect(m.ack).toHaveBeenCalledOnce();
    expect((await conexion.db.execute(sql`select embedding_model, embedding from m6_ai_tutor.rag_document_chunks`)).rows[0]).toMatchObject({ embedding_model: 'lexico', embedding: null });
    expect(await c.indice.buscar(e.payload.propietarioId, [e.payload.contentId], { texto: 'fotosíntesis', vector: null }, 5)).toHaveLength(1);
  });

  it('publicación fallida queda recuperable por el relay del cron, sin cambiar de id', async () => {
    const e = evento(); await registrar(e); const enviados: unknown[] = [];
    const enviar = vi.fn(async (body: unknown) => { enviados.push(body); }).mockRejectedValueOnce(new Error('Queues caído'));
    const publicar = crearPublicadorCola({ send: enviar });
    expect(await publicarPendientes(conexion.db, tablas, publicar)).toEqual({ publicados: 0, fallidos: 1 });
    expect((await fila(e.id)).status).toBe('PENDING');
    expect(await publicarPendientes(conexion.db, tablas, publicar)).toEqual({ publicados: 0, fallidos: 0 });
    await conexion.db.execute(sql`update m2_contents.outbox_events set next_retry_at = now() where id = ${e.id}`);
    expect(await publicarPendientes(conexion.db, tablas, publicar)).toEqual({ publicados: 1, fallidos: 0 });
    expect(enviados).toEqual([e]);
  });

  it('dos relays concurrentes reclaman una sola publicación', async () => {
    const e = evento(); await registrar(e); const entregar = vi.fn(async () => undefined);
    await Promise.all([publicarPendientes(conexion.db, tablas, entregar), publicarPendientes(conexion.db, tablas, entregar)]);
    expect(entregar).toHaveBeenCalledOnce();
  });

  it('respuesta de send perdida: la republicación conserva el id y no duplica RAG', async () => {
    const e = evento(); await registrar(e); const enviados: unknown[] = [];
    const publicar = crearPublicadorCola({ send: async (body) => { enviados.push(body); if (enviados.length === 1) throw new Error('respuesta perdida'); } });
    await publicarPendientes(conexion.db, tablas, publicar);
    await conexion.db.execute(sql`update m2_contents.outbox_events set next_retry_at = now() where id = ${e.id}`);
    await publicarPendientes(conexion.db, tablas, publicar);
    expect(enviados).toEqual([e, e]); const c = consumidor();
    await consumirLote(enviados.map((body) => mensaje(body)), c.consumir, dlq);
    expect(c.embeber).toHaveBeenCalledOnce(); expect(await contar('m6_ai_tutor.rag_index_documents')).toBe(1);
  });

  it('un lease vencido no cambia a DEAD una publicación ya confirmada por otro relay', async () => {
    const e = evento(); await registrar(e);
    await publicarPendientes(conexion.db, tablas, async () => {
      await conexion.db.execute(sql`update m2_contents.outbox_events set status = 'PUBLISHED', attempts = attempts + 1 where id = ${e.id}`);
      throw new Error('publicador anterior');
    }, { maxIntentos: 1 });
    expect((await fila(e.id)).status).toBe('PUBLISHED');
  });
});
