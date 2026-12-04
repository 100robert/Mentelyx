import { CrearCompraRequest, type Compra, type ConfiguracionPagos, type ModoPagos, type TipoCuenta } from '@mentelyx/contratos';
import { ErrorAplicacion } from '../../../shared/errores';
import type { Reloj } from '../../../shared/fechas';
import {
  cargoCorrespondeACompra,
  ESTADOS_ACTIVABLES,
  finDelPeriodoPagado,
  huellaEntrada,
  NOMBRE_PLAN,
  precioEnCentimos,
  PRODUCTOS_COMPRABLES_V1,
  puedeComprar,
} from '../dominio/compra-plan';
import type { ComprasPlanPort, FilaCompra, PasarelaPagosPort, ResultadoCargo } from '../dominio/pasarela-pagos.port';
import { VERSION_COMERCIAL_VIGENTE } from '../dominio/recurso-plan';

export type DepsCompras = {
  compras: ComprasPlanPort;
  /** `null` cuando los pagos están deshabilitados: ninguna compra llega al proveedor. */
  pasarela: PasarelaPagosPort | null;
  modo: ModoPagos;
  llavePublica: string | null;
  reloj: Reloj;
};

const MENSAJE_GENERICO_RECHAZO = 'El pago no se completó. Revisa los datos de la tarjeta o prueba con otra.';

export const aCompra = (f: FilaCompra): Compra => ({
  id: f.id,
  producto: f.producto,
  montoCentimos: f.montoCentimos,
  moneda: f.moneda,
  estado: f.estado,
  mensaje: f.mensaje,
  periodo: f.periodo,
  creadaEn: f.creadaEn,
});

/** GET /pagos/configuracion: modo, llave pública y precios vigentes leídos de M5 (nunca del cliente). */
export const crearConsultarConfiguracionPagos = (d: DepsCompras) => async (): Promise<ConfiguracionPagos> => {
  if (d.modo === 'deshabilitado') return { modo: d.modo, llavePublica: null, planes: [] };
  const planes = [];
  for (const producto of PRODUCTOS_COMPRABLES_V1) {
    const precio = await d.compras.precioVigente(producto, VERSION_COMERCIAL_VIGENTE);
    if (precio) planes.push({ producto, montoCentimos: precioEnCentimos(precio), moneda: 'PEN' as const, periodicidad: 'MENSUAL' as const });
  }
  return { modo: d.modo, llavePublica: d.llavePublica, planes };
};

/**
 * Activa el plan solo si el cargo, según el proveedor, está APROBADO y corresponde exactamente a la compra.
 * Si el proveedor aprueba un cargo que no corresponde (monto, moneda o referencia), la compra queda en ERROR para
 * revisión manual y no se activa nada.
 */
async function aplicarCargoVerificado(d: DepsCompras, compra: FilaCompra, cargo: Extract<ResultadoCargo, { tipo: 'APROBADO' }>): Promise<FilaCompra> {
  if (!cargoCorrespondeACompra(compra, cargo)) {
    return d.compras.cerrarSinCobro(compra.id, 'ERROR', 'El pago no coincide con la compra y quedó en revisión. No se activó ningún plan.', cargo.cargoId);
  }
  const hoy = d.reloj.hoy();
  return d.compras.activarPlanPagado({ compraId: compra.id, cargoId: cargo.cargoId, hoy, fin: finDelPeriodoPagado(hoy) });
}

/**
 * POST /pagos/compras (ADR-082): el cliente elige el plan y entrega el token de Culqi; M5 fija el precio, crea el cargo,
 * lo verifica con el proveedor y solo entonces activa el plan. Idempotente por `Idempotency-Key`: el mismo reintento
 * devuelve la misma compra y nunca crea un segundo cargo.
 */
export const crearComprarPlan =
  (d: DepsCompras) =>
  async (cmd: { actorId: string; correo: string; tipoCuenta: TipoCuenta; claveIdempotencia: string; entrada: unknown }): Promise<Compra> => {
    if (d.modo === 'deshabilitado' || !d.pasarela) throw new ErrorAplicacion('SERVICIO_NO_DISPONIBLE', 'Los pagos no están habilitados en este entorno.');
    const { producto, token } = CrearCompraRequest.parse(cmd.entrada);
    if (!puedeComprar(cmd.tipoCuenta, producto)) {
      throw new ErrorAplicacion('TIPO_CUENTA_NO_PERMITIDO', cmd.tipoCuenta === 'DOCENTE' ? 'Las cuentas docentes compran planes docentes.' : 'Este plan no corresponde a tu tipo de cuenta.', { producto });
    }
    if (d.modo === 'test' && !token.startsWith('tkn_test_')) throw new ErrorAplicacion('ENTRADA_INVALIDA', 'En modo de prueba solo se aceptan tokens de prueba.');
    const precio = await d.compras.precioVigente(producto, VERSION_COMERCIAL_VIGENTE);
    if (!precio) throw new ErrorAplicacion('RECURSO_NO_ENCONTRADO', 'Ese plan no está disponible.');
    const montoCentimos = precioEnCentimos(precio);
    const huella = await huellaEntrada(producto, token);

    const { compra, nueva } = await d.compras.registrar({
      usuarioId: cmd.actorId,
      producto,
      policyVersion: VERSION_COMERCIAL_VIGENTE,
      montoCentimos,
      moneda: 'PEN',
      huella,
      claveIdempotencia: cmd.claveIdempotencia,
      hoy: d.reloj.hoy(),
    });
    if (!nueva) {
      if (compra.huella !== huella) throw new ErrorAplicacion('CLAVE_IDEMPOTENCIA_REUTILIZADA', 'Esa Idempotency-Key ya se usó con otra compra.');
      // Reintento: se devuelve el estado registrado; jamás se envía otro cargo con la misma clave.
      return aCompra(compra);
    }

    const resultado = await d.pasarela.crearCargo({
      token,
      montoCentimos,
      moneda: 'PEN',
      correo: cmd.correo,
      descripcion: `Mentelyx ${NOMBRE_PLAN[producto]} mensual`,
      referencia: compra.id,
    });
    switch (resultado.tipo) {
      case 'APROBADO': {
        // Verificación independiente: se consulta el cargo al proveedor antes de activar (no basta la respuesta del POST).
        const verificado = await d.pasarela.consultarCargo(resultado.cargoId);
        if (verificado?.tipo === 'APROBADO') return aCompra(await aplicarCargoVerificado(d, compra, verificado));
        // Sin confirmación fiable todavía: queda PENDIENTE y la concilia el webhook (que vuelve a consultar al proveedor).
        if (!verificado || verificado.tipo === 'INCIERTO') return aCompra(compra);
        // El proveedor contradice el POST: queda en revisión manual y no se activa nada.
        return aCompra(await d.compras.cerrarSinCobro(compra.id, 'ERROR', 'El proveedor no confirmó el pago. No se activó ningún plan.', resultado.cargoId));
      }
      case 'RECHAZADO':
        return aCompra(await d.compras.cerrarSinCobro(compra.id, 'RECHAZADA', resultado.mensajeUsuario || MENSAJE_GENERICO_RECHAZO, resultado.cargoId));
      case 'INVALIDO':
        return aCompra(await d.compras.cerrarSinCobro(compra.id, 'ERROR', resultado.mensajeUsuario || MENSAJE_GENERICO_RECHAZO, null));
      case 'REQUIERE_AUTENTICACION':
        // 3D Secure aún no está integrado (pendiente declarado): no se cobra ni se activa.
        return aCompra(await d.compras.cerrarSinCobro(compra.id, 'REQUIERE_AUTENTICACION', 'Tu banco pide una verificación adicional (3D Secure) que aún no está disponible en Mentelyx. No se realizó ningún cobro.', null));
      case 'INCIERTO':
        // Sin respuesta fiable: queda PENDIENTE y la confirma el webhook (con consulta al proveedor) o una nueva consulta.
        return aCompra(compra);
    }
  };

/** GET /pagos/compras/{id}: la compra de la propia cuenta (otra cuenta recibe 404). */
export const crearConsultarCompra = (d: DepsCompras) => async (actorId: string, compraId: string): Promise<Compra> => {
  const f = await d.compras.obtener(actorId, compraId);
  if (!f) throw new ErrorAplicacion('RECURSO_NO_ENCONTRADO', 'Compra no encontrada.');
  return aCompra(f);
};

/** Busca un identificador de cargo (chr_test_… / chr_live_…) en cualquier parte del cuerpo de un evento. */
export function cargoEnEvento(cuerpo: unknown, profundidad = 0): string | null {
  if (profundidad > 6 || cuerpo === null || cuerpo === undefined) return null;
  if (typeof cuerpo === 'string') {
    if (/^chr_(test|live)_[A-Za-z0-9]{6,64}$/.test(cuerpo)) return cuerpo;
    // Algunos eventos llevan `data` como JSON serializado.
    if (cuerpo.startsWith('{') && cuerpo.length < 65_536) {
      try {
        return cargoEnEvento(JSON.parse(cuerpo), profundidad + 1);
      } catch {
        return null;
      }
    }
    return null;
  }
  if (typeof cuerpo !== 'object') return null;
  for (const v of Object.values(cuerpo as Record<string, unknown>)) {
    const id = cargoEnEvento(v, profundidad + 1);
    if (id) return id;
  }
  return null;
}

/**
 * Webhook de Culqi (ADR-082: «webhooks con consulta de estado»). El cuerpo del evento NO se cree: solo aporta el id
 * del cargo, que se consulta al proveedor con la llave secreta. Un evento falsificado no puede activar nada porque el
 * proveedor no confirmaría un cargo aprobado que corresponda a una compra abierta con el mismo monto.
 */
export const crearConciliarEventoPago =
  (d: DepsCompras) =>
  async (cuerpo: unknown): Promise<{ resultado: 'IGNORADO' | 'SIN_CAMBIOS' | 'ACTIVADA' | 'EN_REVISION'; compraId: string | null }> => {
    if (d.modo === 'deshabilitado' || !d.pasarela) return { resultado: 'IGNORADO', compraId: null };
    const cargoId = cargoEnEvento(cuerpo);
    if (!cargoId) return { resultado: 'IGNORADO', compraId: null };
    if (d.modo === 'test' && !cargoId.startsWith('chr_test_')) return { resultado: 'IGNORADO', compraId: null };
    const cargo = await d.pasarela.consultarCargo(cargoId);
    // Sin respuesta fiable del proveedor: 503 para que Culqi reintente el evento más tarde.
    if (cargo?.tipo === 'INCIERTO') throw new ErrorAplicacion('PROVEEDOR_NO_DISPONIBLE', 'No se pudo confirmar el cargo con el proveedor.');
    if (!cargo || cargo.tipo === 'INVALIDO' || cargo.tipo === 'REQUIERE_AUTENTICACION') return { resultado: 'IGNORADO', compraId: null };
    const referencia = cargo.tipo === 'APROBADO' ? cargo.referencia : null;
    if (!referencia) return { resultado: 'IGNORADO', compraId: null };
    const compra = await d.compras.obtenerPorId(referencia);
    if (!compra) return { resultado: 'IGNORADO', compraId: null };
    if (!ESTADOS_ACTIVABLES.has(compra.estado)) return { resultado: 'SIN_CAMBIOS', compraId: compra.id };
    if (cargo.tipo !== 'APROBADO') return { resultado: 'SIN_CAMBIOS', compraId: compra.id };
    const final = await aplicarCargoVerificado(d, compra, cargo);
    return { resultado: final.estado === 'PAGADA' ? 'ACTIVADA' : 'EN_REVISION', compraId: compra.id };
  };
