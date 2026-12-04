import { afterEach, describe, expect, it, vi } from 'vitest';
import { calcularRetryAfterSql, LIMITE_CONSULTAS_POR_MINUTO, RedisLimiteTasa } from '../infraestructura/limite-tasa.adapters';

const crearRespaldo = () => ({
  consumir: vi.fn(async () => ({ permitido: true as const })),
});

const respuestaRedis = (contador: number) => new Response(JSON.stringify({ result: contador }), { status: 200 });

describe('límite de tasa Redis', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('envía INCR+PEXPIRE atómicos con TTL 60 s y timeout de 200 ms, y permite seis consultas', async () => {
    const respaldo = crearRespaldo();
    const fecha = new Date('2026-12-03T20:00:15.000Z');
    let contador = 0;
    let cuerpo = '';
    let url = '';
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(new AbortController().signal);
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      url = String(input);
      cuerpo = String(init?.body);
      return respuestaRedis(++contador);
    });
    const limite = new RedisLimiteTasa(
      { url: 'https://redis.example/', token: 'test-token', entorno: 'test', secreto: 'test-secret' },
      respaldo,
    );

    const resultados = await Promise.all(
      Array.from({ length: 7 }, () => limite.consumir('actor-sintetico', fecha)),
    );

    expect(resultados.filter((r) => r.permitido)).toHaveLength(LIMITE_CONSULTAS_POR_MINUTO);
    expect(resultados.filter((r) => !r.permitido)).toEqual([{ permitido: false, reintentarEnSeg: 45 }]);
    expect(url).toBe('https://redis.example');
    const comandos = JSON.parse(cuerpo) as string[];
    expect(comandos).toHaveLength(5);
    expect(comandos[0]).toBe('EVAL');
    expect(comandos[1]).toContain("redis.call('INCR'");
    expect(comandos[1]).toContain("redis.call('PEXPIRE'");
    expect(comandos[2]).toBe('1');
    expect(comandos[3]).not.toContain('actor-sintetico');
    expect(comandos[4]).toBe('60000');
    expect(timeout).toHaveBeenCalledWith(200);
    expect(respaldo.consumir).not.toHaveBeenCalled();
  });

  it('mantiene el límite bajo concurrencia y usa SQL ante una respuesta incompleta', async () => {
    const respaldo = crearRespaldo();
    let contador = 0;
    vi.stubGlobal('fetch', async () => respuestaRedis(++contador));
    const limite = new RedisLimiteTasa(
      { url: 'https://redis.example', token: 'test-token', entorno: 'test', secreto: 'test-secret' },
      respaldo,
    );
    const fecha = new Date('2026-12-03T20:00:00.000Z');
    const concurrentes = await Promise.all(
      Array.from({ length: 12 }, () => limite.consumir('actor-concurrente', fecha)),
    );
    expect(concurrentes.filter((r) => r.permitido)).toHaveLength(6);
    expect(concurrentes.filter((r) => !r.permitido)).toHaveLength(6);

    vi.stubGlobal('fetch', async () => new Response(JSON.stringify([]), { status: 200 }));
    await expect(limite.consumir('otro-actor', fecha)).resolves.toEqual({ permitido: true });
    expect(respaldo.consumir).toHaveBeenCalledTimes(1);
  });

  it('degrada a SQL cuando Redis cae y vuelve a usar Redis al recuperarse', async () => {
    const respaldo = crearRespaldo();
    let llamadasRedis = 0;
    vi.stubGlobal('fetch', async () => {
      llamadasRedis++;
      if (llamadasRedis === 1) throw new Error('Redis no disponible');
      return respuestaRedis(1);
    });
    const limite = new RedisLimiteTasa(
      { url: 'https://redis.example', token: 'test-token', entorno: 'test', secreto: 'test-secret' },
      respaldo,
    );
    const inicio = new Date('2026-12-03T20:00:00.000Z');

    await expect(limite.consumir('actor', inicio)).resolves.toEqual({ permitido: true });
    expect(respaldo.consumir).toHaveBeenCalledTimes(1);
    await expect(limite.consumir('actor', new Date(inicio.getTime() + 1_000))).resolves.toEqual({ permitido: true });
    expect(llamadasRedis).toBe(2);
    expect(respaldo.consumir).toHaveBeenCalledTimes(1);
  });

  it('acota Retry-After SQL a 60 s cuando la fila es posterior al reloj de admisión', () => {
    const ahora = new Date('2026-12-03T20:00:00.000Z');
    expect(calcularRetryAfterSql('2026-12-03T20:00:00.150Z', ahora)).toBe(60);
    expect(calcularRetryAfterSql('2026-12-03T19:59:01.000Z', ahora)).toBe(1);
  });
});
