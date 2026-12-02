import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { describe, expect, it } from 'vitest';
import { ganchoValidacion, manejarErrores } from '../http';

// Regresión (auditoría OWASP del 02/12/2026, A10): un cuerpo JSON malformado o con Content-Type inesperado
// respondía 500 ERROR_INTERNO porque la excepción HTTP de Hono no se traducía. Debe ser 400 ENTRADA_INVALIDA.
const crear = () => {
  const app = new OpenAPIHono({ defaultHook: ganchoValidacion });
  const ruta = createRoute({
    method: 'post',
    path: '/recurso',
    request: { body: { content: { 'application/json': { schema: z.strictObject({ nombre: z.string() }) } }, required: true } },
    responses: { 201: { description: 'Creado' } },
  });
  app.openapi(ruta, (c) => c.json({ ok: true }, 201) as never);
  app.onError(manejarErrores);
  return app;
};
const pedir = (cuerpo: string, tipo = 'application/json') =>
  crear().request('/recurso', { method: 'POST', headers: { 'content-type': tipo }, body: cuerpo });

describe('Errores de entrada en la frontera HTTP', () => {
  it('JSON malformado → 400 ENTRADA_INVALIDA sin detalles internos', async () => {
    const r = await pedir('{"nombre":');
    expect(r.status).toBe(400);
    const cuerpo = await r.json() as { ok: boolean; error: { code: string; message: string } };
    expect(cuerpo).toMatchObject({ ok: false, error: { code: 'ENTRADA_INVALIDA' } });
    expect(JSON.stringify(cuerpo)).not.toMatch(/stack|node_modules|Malformed|SyntaxError/i);
  });

  it('Content-Type inesperado → 4xx, nunca 500', async () => {
    const r = await pedir('nombre=x', 'application/x-www-form-urlencoded');
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(r.status).toBeLessThan(500);
  });

  it('un cuerpo válido sigue funcionando', async () => {
    const r = await pedir(JSON.stringify({ nombre: 'x' }));
    expect(r.status).toBe(201);
  });
});
