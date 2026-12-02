import { describe, expect, it } from 'vitest';
import { evaluarContrasena } from '../src/contrasena';

// Regresión de la auditoría OWASP del 02/12/2026 (A07): el registro aceptaba «12345678» y «password».
describe('Política de contraseñas (ASVS V6.2)', () => {
  it.each([
    ['1234567', 'CORTA'],
    ['12345678', 'COMUN'],
    ['password', 'COMUN'],
    ['Password123!', 'COMUN'],
    ['contraseña2026', 'COMUN'],
    ['TeAmO2026', 'COMUN'],
    ['aaaaaaaaaaaa', 'REPETITIVA'],
    ['abababababab', 'REPETITIVA'],
    ['qwertyuiopas', 'SECUENCIA'],
    ['98765432', 'SECUENCIA'],
    ['x'.repeat(129), 'LARGA'],
  ])('rechaza %s (%s)', (contrasena, motivo) => {
    expect(evaluarContrasena(contrasena)).toBe(motivo);
  });

  it('rechaza contraseñas que contienen el correo o el nombre', () => {
    expect(evaluarContrasena('rosario-2026!', { correo: 'rosario.quispe@example.test' })).toBe('DATOS_PERSONALES');
    expect(evaluarContrasena('mi-Quispe-segura', { nombre: 'Rosario Quispe' })).toBe('DATOS_PERSONALES');
  });

  it.each(['Clave-sintetica-2026', 'clave-ficticia-123', 'tres perros azules saltan', 'Sondeo-Ficticio-2026', 'ñandú-y-cóndor-vuelan'])(
    'acepta una contraseña legítima: %s',
    (contrasena) => {
      expect(evaluarContrasena(contrasena, { correo: 'estudiante@example.test', nombre: 'Estudiante Humo' })).toBeNull();
    },
  );
});
