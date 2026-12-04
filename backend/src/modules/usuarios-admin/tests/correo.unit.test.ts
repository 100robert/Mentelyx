import { describe, expect, it } from 'vitest';
import { CorreoConsolaDesarrollo, CorreoNoConfigurado, RESEND_API_URL, ResendCorreo, crearCorreo } from '../infraestructura/correo.adapters';
import { enlaceVerificacion } from '../aplicacion/verificacion-correo.use-cases';
import { EnvioRechazado } from '../dominio/correo.port';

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

  it('clasifica la respuesta de Resend: rechazo definitivo (4xx) o error transitorio que la cola reintenta', async () => {
    const con = (status: number) => (async () => new Response('{}', { status })) as unknown as typeof fetch;
    const resend = (http: typeof fetch) => new ResendCorreo({ apiKey: llave, remitente: 'x@ejemplo.test' }, http);
    for (const definitivo of [400, 403, 422]) {
      const e = await resend(con(definitivo)).enviar(mensaje).catch((x: unknown) => x);
      expect(e).toBeInstanceOf(EnvioRechazado);
      expect((e as EnvioRechazado).codigo).toBe(`RESEND_${definitivo}`);
    }
    for (const transitorio of [408, 409, 429, 500, 503]) {
      await expect(resend(con(transitorio)).enviar(mensaje)).rejects.toMatchObject({ code: 'SERVICIO_NO_DISPONIBLE' });
    }
    const sinRed = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    await expect(resend(sinRed).enviar(mensaje)).rejects.toMatchObject({ code: 'SERVICIO_NO_DISPONIBLE' });
  });

  it('envía la clave de idempotencia de Resend cuando el mensaje la trae', async () => {
    let cabeceras = new Headers();
    const http = (async (_url: string, init: RequestInit) => {
      cabeceras = new Headers(init.headers);
      return new Response('{"id":"x"}', { status: 200 });
    }) as unknown as typeof fetch;
    await new ResendCorreo({ apiKey: llave, remitente: 'x@ejemplo.test' }, http).enviar({ ...mensaje, claveIdempotencia: 'verificacion-correo/a/b' });
    expect(cabeceras.get('idempotency-key')).toBe('verificacion-correo/a/b');
  });

  it('sin llave: consola solo en desarrollo y CI; en staging y producción, no configurado', async () => {
    expect(crearCorreo({ entorno: 'desarrollo' })).toBeInstanceOf(CorreoConsolaDesarrollo);
    expect(crearCorreo({ entorno: 'ci' })).toBeInstanceOf(CorreoConsolaDesarrollo);
    expect(crearCorreo({ entorno: 'produccion' })).toBeInstanceOf(CorreoNoConfigurado);
    expect(crearCorreo({ entorno: 'staging', apiKey: llave })).toBeInstanceOf(CorreoNoConfigurado);
    expect(crearCorreo({ entorno: 'produccion', apiKey: llave, remitente: 'x@ejemplo.test' })).toBeInstanceOf(ResendCorreo);
    await expect(new CorreoNoConfigurado().enviar()).rejects.toMatchObject({ codigo: 'CORREO_NO_CONFIGURADO' });
  });

  it('el enlace de verificación apunta al origen público, sin la ruta interna de la biblioteca', () => {
    expect(enlaceVerificacion('https://mentelyx.org.pe/algo', 'a b')).toBe('https://mentelyx.org.pe/api/v1/auth/correo/verificar?token=a%20b');
  });
});
