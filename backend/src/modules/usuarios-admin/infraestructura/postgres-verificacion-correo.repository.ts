import { and, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import type { BdDrizzle } from '../../../shared/bd/conexion';
import { procesarUnaVez, registrarEnOutbox } from '../../../shared/bd/mensajeria';
import { registrar } from '../../../shared/registro';
import { EnvioRechazado } from '../dominio/correo.port';
import {
  evaluarEnlace,
  generarToken,
  hashToken,
  reenvioPermitido,
  VIGENCIA_ENLACE_MS,
  type AvisoPorEntregar,
  type EstadoAviso,
  type EstadoVerificacion,
  type ResultadoEnlace,
  type ResultadoSolicitud,
  type VerificacionCorreoRepositorio,
} from '../dominio/verificacion-correo';
import { emailVerificationRequests as evr, inboxEvents, outboxEvents, users } from './schema';

const TABLAS = { outboxEvents, inboxEvents };
const DIA_MS = 24 * 60 * 60 * 1000;
export const EVENTO_VERIFICACION = 'CorreoVerificacionSolicitado';

/**
 * Avisos de verificación del correo en PostgreSQL (persistencia de M1; ADR-096). La fila de la cuenta se bloquea en cada
 * operación, siempre antes que la del aviso: solicitudes, entregas y confirmaciones de una misma persona se serializan sin
 * interbloqueos.
 */
export class PostgresVerificacionCorreo implements VerificacionCorreoRepositorio {
  constructor(private readonly db: BdDrizzle) {}

  solicitar(usuarioId: string, ahora: Date): Promise<ResultadoSolicitud> {
    return this.db.transaction(async (tx) => {
      const [cuenta] = await tx.select({ correo: users.email, verificado: users.emailVerified }).from(users).where(eq(users.id, usuarioId)).for('update');
      if (!cuenta || cuenta.verificado) return { estado: 'YA_VERIFICADO' };
      const previas = await tx
        .select({ creadoEn: evr.createdAt })
        .from(evr)
        .where(and(eq(evr.userId, usuarioId), gt(evr.createdAt, new Date(ahora.getTime() - DIA_MS))));
      const reenvio = reenvioPermitido(previas.map((p) => p.creadoEn), ahora);
      if (!reenvio.permitido) return { estado: 'ESPERAR', reintentarEnSegundos: reenvio.reintentarEnSegundos };
      // Un enlace nuevo deja sin efecto los anteriores (seguridad, sección 3.3).
      await tx
        .update(evr)
        .set({ status: 'INVALIDADO' })
        .where(and(eq(evr.userId, usuarioId), inArray(evr.status, ['PENDIENTE', 'ENVIADO'])));
      const [aviso] = await tx.insert(evr).values({ userId: usuarioId, email: cuenta.correo, createdAt: ahora }).returning({ id: evr.id });
      await registrarEnOutbox(tx, TABLAS, { tipo: EVENTO_VERIFICACION, agregadoId: aviso!.id, versionAgregado: 1, payload: { avisoId: aviso!.id } });
      return { estado: 'SOLICITADO', avisoId: aviso!.id };
    });
  }

  entregar(evento: { id: string; avisoId: string }, ahora: Date, enviar: (a: AvisoPorEntregar) => Promise<void>): Promise<'PROCESADO' | 'DUPLICADO'> {
    return this.db.transaction((tx) =>
      procesarUnaVez(tx, TABLAS, { source: 'M1', eventId: evento.id, payload: { avisoId: evento.avisoId } }, async () => {
        const [ref] = await tx.select({ userId: evr.userId }).from(evr).where(eq(evr.id, evento.avisoId));
        if (!ref) return;
        // Orden de bloqueo fijo (cuenta → aviso), el mismo de `solicitar` y `confirmar`: sin interbloqueos.
        const [cuenta] = await tx
          .select({ nombre: users.name, correo: users.email, verificado: users.emailVerified })
          .from(users)
          .where(eq(users.id, ref.userId))
          .for('update');
        const [aviso] = await tx.select().from(evr).where(eq(evr.id, evento.avisoId)).for('update');
        if (!aviso || aviso.status !== 'PENDIENTE') return;
        if (!cuenta || cuenta.verificado || cuenta.correo.toLowerCase() !== aviso.email.toLowerCase()) {
          await tx.update(evr).set({ status: 'INVALIDADO' }).where(eq(evr.id, aviso.id));
          return;
        }
        const token = generarToken();
        const tokenHash = await hashToken(token);
        await tx
          .update(evr)
          .set({ status: 'ENVIADO', tokenHash, expiresAt: new Date(ahora.getTime() + VIGENCIA_ENLACE_MS), sentAt: ahora })
          .where(eq(evr.id, aviso.id));
        try {
          // Dentro de la transacción: si el envío falla de forma transitoria, el hash y el inbox se deshacen y la cola reintenta.
          await enviar({ avisoId: aviso.id, para: aviso.email, nombre: cuenta.nombre, token, tokenHash });
        } catch (e) {
          if (!(e instanceof EnvioRechazado)) throw e;
          await tx.update(evr).set({ status: 'FALLIDO', tokenHash: null, expiresAt: null, sentAt: null, failureCode: e.codigo }).where(eq(evr.id, aviso.id));
          registrar('warn', 'correo.verificacion.rechazado', { modulo: 'M1', codigo: e.codigo });
        }
      }),
    );
  }

  confirmar(tokenHash: string, ahora: Date): Promise<ResultadoEnlace> {
    return this.db.transaction(async (tx) => {
      const [ref] = await tx.select({ userId: evr.userId }).from(evr).where(eq(evr.tokenHash, tokenHash));
      if (!ref) return 'enlace-invalido';
      // Cuenta → aviso, como en `solicitar` y `entregar`; el aviso se relee ya bloqueado.
      const [cuenta] = await tx.select({ correo: users.email, verificado: users.emailVerified }).from(users).where(eq(users.id, ref.userId)).for('update');
      const [aviso] = await tx.select().from(evr).where(eq(evr.tokenHash, tokenHash)).for('update');
      if (!aviso) return 'enlace-invalido';
      const resultado = evaluarEnlace({ estado: aviso.status as EstadoAviso, venceEn: aviso.expiresAt, correo: aviso.email }, cuenta ?? null, ahora);
      if (resultado !== 'verificado') return resultado;
      // Un solo uso: el aviso pasa a USADO en la misma transacción que marca la cuenta (la fila está bloqueada).
      await tx.update(evr).set({ status: 'USADO', usedAt: ahora }).where(and(eq(evr.id, aviso.id), eq(evr.status, 'ENVIADO')));
      await tx.update(users).set({ emailVerified: true, updatedAt: sql`now()` }).where(eq(users.id, aviso.userId));
      return 'verificado';
    });
  }

  async estado(usuarioId: string, ahora: Date): Promise<EstadoVerificacion> {
    const [cuenta] = await this.db.select({ verificado: users.emailVerified }).from(users).where(eq(users.id, usuarioId));
    const avisos = await this.db
      .select({ estado: evr.status, creadoEn: evr.createdAt, enviadoEn: evr.sentAt, venceEn: evr.expiresAt })
      .from(evr)
      .where(and(eq(evr.userId, usuarioId), gt(evr.createdAt, new Date(ahora.getTime() - DIA_MS))))
      .orderBy(desc(evr.createdAt));
    const [ultimo] = avisos.length ? avisos : await this.db.select({ estado: evr.status, creadoEn: evr.createdAt, enviadoEn: evr.sentAt, venceEn: evr.expiresAt }).from(evr).where(eq(evr.userId, usuarioId)).orderBy(desc(evr.createdAt)).limit(1);
    const verificado = cuenta?.verificado ?? false;
    return {
      verificado,
      ultimoAviso: ultimo
        ? { estado: ultimo.estado as EstadoAviso, creadoEn: ultimo.creadoEn.toISOString(), enviadoEn: ultimo.enviadoEn?.toISOString() ?? null, venceEn: ultimo.venceEn?.toISOString() ?? null }
        : null,
      reenvio: verificado ? { permitido: false, reintentarEnSegundos: 0 } : reenvioPermitido(avisos.map((a) => a.creadoEn), ahora),
    };
  }
}
