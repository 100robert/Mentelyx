import { describe, expect, it } from 'vitest';
import { configPagos } from '../../../app';
import { cargoEnEvento } from '../aplicacion/compras-plan.use-cases';
import { cargoCorrespondeACompra, finDelPeriodoPagado, precioEnCentimos, puedeComprar } from '../dominio/compra-plan';
import { recursoQueDescuenta, recursosEquivalentes } from '../dominio/recurso-plan';
import { CulqiPasarela, interpretarCargo, interpretarError } from '../infraestructura/culqi-pasarela.adapter';

describe('M5 · reglas de compra de planes', () => {
  it('cada tipo de cuenta compra solo sus planes (ADR-099); la administración no compra', () => {
    expect(puedeComprar('ESTUDIANTE', 'EST_PLUS')).toBe(true);
    expect(puedeComprar('ESTUDIANTE', 'DOC_INICIAL')).toBe(false);
    expect(puedeComprar('DOCENTE', 'DOC_INICIAL')).toBe(true);
    expect(puedeComprar('DOCENTE', 'EST_ESTANDAR')).toBe(false);
    expect(puedeComprar('SUPERADMIN', 'EST_ESTANDAR')).toBe(false);
  });

  it('el almacenamiento de un plan docente se descuenta del documental; el resto no cambia', () => {
    expect(recursoQueDescuenta('ALMACENAMIENTO_BYTES', new Set(['ALMACENAMIENTO_BYTES', 'ALMACENAMIENTO_DOCUMENTAL_BYTES']))).toBe('ALMACENAMIENTO_DOCUMENTAL_BYTES');
    expect(recursoQueDescuenta('ALMACENAMIENTO_BYTES', new Set(['ALMACENAMIENTO_BYTES']))).toBe('ALMACENAMIENTO_BYTES');
    expect(recursoQueDescuenta('CONSULTA_GENERAL', new Set(['ALMACENAMIENTO_DOCUMENTAL_BYTES']))).toBe('CONSULTA_GENERAL');
    expect(recursosEquivalentes('CONSULTA_TECNICA')).toEqual(['CONSULTA_TECNICA']);
  });

  it('convierte el precio decimal a céntimos sin coma flotante', () => {
    expect(precioEnCentimos('39.90')).toBe(3990);
    expect(precioEnCentimos('59.9')).toBe(5990);
    expect(precioEnCentimos('89.90')).toBe(8990);
    expect(precioEnCentimos('0.29')).toBe(29);
    expect(() => precioEnCentimos('0.00')).toThrow();
    expect(() => precioEnCentimos('1e3')).toThrow();
    expect(() => precioEnCentimos('-5')).toThrow();
  });

  it('el periodo pagado dura un mes calendario (recortado al último día)', () => {
    expect(finDelPeriodoPagado('2026-12-03')).toBe('2027-01-03');
    expect(finDelPeriodoPagado('2027-01-31')).toBe('2027-02-28');
    expect(finDelPeriodoPagado('2028-01-30')).toBe('2028-02-29');
  });

  it('un cargo solo corresponde a la compra con la misma referencia, monto y moneda', () => {
    const compra = { id: 'a', montoCentimos: 3990, moneda: 'PEN' };
    expect(cargoCorrespondeACompra(compra, { referencia: 'a', montoCentimos: 3990, moneda: 'PEN' })).toBe(true);
    expect(cargoCorrespondeACompra(compra, { referencia: 'b', montoCentimos: 3990, moneda: 'PEN' })).toBe(false);
    expect(cargoCorrespondeACompra(compra, { referencia: 'a', montoCentimos: 100, moneda: 'PEN' })).toBe(false);
    expect(cargoCorrespondeACompra(compra, { referencia: 'a', montoCentimos: 3990, moneda: 'USD' })).toBe(false);
    expect(cargoCorrespondeACompra(compra, { referencia: null, montoCentimos: 3990, moneda: 'PEN' })).toBe(false);
  });

  it('extrae el id del cargo de un evento, también si `data` viene serializado', () => {
    expect(cargoEnEvento({ data: { id: 'chr_test_abcdef123456' } })).toBe('chr_test_abcdef123456');
    expect(cargoEnEvento({ data: '{"object":"charge","id":"chr_test_abcdef123456"}' })).toBe('chr_test_abcdef123456');
    expect(cargoEnEvento({ data: { id: 'ord_test_abc' } })).toBeNull();
    expect(cargoEnEvento('chr_test_<script>')).toBeNull();
  });
});

// Llaves ficticias armadas en tiempo de ejecución (no son credenciales; así no se confunden con secretos en el escaneo).
const falsa = (prefijo: string) => [prefijo, 'abcdefghijkl'].join('_');
const SK_TEST = falsa('sk_test');
const SK_LIVE = falsa('sk_live');
const PK_TEST = falsa('pk_test');
const PK_LIVE = falsa('pk_live');

describe('M5 · adaptador de Culqi', () => {
  it('rechaza cualquier llave que no sea de prueba', () => {
    expect(() => new CulqiPasarela(SK_LIVE)).toThrow();
    expect(() => new CulqiPasarela('')).toThrow();
    expect(() => new CulqiPasarela(SK_TEST)).not.toThrow();
  });

  it('la configuración deshabilita los pagos ante llaves LIVE o incompletas', () => {
    const base = { PAGOS_MODO: 'test' as const, CULQI_WEBHOOK_USUARIO: undefined, CULQI_WEBHOOK_CLAVE: undefined };
    expect(configPagos({ ...base, CULQI_LLAVE_PUBLICA: PK_LIVE, CULQI_LLAVE_SECRETA: SK_LIVE }).modo).toBe('deshabilitado');
    expect(configPagos({ ...base, CULQI_LLAVE_PUBLICA: PK_TEST, CULQI_LLAVE_SECRETA: undefined }).modo).toBe('deshabilitado');
    expect(configPagos({ ...base, CULQI_LLAVE_PUBLICA: PK_TEST, CULQI_LLAVE_SECRETA: SK_TEST }).modo).toBe('test');
    expect(configPagos({ ...base, PAGOS_MODO: 'deshabilitado', CULQI_LLAVE_PUBLICA: PK_TEST, CULQI_LLAVE_SECRETA: SK_TEST }).modo).toBe('deshabilitado');
  });

  it('interpreta un cargo exitoso, uno no exitoso y los errores de tarjeta', () => {
    const exito = { object: 'charge', id: 'chr_test_x1', amount: 3990, currency_code: 'PEN', outcome: { type: 'venta_exitosa' }, metadata: { compra_id: 'c1' } };
    expect(interpretarCargo(exito)).toEqual({ tipo: 'APROBADO', cargoId: 'chr_test_x1', montoCentimos: 3990, moneda: 'PEN', referencia: 'c1' });
    expect(interpretarCargo({ ...exito, outcome: { type: 'venta_rechazada', user_message: 'No' } }).tipo).toBe('RECHAZADO');
    const rechazo = interpretarError(402, { object: 'error', type: 'card_error', code: 'card_declined', decline_code: 'insufficient_funds', user_message: 'Fondos insuficientes.' });
    expect(rechazo).toMatchObject({ tipo: 'RECHAZADO', codigo: 'insufficient_funds', mensajeUsuario: 'Fondos insuficientes.' });
    expect(interpretarError(400, { object: 'error', type: 'invalid_request_error', merchant_message: 'token usado' }).tipo).toBe('INVALIDO');
    // Forma real observada en Culqi TEST (03/12/2026): HTTP 400, type «operacion_denegada».
    const real = interpretarError(400, { object: 'error', type: 'operacion_denegada', charge_id: 'chr_test_abc123', code: 'DNGE0015', decline_code: 'insufficient_funds', user_message: 'Su tarjeta no tiene fondos suficientes.' });
    expect(real).toEqual({ tipo: 'RECHAZADO', codigo: 'insufficient_funds', mensajeUsuario: 'Su tarjeta no tiene fondos suficientes.', cargoId: 'chr_test_abc123' });
  });

  it('crea el cargo con el monto de M5, sin datos de tarjeta, y trata la falta de respuesta como incierta', async () => {
    let enviado: { url: string; init: RequestInit } | null = null;
    const ok = new CulqiPasarela(SK_TEST, async (url, init) => {
      enviado = { url: String(url), init: init! };
      return Response.json({ object: 'charge', id: 'chr_test_x2', amount: 5990, currency_code: 'PEN', outcome: { type: 'venta_exitosa' }, metadata: { compra_id: 'c2' } }, { status: 201 });
    });
    const r = await ok.crearCargo({ token: 'tkn_test_abc', montoCentimos: 5990, moneda: 'PEN', correo: 'a@ejemplo.test', descripcion: 'Mentelyx Plus mensual', referencia: 'c2' });
    expect(r.tipo).toBe('APROBADO');
    expect(enviado!.url).toBe('https://api.culqi.com/v2/charges');
    const cuerpo = JSON.parse(String(enviado!.init.body));
    expect(cuerpo).toEqual({ amount: 5990, currency_code: 'PEN', email: 'a@ejemplo.test', source_id: 'tkn_test_abc', description: 'Mentelyx Plus mensual', capture: true, metadata: { compra_id: 'c2' } });
    const caida = new CulqiPasarela(SK_TEST, async () => {
      throw new TypeError('fetch failed');
    });
    expect((await caida.crearCargo({ token: 'tkn_test_abc', montoCentimos: 5990, moneda: 'PEN', correo: 'a@ejemplo.test', descripcion: 'x', referencia: 'c3' })).tipo).toBe('INCIERTO');
    const error500 = new CulqiPasarela(SK_TEST, async () => new Response('x', { status: 502 }));
    expect((await error500.crearCargo({ token: 'tkn_test_abc', montoCentimos: 5990, moneda: 'PEN', correo: 'a@ejemplo.test', descripcion: 'x', referencia: 'c4' })).tipo).toBe('INCIERTO');
    const tresds = new CulqiPasarela(SK_TEST, async () => Response.json({ action_code: 'REVIEW' }, { status: 200 }));
    expect((await tresds.crearCargo({ token: 'tkn_test_abc', montoCentimos: 5990, moneda: 'PEN', correo: 'a@ejemplo.test', descripcion: 'x', referencia: 'c5' })).tipo).toBe('REQUIERE_AUTENTICACION');
  });

  it('un cargo inexistente se descarta (no es incierto); una llave rechazada o una caída siguen siendo inciertas', async () => {
    // Forma real de Culqi TEST (04/12/2026) al consultar un cargo que no existe: HTTP 400, parameter_error, CNP0002.
    const inexistente = new CulqiPasarela(SK_TEST, async () =>
      Response.json({ object: 'error', type: 'parameter_error', code: 'CNP0002', merchant_message: 'No existe el cargo que intentas consultar.' }, { status: 400 }),
    );
    expect(await inexistente.consultarCargo('chr_test_ZZZZZZZZZZZZZZZZ')).toBeNull();
    const llave = new CulqiPasarela(SK_TEST, async () => Response.json({ object: 'error', type: 'authentication_error' }, { status: 401 }));
    expect((await llave.consultarCargo('chr_test_ZZZZZZZZZZZZZZZZ'))?.tipo).toBe('INCIERTO');
    const caida = new CulqiPasarela(SK_TEST, async () => new Response('x', { status: 503 }));
    expect((await caida.consultarCargo('chr_test_ZZZZZZZZZZZZZZZZ'))?.tipo).toBe('INCIERTO');
  });
});
