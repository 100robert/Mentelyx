import { NIVELES_EDUCATIVOS } from '@mentelyx/contratos';
import { describe, expect, it } from 'vitest';
import { EXPERIENCIAS, RESUMENES, recomendadasPara } from '../catalogo';

const claves = (nivel: Parameters<typeof recomendadasPara>[0]) => recomendadasPara(nivel).map((e) => e.clave);

describe('experiencias recomendadas por nivel educativo', () => {
  it('cada experiencia declara al menos un nivel válido', () => {
    for (const e of EXPERIENCIAS) {
      expect(e.niveles.length).toBeGreaterThan(0);
      for (const n of e.niveles) expect(NIVELES_EDUCATIVOS).toContain(n);
    }
  });
  it('Primaria no recibe cálculo y Universitario no recibe la galería escolar', () => {
    expect(claves('PRIMARIA')).not.toContain('derivadas');
    expect(claves('PRIMARIA')).not.toContain('documento');
    expect(claves('UNIVERSITARIO')).not.toContain('galeria');
    expect(claves('UNIVERSITARIO')).toContain('derivadas');
  });
  it('cada nivel tiene al menos una recomendación', () => {
    for (const n of NIVELES_EDUCATIVOS) expect(recomendadasPara(n).length).toBeGreaterThan(0);
  });
  it('sin perfil académico se recomiendan todas (el nivel orienta, no restringe)', () => {
    expect(recomendadasPara(null)).toEqual(RESUMENES);
    expect(recomendadasPara(undefined)).toEqual(RESUMENES);
  });
});
