import { PRODUCTOS_POR_TIPO_CUENTA, type EstadoCompra, type ProductoComprable, type TipoCuenta } from '@mentelyx/contratos';

/**
 * Reglas de la compra de un plan (M5; ADR-082, ADR-093). Puras: sin E/S ni proveedor. El precio sale siempre de la
 * versión comercial guardada en M5; el cliente nunca lo envía.
 */

/** Planes que se pueden comprar (ADR-093 y ADR-099: Estudiante y Docente Inicial; Docente Live aún no se vende). */
export const PRODUCTOS_COMPRABLES_V1: readonly ProductoComprable[] = ['EST_ESTANDAR', 'EST_PLUS', 'EST_PREMIUM', 'DOC_INICIAL'];

export const NOMBRE_PLAN: Readonly<Record<ProductoComprable, string>> = { EST_ESTANDAR: 'Estándar', EST_PLUS: 'Plus', EST_PREMIUM: 'Premium', DOC_INICIAL: 'Docente Inicial' };

/** Cada tipo de cuenta compra solo sus planes; la administración no compra planes. */
export function puedeComprar(tipoCuenta: TipoCuenta, producto: ProductoComprable): boolean {
  if (tipoCuenta === 'SUPERADMIN') return false;
  return (PRODUCTOS_POR_TIPO_CUENTA[tipoCuenta] as readonly ProductoComprable[]).includes(producto);
}

/**
 * Convierte el precio decimal de PostgreSQL (`numeric(12,2)`, p. ej. "39.90") a céntimos enteros sin pasar por coma
 * flotante. Rechaza cualquier valor que no sea un importe positivo con, a lo sumo, dos decimales.
 */
export function precioEnCentimos(precioPen: string): number {
  const m = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(precioPen.trim());
  if (!m) throw new Error(`Precio con formato inválido: ${precioPen}`);
  const centimos = Number(m[1]) * 100 + Number((m[2] ?? '0').padEnd(2, '0'));
  if (!Number.isSafeInteger(centimos) || centimos <= 0) throw new Error(`Precio no comprable: ${precioPen}`);
  return centimos;
}

/** Fin del periodo pagado: el mismo día del mes siguiente (o el último día de ese mes si no existe), exclusivo. */
export function finDelPeriodoPagado(hoy: string): string {
  const [a, m, d] = hoy.split('-').map(Number) as [number, number, number];
  const anio = m === 12 ? a + 1 : a;
  const mes = m === 12 ? 1 : m + 1;
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${anio}-${dos(mes)}-${dos(Math.min(d, ultimo))}`;
}

/** Estados desde los que un cargo aprobado y verificado puede activar el plan (idempotente: PAGADA ya no cambia). */
export const ESTADOS_ACTIVABLES: ReadonlySet<EstadoCompra> = new Set(['PENDIENTE', 'REQUIERE_AUTENTICACION', 'ERROR']);

/**
 * Un cargo solo activa beneficios si lo confirma el proveedor y coincide exactamente con lo que M5 cobró: misma compra
 * (referencia en los metadatos), mismo monto en céntimos y misma moneda. Cualquier diferencia se trata como no pagado.
 */
export function cargoCorrespondeACompra(
  compra: { id: string; montoCentimos: number; moneda: string },
  cargo: { referencia: string | null; montoCentimos: number; moneda: string },
): boolean {
  return cargo.referencia === compra.id && cargo.montoCentimos === compra.montoCentimos && cargo.moneda === compra.moneda;
}

/** Huella de la entrada de una compra para detectar una Idempotency-Key reutilizada con otro cuerpo. */
export async function huellaEntrada(producto: string, token: string): Promise<string> {
  const datos = new TextEncoder().encode(`mentelyx:compra:v1|${producto}|${token}`);
  const h = await crypto.subtle.digest('SHA-256', datos);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
