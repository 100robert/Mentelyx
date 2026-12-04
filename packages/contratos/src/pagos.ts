import { z } from './zod';

/**
 * Pagos de planes en M5 (ADR-005, ADR-082; alcance V1 según ADR-093: solo planes de Estudiante). El precio nunca viaja
 * del cliente al servidor: el cliente elige un producto y entrega el token de la tarjeta emitido por Culqi Checkout.
 * Mientras no exista la afiliación de producción, el modo es TEST y el servidor rechaza cualquier llave LIVE.
 */
export const ProductoComprable = z.enum(['EST_ESTANDAR', 'EST_PLUS', 'EST_PREMIUM']);
export type ProductoComprable = z.infer<typeof ProductoComprable>;

export const ModoPagos = z.enum(['deshabilitado', 'test']);
export type ModoPagos = z.infer<typeof ModoPagos>;

export const PlanComprable = z.object({
  producto: ProductoComprable,
  /** Monto en céntimos de sol, leído de la versión comercial vigente en M5. */
  montoCentimos: z.number().int().positive(),
  moneda: z.literal('PEN'),
  periodicidad: z.literal('MENSUAL'),
});
export type PlanComprable = z.infer<typeof PlanComprable>;

export const ConfiguracionPagos = z.object({
  modo: ModoPagos,
  /** Llave pública de Culqi (pk_test_…): no es secreta. `null` si los pagos están deshabilitados. */
  llavePublica: z.string().nullable(),
  planes: z.array(PlanComprable),
});
export type ConfiguracionPagos = z.infer<typeof ConfiguracionPagos>;

export const CrearCompraRequest = z.strictObject({
  producto: ProductoComprable,
  /** Token de un solo uso de Culqi (tkn_test_…). Nunca el número de tarjeta ni el CVV. */
  token: z.string().regex(/^tkn_(test|live)_[A-Za-z0-9]{8,64}$/),
});
export type CrearCompraRequest = z.infer<typeof CrearCompraRequest>;

export const EstadoCompra = z.enum(['PENDIENTE', 'PAGADA', 'RECHAZADA', 'REQUIERE_AUTENTICACION', 'ERROR']);
export type EstadoCompra = z.infer<typeof EstadoCompra>;

export const Compra = z.object({
  id: z.uuid(),
  producto: ProductoComprable,
  montoCentimos: z.number().int().positive(),
  moneda: z.literal('PEN'),
  estado: EstadoCompra,
  /** Mensaje para la persona cuando el pago no se completó (por ejemplo, el que devuelve el emisor de la tarjeta). */
  mensaje: z.string().nullable(),
  /** Vigencia del plan activado; solo cuando `estado` es PAGADA. */
  periodo: z.object({ inicio: z.iso.date(), fin: z.iso.date() }).nullable(),
  creadaEn: z.iso.datetime(),
});
export type Compra = z.infer<typeof Compra>;
