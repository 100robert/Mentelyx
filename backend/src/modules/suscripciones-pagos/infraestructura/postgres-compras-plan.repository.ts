import { and, eq, inArray, sql } from 'drizzle-orm';
import type { ProductoComprable } from '@mentelyx/contratos';
import type { BdDrizzle, TxDrizzle } from '../../../shared/bd/conexion';
import { ErrorAplicacion } from '../../../shared/errores';
import { ESTADOS_ACTIVABLES } from '../dominio/compra-plan';
import type { ComprasPlanPort, FilaCompra } from '../dominio/pasarela-pagos.port';
import { codigoPg } from './postgres-resource-ledger.adapter';
import { commercialPlanVersions as cpv, planPurchases as pp } from './schema';

type Fila = typeof pp.$inferSelect;

/** Una compra PENDIENTE sin respuesta del proveedor durante este tiempo deja de bloquear nuevas compras (queda en ERROR). */
const MINUTOS_PENDIENTE_VIGENTE = 15;
const MENSAJE_SIN_CONFIRMACION = 'No recibimos la confirmación del pago a tiempo. Si se realizó un cobro, se aplicará al confirmarse.';

const aFila = (f: Fila): FilaCompra => ({
  id: f.id,
  usuarioId: f.userId,
  producto: f.productCode as ProductoComprable,
  policyVersion: f.policyVersion,
  montoCentimos: f.amountCents,
  moneda: 'PEN',
  estado: f.state as FilaCompra['estado'],
  huella: f.requestHash,
  cargoId: f.providerChargeId,
  mensaje: f.message,
  periodo: f.periodStart && f.periodEnd ? { inicio: f.periodStart, fin: f.periodEnd } : null,
  creadaEn: new Date(f.createdAt).toISOString(),
});

/** Serializa compras y activaciones de una misma persona (bloqueo transaccional, se libera al COMMIT o ROLLBACK). */
const bloquearPersona = (tx: TxDrizzle, usuarioId: string) => tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${'m5:compra:' + usuarioId}, 0))`);

export class PostgresComprasPlan implements ComprasPlanPort {
  constructor(private readonly db: BdDrizzle) {}

  async precioVigente(producto: ProductoComprable, policyVersion: string): Promise<string | null> {
    const [f] = await this.db
      .select({ precio: cpv.pricePen })
      .from(cpv)
      .where(
        and(
          eq(cpv.productCode, producto),
          eq(cpv.policyVersion, policyVersion),
          sql`${cpv.validFrom} <= now()`,
          sql`(${cpv.validUntil} is null or ${cpv.validUntil} > now())`,
          sql`${cpv.pricePen} > 0`,
        ),
      );
    return f?.precio ?? null;
  }

  async registrar(cmd: Parameters<ComprasPlanPort['registrar']>[0]): Promise<{ compra: FilaCompra; nueva: boolean }> {
    try {
      return await this.db.transaction(async (tx) => {
        await bloquearPersona(tx, cmd.usuarioId);
        const [previa] = await tx.select().from(pp).where(and(eq(pp.userId, cmd.usuarioId), eq(pp.idempotencyKey, cmd.claveIdempotencia)));
        if (previa) return { compra: aFila(previa), nueva: false };

        // Un periodo vigente de un plan de pago ya está cobrado: no se vuelve a cobrar (cambios de plan: pendiente).
        const vigente = await tx.execute<{ product_code: string }>(sql`
          select distinct product_code from m5_billing.resource_balances
          where user_id = ${cmd.usuarioId}::uuid and period_start <= ${cmd.hoy}::date and period_end > ${cmd.hoy}::date`);
        if (vigente.rows.some((f) => f.product_code !== 'EST_GRATUITO')) {
          throw new ErrorAplicacion('ENTRADA_INVALIDA', 'Ya tienes un plan de pago vigente en este periodo.', { motivo: 'PLAN_DE_PAGO_VIGENTE' });
        }

        // Una compra PENDIENTE antigua (sin respuesta del proveedor) se cierra para no bloquear a la persona.
        await tx
          .update(pp)
          .set({ state: 'ERROR', message: MENSAJE_SIN_CONFIRMACION, updatedAt: sql`now()` })
          .where(and(eq(pp.userId, cmd.usuarioId), eq(pp.state, 'PENDIENTE'), sql`${pp.createdAt} < now() - make_interval(mins => ${MINUTOS_PENDIENTE_VIGENTE})`));

        const [nueva] = await tx
          .insert(pp)
          .values({
            userId: cmd.usuarioId,
            productCode: cmd.producto,
            policyVersion: cmd.policyVersion,
            amountCents: cmd.montoCentimos,
            currency: cmd.moneda,
            idempotencyKey: cmd.claveIdempotencia,
            requestHash: cmd.huella,
          })
          .returning();
        return { compra: aFila(nueva!), nueva: true };
      });
    } catch (e) {
      // `pp_una_pendiente_uq`: otra compra de esta persona sigue en proceso.
      if (codigoPg(e) === '23505') throw new ErrorAplicacion('OPERACION_EN_CURSO', 'Ya hay un pago en proceso. Espera a que termine.');
      throw e;
    }
  }

  async obtener(usuarioId: string, compraId: string): Promise<FilaCompra | null> {
    const [f] = await this.db.select().from(pp).where(and(eq(pp.id, compraId), eq(pp.userId, usuarioId)));
    return f ? aFila(f) : null;
  }

  async obtenerPorId(compraId: string): Promise<FilaCompra | null> {
    if (!/^[0-9a-f-]{36}$/i.test(compraId)) return null;
    const [f] = await this.db.select().from(pp).where(eq(pp.id, compraId));
    return f ? aFila(f) : null;
  }

  async cerrarSinCobro(compraId: string, estado: Parameters<ComprasPlanPort['cerrarSinCobro']>[1], mensaje: string, cargoId: string | null): Promise<FilaCompra> {
    // Compare-and-set: solo desde un estado abierto; una compra PAGADA o ya cerrada no cambia.
    const [f] = await this.db
      .update(pp)
      .set({ state: estado, message: mensaje.slice(0, 300), ...(cargoId ? { providerChargeId: cargoId } : {}), updatedAt: sql`now()` })
      .where(and(eq(pp.id, compraId), inArray(pp.state, [...ESTADOS_ACTIVABLES])))
      .returning();
    if (f) return aFila(f);
    const [actual] = await this.db.select().from(pp).where(eq(pp.id, compraId));
    if (!actual) throw new ErrorAplicacion('RECURSO_NO_ENCONTRADO', 'Compra no encontrada.');
    return aFila(actual);
  }

  /**
   * Una transacción: compra PAGADA + plan aplicado al periodo vigente. Los saldos (reservado, consumido, extra) se
   * conservan y solo cambian producto, versión, límite y fin; así el libro sigue coherente (triggers de la migración
   * 0002) y nada de lo ya usado se pierde ni se duplica. Si no hay periodo vigente, se crea uno [hoy, fin).
   */
  async activarPlanPagado(cmd: Parameters<ComprasPlanPort['activarPlanPagado']>[0]): Promise<FilaCompra> {
    return this.db.transaction(async (tx) => {
      const [previa] = await tx.select({ userId: pp.userId }).from(pp).where(eq(pp.id, cmd.compraId));
      if (!previa) throw new ErrorAplicacion('RECURSO_NO_ENCONTRADO', 'Compra no encontrada.');
      await bloquearPersona(tx, previa.userId);
      const [compra] = await tx.select().from(pp).where(eq(pp.id, cmd.compraId)).for('update');
      if (!compra) throw new ErrorAplicacion('RECURSO_NO_ENCONTRADO', 'Compra no encontrada.');
      if (compra.state === 'PAGADA' || !ESTADOS_ACTIVABLES.has(compra.state as FilaCompra['estado'])) return aFila(compra);

      const actuales = await tx.execute<{ period_start: string; period_end: string }>(sql`
        select distinct period_start::text, period_end::text from m5_billing.resource_balances
        where user_id = ${compra.userId}::uuid and period_start <= ${cmd.hoy}::date and period_end > ${cmd.hoy}::date`);
      if (actuales.rows.length > 1) throw new ErrorAplicacion('ERROR_INTERNO', 'Periodos de recursos superpuestos.');
      const actual = actuales.rows[0];
      const inicio = actual?.period_start ?? cmd.hoy;
      const fin = actual && actual.period_end > cmd.fin ? actual.period_end : cmd.fin;

      if (actual) {
        // Orden estable por recurso (como en iniciarPeriodo) para no interbloquear con reservas concurrentes.
        await tx.execute(sql`
          update m5_billing.resource_balances rb
          set product_code = prl.product_code, policy_version = prl.policy_version, limit_quantity = prl.monthly_quantity,
              period_end = ${fin}::date, row_version = rb.row_version + 1, updated_at = now()
          from m5_billing.plan_resource_limits prl
          where rb.user_id = ${compra.userId}::uuid and rb.period_start = ${inicio}::date
            and prl.product_code = ${compra.productCode} and prl.policy_version = ${compra.policyVersion}
            and prl.resource_code = rb.resource_code`);
      }
      // Recursos del plan que aún no tenían fila en el periodo (o periodo nuevo si no había ninguno).
      await tx.execute(sql`
        insert into m5_billing.resource_balances
          (user_id, period_start, period_end, resource_code, product_code, policy_version, limit_quantity)
        select ${compra.userId}::uuid, ${inicio}::date, ${fin}::date, prl.resource_code, prl.product_code, prl.policy_version, prl.monthly_quantity
        from m5_billing.plan_resource_limits prl
        where prl.product_code = ${compra.productCode} and prl.policy_version = ${compra.policyVersion}
          and not exists (
            select 1 from m5_billing.resource_balances rb
            where rb.user_id = ${compra.userId}::uuid and rb.period_start = ${inicio}::date and rb.resource_code = prl.resource_code)
        order by prl.resource_code`);

      const [pagada] = await tx
        .update(pp)
        .set({ state: 'PAGADA', providerChargeId: cmd.cargoId, message: null, periodStart: inicio, periodEnd: fin, paidAt: sql`now()`, updatedAt: sql`now()` })
        .where(eq(pp.id, compra.id))
        .returning();
      return aFila(pagada!);
    });
  }
}
