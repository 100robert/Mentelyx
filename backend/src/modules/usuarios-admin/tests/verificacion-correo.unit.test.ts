import { describe, expect, it } from 'vitest';
import { enlaceVerificacion, mensajeVerificacion } from '../aplicacion/verificacion-correo.use-cases';
import { evaluarEnlace, FORMATO_TOKEN, generarToken, hashToken, MAX_ENVIOS_POR_DIA, reenvioPermitido, VIGENCIA_ENLACE_MS } from '../dominio/verificacion-correo';

/** Reglas puras de la verificación del correo (seguridad, sección 3.3; ADR-096). */
const t0 = new Date('2026-12-04T15:00:00.000Z');
const mas = (ms: number) => new Date(t0.getTime() + ms);
const MIN = 60_000;
const HORA = 60 * MIN;

describe('M1 · verificación del correo: reglas', () => {
  it('token: 256 bits en base64url, distinto cada vez; solo se guarda su SHA-256', async () => {
    const a = generarToken();
    const b = generarToken();
    expect(a).toMatch(FORMATO_TOKEN);
    expect(a).not.toBe(b);
    const h = await hashToken(a);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashToken(a)).toBe(h);
    expect(await hashToken(b)).not.toBe(h);
  });

  it('reenvíos: uno por minuto y cinco cada 24 h, con los segundos que faltan', () => {
    expect(reenvioPermitido([], t0)).toEqual({ permitido: true });
    expect(reenvioPermitido([mas(-30_000)], t0)).toEqual({ permitido: false, reintentarEnSegundos: 30 });
    expect(reenvioPermitido([mas(-MIN)], t0)).toEqual({ permitido: true });
    const cinco = [1, 2, 3, 4, 5].map((h) => mas(-h * HORA));
    expect(MAX_ENVIOS_POR_DIA).toBe(5);
    // Se libera el cupo cuando la más antigua (hace 5 h) cumpla 24 h: dentro de 19 h.
    expect(reenvioPermitido(cinco, t0)).toEqual({ permitido: false, reintentarEnSegundos: 19 * 3600 });
    // Las de hace más de 24 h no cuentan.
    expect(reenvioPermitido([...cinco.slice(1), mas(-25 * HORA)], t0)).toEqual({ permitido: true });
  });

  it('enlace: solo un aviso ENVIADO, vigente y del correo actual de la cuenta verifica', () => {
    const aviso = { estado: 'ENVIADO' as const, venceEn: mas(VIGENCIA_ENLACE_MS), correo: 'Ana@Ejemplo.test' };
    const cuenta = { correo: 'ana@ejemplo.test', verificado: false };
    expect(evaluarEnlace(aviso, cuenta, t0)).toBe('verificado');
    expect(evaluarEnlace(aviso, cuenta, mas(VIGENCIA_ENLACE_MS))).toBe('enlace-vencido');
    for (const estado of ['PENDIENTE', 'USADO', 'INVALIDADO', 'FALLIDO'] as const) expect(evaluarEnlace({ ...aviso, estado }, cuenta, t0)).toBe('enlace-invalido');
    expect(evaluarEnlace(aviso, { ...cuenta, correo: 'otra@ejemplo.test' }, t0)).toBe('enlace-invalido');
    expect(evaluarEnlace(null, cuenta, t0)).toBe('enlace-invalido');
    expect(evaluarEnlace({ ...aviso, venceEn: null }, cuenta, t0)).toBe('enlace-invalido');
  });

  it('el mensaje escapa el nombre en HTML y avisa del uso único y las 24 h', () => {
    const m = mensajeVerificacion('<b>Ana</b>', enlaceVerificacion('https://mentelyx.ejemplo.test/x', 'tok'));
    expect(m.html).toContain('&#60;b&#62;Ana&#60;/b&#62;');
    expect(m.html).not.toContain('<b>Ana');
    expect(m.texto).toContain('https://mentelyx.ejemplo.test/api/v1/auth/correo/verificar?token=tok');
    expect(m.texto).toMatch(/una sola vez.*24 horas/s);
  });
});
