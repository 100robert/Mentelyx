import type { EstadoCompra, ProductoComprable, TipoCuenta } from '@mentelyx/contratos';

/** Datos de la sesión que M5 necesita para cobrar (API pública de M1). */
export type CompradorSesion = { correo: string; tipoCuenta: TipoCuenta };

/**
 * Resultado de un cargo según el proveedor (ADR-005: la pasarela es sustituible; ADR-082: Culqi es el adaptador).
 * - APROBADO: el proveedor confirma el cobro; trae lo necesario para comprobar que corresponde a la compra.
 * - RECHAZADO: el emisor o el antifraude denegó la tarjeta; no hubo cobro.
 * - REQUIERE_AUTENTICACION: hace falta 3D Secure antes de cobrar; no hubo cobro.
 * - INVALIDO: el proveedor rechazó la solicitud (token vencido o usado, parámetros); no hubo cobro.
 * - INCIERTO: no hubo respuesta fiable (red, 5xx): el cobro pudo ocurrir y debe confirmarse después (webhook o consulta).
 */
export type ResultadoCargo =
  | { tipo: 'APROBADO'; cargoId: string; montoCentimos: number; moneda: string; referencia: string | null }
  | { tipo: 'RECHAZADO'; codigo: string; mensajeUsuario: string; cargoId: string | null }
  | { tipo: 'REQUIERE_AUTENTICACION' }
  | { tipo: 'INVALIDO'; codigo: string; mensajeUsuario: string }
  | { tipo: 'INCIERTO'; detalle: string };

/** Puerto de la pasarela (ADR-005 `PaymentPort`). El adaptador nunca recibe ni guarda datos de tarjeta: solo el token. */
export interface PasarelaPagosPort {
  crearCargo(cmd: { token: string; montoCentimos: number; moneda: 'PEN'; correo: string; descripcion: string; referencia: string }): Promise<ResultadoCargo>;
  /** Estado de un cargo existente según el proveedor; `null` si no existe. */
  consultarCargo(cargoId: string): Promise<ResultadoCargo | null>;
}

export type FilaCompra = {
  id: string;
  usuarioId: string;
  producto: ProductoComprable;
  policyVersion: string;
  montoCentimos: number;
  moneda: 'PEN';
  estado: EstadoCompra;
  huella: string;
  cargoId: string | null;
  mensaje: string | null;
  periodo: { inicio: string; fin: string } | null;
  creadaEn: string;
};

/** Repositorio de compras de M5. Toda transición es condicional (compare-and-set) para no pisar a un proceso concurrente. */
export interface ComprasPlanPort {
  /** Precio vigente de la versión comercial; `null` si el producto no tiene precio vigente hoy. */
  precioVigente(producto: ProductoComprable, policyVersion: string): Promise<string | null>;
  /**
   * Registra la intención de compra con su Idempotency-Key. Si la clave ya existía para ese usuario, devuelve la
   * compra existente (`nueva: false`) sin crear otra. Rechaza con OPERACION_EN_CURSO si hay otra compra en proceso y
   * con ENTRADA_INVALIDA (motivo PLAN_DE_PAGO_VIGENTE) si el periodo vigente ya es de un plan pagado: así nunca se
   * cobra dos veces el mismo periodo. Todo bajo un bloqueo por persona compartido con `activarPlanPagado`.
   */
  registrar(
    cmd: Omit<FilaCompra, 'id' | 'estado' | 'cargoId' | 'mensaje' | 'periodo' | 'creadaEn'> & { claveIdempotencia: string; hoy: string },
  ): Promise<{ compra: FilaCompra; nueva: boolean }>;
  obtener(usuarioId: string, compraId: string): Promise<FilaCompra | null>;
  obtenerPorId(compraId: string): Promise<FilaCompra | null>;
  /** Cierra una compra sin cobro (RECHAZADA, REQUIERE_AUTENTICACION o ERROR) si sigue en un estado abierto. */
  cerrarSinCobro(compraId: string, estado: Exclude<EstadoCompra, 'PAGADA' | 'PENDIENTE'>, mensaje: string, cargoId: string | null): Promise<FilaCompra>;
  /**
   * En una sola transacción: marca la compra PAGADA con el cargo verificado y aplica el plan al periodo vigente del
   * usuario (mismos saldos, nuevos límites, fin un mes después). Idempotente: si ya estaba PAGADA, no repite nada.
   */
  activarPlanPagado(cmd: { compraId: string; cargoId: string; hoy: string; fin: string }): Promise<FilaCompra>;
}
