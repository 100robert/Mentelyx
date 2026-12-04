import { registrar } from '../../../shared/registro';
import type { PasarelaPagosPort, ResultadoCargo } from '../dominio/pasarela-pagos.port';

/**
 * Adaptador de Culqi (ADR-082) con `fetch` nativo de Workers: sin SDK de Node. Solo cargos con token (Checkout Custom
 * tokeniza la tarjeta en el navegador; este servidor jamás recibe el número ni el CVV, por eso no se usan llaves RSA).
 *
 * Seguridad: SOLO acepta la llave secreta de prueba (`sk_test_…`). Una llave LIVE hace fallar la construcción: no
 * existe camino de código para un cobro real mientras no haya afiliación de producción y una decisión documentada.
 */
export const CULQI_API_URL = 'https://api.culqi.com/v2';
const TIMEOUT_MS = 15_000;
const MENSAJE_RECHAZO = 'El pago no se completó. Revisa los datos de la tarjeta o prueba con otra.';

type Json = Record<string, unknown>;
const texto = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
const entero = (v: unknown): number | null => (typeof v === 'number' && Number.isSafeInteger(v) ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : null);
const objeto = (v: unknown): Json | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : null);
const mensajeSeguro = (v: unknown): string => (texto(v) ?? MENSAJE_RECHAZO).replace(/\s+/g, ' ').slice(0, 300);

/** Lectura tolerante de un objeto `charge` de Culqi v2 (los ejemplos oficiales difieren entre páginas). */
export function interpretarCargo(cuerpo: Json): ResultadoCargo {
  const cargoId = texto(cuerpo['id']);
  const resultado = objeto(cuerpo['outcome']);
  const tipo = texto(resultado?.['type']) ?? texto(cuerpo['response_code']);
  const metadatos = objeto(cuerpo['metadata']);
  const exitoso = tipo === 'venta_exitosa' || cuerpo['state'] === 'Exitosa';
  if (!cargoId) return { tipo: 'INCIERTO', detalle: 'cargo_sin_id' };
  if (!exitoso) {
    return { tipo: 'RECHAZADO', codigo: tipo ?? 'cargo_no_exitoso', mensajeUsuario: mensajeSeguro(resultado?.['user_message']), cargoId };
  }
  const monto = entero(cuerpo['amount']);
  const moneda = texto(cuerpo['currency_code']) ?? texto(cuerpo['currency']);
  if (monto === null || !moneda) return { tipo: 'INCIERTO', detalle: 'cargo_incompleto' };
  return { tipo: 'APROBADO', cargoId, montoCentimos: monto, moneda, referencia: texto(metadatos?.['compra_id']) };
}

/**
 * Respuesta de error de Culqi (`object: "error"`). Un rechazo del emisor o del antifraude llega como HTTP 400 con
 * `type: "operacion_denegada"`, `decline_code` (p. ej. insufficient_funds) y `charge_id` (observado en Culqi TEST el
 * 03/12/2026); `card_error` es la forma que muestran otras páginas de la documentación.
 */
const TIPOS_RECHAZO = new Set(['operacion_denegada', 'card_error']);
export function interpretarError(status: number, cuerpo: Json | null): ResultadoCargo {
  const tipo = texto(cuerpo?.['type']);
  const codigo = texto(cuerpo?.['decline_code']) ?? texto(cuerpo?.['code']) ?? `http_${status}`;
  if ((tipo && TIPOS_RECHAZO.has(tipo)) || texto(cuerpo?.['decline_code'])) return { tipo: 'RECHAZADO', codigo, mensajeUsuario: mensajeSeguro(cuerpo?.['user_message']), cargoId: texto(cuerpo?.['charge_id']) };
  return { tipo: 'INVALIDO', codigo, mensajeUsuario: mensajeSeguro(cuerpo?.['user_message']) };
}

export class CulqiPasarela implements PasarelaPagosPort {
  constructor(
    private readonly llaveSecreta: string,
    private readonly http: typeof fetch = (entrada, init) => fetch(entrada, init),
    private readonly base: string = CULQI_API_URL,
  ) {
    if (!llaveSecreta.startsWith('sk_test_')) throw new Error('CulqiPasarela: solo se admite la llave secreta de prueba (sk_test_).');
  }

  private async llamar(metodo: 'GET' | 'POST', ruta: string, cuerpo?: Json): Promise<{ status: number; json: Json | null } | { error: string }> {
    try {
      const r = await this.http(`${this.base}${ruta}`, {
        method: metodo,
        headers: { Authorization: `Bearer ${this.llaveSecreta}`, 'Content-Type': 'application/json', Accept: 'application/json' },
        ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      let json: Json | null = null;
      try {
        json = objeto(await r.json());
      } catch {
        json = null;
      }
      return { status: r.status, json };
    } catch (e) {
      return { error: e instanceof Error ? e.name : 'desconocido' };
    }
  }

  async crearCargo(cmd: Parameters<PasarelaPagosPort['crearCargo']>[0]): Promise<ResultadoCargo> {
    const r = await this.llamar('POST', '/charges', {
      amount: cmd.montoCentimos,
      currency_code: cmd.moneda,
      email: cmd.correo,
      source_id: cmd.token,
      description: cmd.descripcion.slice(0, 80),
      capture: true,
      metadata: { compra_id: cmd.referencia },
    });
    if ('error' in r) {
      registrar('warn', 'pagos.culqi.sin_respuesta', { operacion: 'crear_cargo', tipo: r.error });
      return { tipo: 'INCIERTO', detalle: r.error };
    }
    registrar('info', 'pagos.culqi.cargo', {
      estado: r.status,
      tipo: texto(r.json?.['object']) ?? 'desconocido',
      resultado: texto(objeto(r.json?.['outcome'])?.['type']) ?? texto(r.json?.['type']) ?? texto(r.json?.['action_code']) ?? '-',
      codigo: texto(r.json?.['decline_code']) ?? texto(r.json?.['code']) ?? '-',
    });
    if (r.status >= 500) return { tipo: 'INCIERTO', detalle: `http_${r.status}` };
    // 3D Secure: Culqi responde sin cobrar y pide autenticar (action_code REVIEW). Aún no integrado (pendiente).
    if (r.json?.['action_code'] === 'REVIEW') return { tipo: 'REQUIERE_AUTENTICACION' };
    if (r.status >= 200 && r.status < 300 && r.json?.['object'] === 'charge') return interpretarCargo(r.json);
    if (r.status >= 200 && r.status < 300) return { tipo: 'INCIERTO', detalle: 'respuesta_desconocida' };
    return interpretarError(r.status, r.json);
  }

  async consultarCargo(cargoId: string): Promise<ResultadoCargo | null> {
    if (!/^chr_(test|live)_[A-Za-z0-9]{6,64}$/.test(cargoId)) return null;
    const r = await this.llamar('GET', `/charges/${cargoId}`);
    if ('error' in r) return { tipo: 'INCIERTO', detalle: r.error };
    if (r.status === 404) return null;
    // Cargo inexistente: Culqi TEST responde HTTP 400 `parameter_error` (código CNP0002, observado el 04/12/2026), no
    // 404. Es una respuesta definitiva («no existe»), no una duda: tratarla como INCIERTO devolvía 503 y Culqi
    // reintentaría sin fin un evento falso. Un 401 o un 5xx sí siguen siendo inciertos (llave o servicio).
    if (r.status === 400 && r.json?.['object'] === 'error' && r.json?.['type'] === 'parameter_error') return null;
    if (r.status >= 200 && r.status < 300 && r.json?.['object'] === 'charge') return interpretarCargo(r.json);
    registrar('warn', 'pagos.culqi.consulta', { estado: r.status, tipo: texto(r.json?.['object']) ?? 'desconocido' });
    return { tipo: 'INCIERTO', detalle: `http_${r.status}` };
  }
}
