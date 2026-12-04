import { describe, expect, it } from 'vitest';
import { CorreoConsolaDesarrollo, CorreoNoConfigurado, RESEND_API_URL, ResendCorreo, crearCorreo } from '../infraestructura/correo.adapters';
import { enlaceVerificacion } from '../infraestructura/better-auth.adapter';

const mensaje = { para: 'ana@ejemplo.test', asunto: 'Verifica tu correo', texto: 'texto', html: '<p>html</p>' };
// Llave ficticia armada en tiempo de ejecución (no es una credencial).
const llave = ['re', 'prueba', 'sintetica'].join('_');

describe('M1: correo transaccional (ADR-096)', () => {
  it('Resend recibe remitente, destinatario y contenido con la llave como Bearer', async () => {
    const llamadas: Array<{ url: string; init: RequestInit }> = [];
    const http = (async (url: string, init: RequestInit) => {
      llamadas.push({ url, init });
      return new Response('{"id":"x"}', { status: 200 });
    }) as unknown as typeof fetch;
    await new ResendCorreo({ apiKey: llave, remitente: 'Mentelyx <no-responder@ejemplo.test>' }, http).enviar(mensaje);
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0]!.url).toBe(RESEND_API_URL);
    expect(new Headers(llamadas[0]!.init.headers).get('authorization')).toBe(`Bearer ${llave}`);
    expect(JSON.parse(String(llamadas[0]!.init.body))).toEqual({ from: 'Mentelyx <no-responder@ejemplo.test>', to: ['ana@ejemplo.test'], subject: mensaje.asunto, text: 'texto', html: '<p>html</p>' });
  });

  it('una respuesta de error o la falta de red es 503 (nunca se da el correo por enviado)', async () => {
    const rechazo = (async () => new Response('{}', { status: 422 })) as unknown as typeof fetch;
    await expect(new ResendCorreo({ apiKey: llave, remitente: 'x@ejemplo.test' }, rechazo).enviar(mensaje)).rejects.toMatchObject({ code: 'SERVICIO_NO_DISPONIBLE' });
    const sinRed = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    await expect(new ResendCorreo({ apiKey: llave, remitente: 'x@ejemplo.test' }, sinRed).enviar(mensaje)).rejects.toMatchObject({ code: 'SERVICIO_NO_DISPONIBLE' });
  });

  it('sin llave: consola solo en desarrollo y CI; en staging y producción, no configurado', async () => {
    expect(crearCorreo({ entorno: 'desarrollo' })).toBeInstanceOf(CorreoConsolaDesarrollo);
    expect(crearCorreo({ entorno: 'ci' })).toBeInstanceOf(CorreoConsolaDesarrollo);
    expect(crearCorreo({ entorno: 'produccion' })).toBeInstanceOf(CorreoNoConfigurado);
    expect(crearCorreo({ entorno: 'staging', apiKey: llave })).toBeInstanceOf(CorreoNoConfigurado);
    expect(crearCorreo({ entorno: 'produccion', apiKey: llave, remitente: 'x@ejemplo.test' })).toBeInstanceOf(ResendCorreo);
    await expect(new CorreoNoConfigurado().enviar()).rejects.toMatchObject({ code: 'SERVICIO_NO_DISPONIBLE' });
  });

  it('el enlace de verificación apunta al origen público, sin la ruta interna de la biblioteca', () => {
    expect(enlaceVerificacion('https://mentelyx.org.pe/algo', 'a b')).toBe('https://mentelyx.org.pe/api/v1/auth/correo/verificar?token=a%20b');
  });
});
