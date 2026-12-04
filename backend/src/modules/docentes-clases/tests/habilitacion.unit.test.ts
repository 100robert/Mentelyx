import { describe, expect, it } from 'vitest';
import { comprobarCredencial, comprobarIdentidad, detectarTipoArchivo, evaluarAutorizacion, nombresCoinciden, validarArchivo } from '../dominio/habilitacion';
import { esElegible } from '../aplicacion/habilitacion.use-cases';

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0]);

const identidadBase = {
  tipoDocumento: 'DNI' as const,
  numeroDocumento: '12345678',
  nombreEnDocumento: 'Ana María Quispe Rojas',
  nombreCuenta: 'Ana Quispe',
  correoVerificado: true,
  documentoEnOtraCuenta: false,
  archivoEnOtraCuenta: false,
  rechazosPrevios: 0,
};
const resultado = (cs: { codigo: string; resultado: string }[], codigo: string) => cs.find((c) => c.codigo === codigo)?.resultado;

describe('M4: archivos de habilitación', () => {
  it('reconoce el tipo por la firma, no por el nombre ni por lo que declara el navegador', () => {
    expect(detectarTipoArchivo(PDF)).toBe('application/pdf');
    expect(detectarTipoArchivo(PNG)).toBe('image/png');
    expect(detectarTipoArchivo(JPG)).toBe('image/jpeg');
    expect(detectarTipoArchivo(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull();
  });

  it('rechaza archivos vacíos, demasiado grandes o de otro tipo', () => {
    expect(validarArchivo({ bytes: new Uint8Array(0) })).toMatchObject({ codigo: 'TIPO_ARCHIVO_NO_PERMITIDO' });
    expect(validarArchivo({ bytes: new TextEncoder().encode('MZ ejecutable') })).toMatchObject({ codigo: 'TIPO_ARCHIVO_NO_PERMITIDO' });
    const grande = new Uint8Array(10_000_001);
    grande.set(PDF);
    expect(validarArchivo({ bytes: grande })).toMatchObject({ codigo: 'ARCHIVO_DEMASIADO_GRANDE' });
    expect(validarArchivo({ bytes: PDF })).toEqual({ tipo: 'application/pdf' });
  });
});

describe('M4: comprobación de identidad', () => {
  it('compara nombres sin tildes ni mayúsculas y exige dos palabras en común', () => {
    expect(nombresCoinciden('Ana Quispe', 'ANA MARIA QUISPE ROJAS')).toBe(true);
    expect(nombresCoinciden('José Pérez', 'Jose Perez Gutierrez')).toBe(true);
    expect(nombresCoinciden('Ana Quispe', 'Ana Torres')).toBe(false);
    expect(nombresCoinciden('Madonna', 'MADONNA')).toBe(true);
  });

  it('sin alertas: prioridad normal, pero la autenticidad queda NO_VERIFICABLE (la revisa una persona)', () => {
    const r = comprobarIdentidad(identidadBase);
    expect(r.prioridad).toBe('NORMAL');
    expect(resultado(r.comprobaciones, 'AUTENTICIDAD_DOCUMENTO')).toBe('NO_VERIFICABLE');
    expect(r.comprobaciones.filter((c) => c.resultado === 'ALERTA')).toHaveLength(0);
  });

  it('documento repetido en otra cuenta, nombre distinto, formato imposible o rechazos repetidos: prioridad alta', () => {
    for (const cambio of [{ documentoEnOtraCuenta: true }, { archivoEnOtraCuenta: true }, { nombreEnDocumento: 'Pedro Gómez' }, { numeroDocumento: '1234' }, { rechazosPrevios: 2 }]) {
      expect(comprobarIdentidad({ ...identidadBase, ...cambio }).prioridad).toBe('ALTA');
    }
  });

  it('el correo sin verificar no es una alerta: queda pendiente', () => {
    const r = comprobarIdentidad({ ...identidadBase, correoVerificado: false });
    expect(resultado(r.comprobaciones, 'CORREO_VERIFICADO')).toBe('PENDIENTE');
    expect(r.prioridad).toBe('NORMAL');
  });

  it('la credencial siempre queda NO_VERIFICABLE y avisa si la identidad no está aprobada', () => {
    const r = comprobarCredencial({ archivoEnOtraCuenta: false, identidad: 'PENDIENTE' });
    expect(resultado(r.comprobaciones, 'AUTENTICIDAD_CREDENCIAL')).toBe('NO_VERIFICABLE');
    expect(resultado(r.comprobaciones, 'IDENTIDAD')).toBe('PENDIENTE');
  });
});

describe('M4: autorización para enseñar', () => {
  const base = { identidad: 'APROBADA' as const, correoVerificado: true, adulto: true, atenderaMenores: false, terminosAceptados: true };

  it('se aprueba automáticamente cuando todas las condiciones son verificables', () => {
    expect(evaluarAutorizacion(base)).toMatchObject({ estado: 'APROBADA', esperando: null });
  });

  it('espera el correo y luego la identidad, sin entrar a la cola humana', () => {
    expect(evaluarAutorizacion({ ...base, correoVerificado: false, identidad: 'PENDIENTE' })).toMatchObject({ estado: 'PENDIENTE', esperando: 'CORREO' });
    expect(evaluarAutorizacion({ ...base, identidad: 'PENDIENTE' })).toMatchObject({ estado: 'PENDIENTE', esperando: 'IDENTIDAD' });
    expect(evaluarAutorizacion({ ...base, identidad: 'RECHAZADA' })).toMatchObject({ estado: 'PENDIENTE', esperando: 'IDENTIDAD' });
  });

  it('atender a menores exige revisión humana aunque todo lo demás esté verificado', () => {
    expect(evaluarAutorizacion({ ...base, atenderaMenores: true })).toMatchObject({ estado: 'PENDIENTE', esperando: 'REVISION' });
  });

  it('un menor de edad o sin aceptar las condiciones queda rechazado', () => {
    expect(evaluarAutorizacion({ ...base, adulto: false }).estado).toBe('RECHAZADA');
    expect(evaluarAutorizacion({ ...base, terminosAceptados: false }).estado).toBe('RECHAZADA');
  });
});

describe('M4: elegibilidad (API 2.4)', () => {
  it('Docente o Estudiante universitario mayor de edad; nadie más', () => {
    expect(esElegible({ tipoCuenta: 'DOCENTE', nivelEducativo: null, condicionEdad: 'ADULTO' })).toBe(true);
    expect(esElegible({ tipoCuenta: 'ESTUDIANTE', nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'ADULTO' })).toBe(true);
    expect(esElegible({ tipoCuenta: 'ESTUDIANTE', nivelEducativo: 'UNIVERSITARIO', condicionEdad: 'MENOR' })).toBe(false);
    expect(esElegible({ tipoCuenta: 'ESTUDIANTE', nivelEducativo: 'SECUNDARIA', condicionEdad: 'ADULTO' })).toBe(false);
    expect(esElegible({ tipoCuenta: 'SUPERADMIN', nivelEducativo: null, condicionEdad: null })).toBe(false);
  });
});
