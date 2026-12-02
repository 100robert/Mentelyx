import { describe, expect, it } from 'vitest';
import { DatosPerfilAcademico, NIVELES_EDUCATIVOS, NOMBRE_NIVEL, PerfilAcademico } from '../src/perfil-academico';

// Perfil académico (RF-100, ADR-095, 02/12/2026): cuatro niveles, condición declarada y sin fecha de nacimiento.
describe('Perfil académico', () => {
  it('admite exactamente los cuatro niveles de la documentación, con nombre visible', () => {
    expect(NIVELES_EDUCATIVOS).toEqual(['PRIMARIA', 'SECUNDARIA', 'PREUNIVERSITARIO', 'UNIVERSITARIO']);
    for (const n of NIVELES_EDUCATIVOS) expect(NOMBRE_NIVEL[n]).toMatch(/^\p{Lu}/u);
  });

  it.each([
    [{ nivelEducativo: 'SECUNDARIA', condicionEdad: 'MENOR' }, true],
    [{ nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' }, true],
    [{ nivelEducativo: 'POSGRADO', condicionEdad: 'ADULTO' }, false],
    [{ nivelEducativo: 'secundaria', condicionEdad: 'MENOR' }, false],
    [{ nivelEducativo: 'PRIMARIA' }, false],
    [{ nivelEducativo: 'PRIMARIA', condicionEdad: 'MENOR', fechaNacimiento: '2015-01-01' }, false],
  ])('valida %j → %s', (datos, valido) => {
    expect(DatosPerfilAcademico.safeParse(datos).success).toBe(valido);
  });

  it('la respuesta no tiene campos de fecha ni de edad exacta', () => {
    expect(Object.keys(PerfilAcademico.shape).sort()).toEqual(['actualizadoEn', 'condicionEdad', 'fuente', 'nivelEducativo', 'verificada']);
  });
});
