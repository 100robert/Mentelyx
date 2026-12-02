/**
 * Política de contraseñas compartida por la API y la web (auditoría OWASP del 02/12/2026, A07).
 * Sigue OWASP ASVS 5.0 (sección V6.2) y NIST SP 800-63B: longitud mínima, lista de contraseñas comunes y palabras del
 * contexto del usuario. No impone mayúsculas, números ni símbolos obligatorios (NIST lo desaconseja) y admite
 * cualquier carácter, frases largas incluidas. La contraseña nunca se registra ni se devuelve.
 */
export const CONTRASENA_MIN = 8;
export const CONTRASENA_MAX = 128;

export type MotivoContrasena = 'CORTA' | 'LARGA' | 'COMUN' | 'REPETITIVA' | 'SECUENCIA' | 'DATOS_PERSONALES';

export const MENSAJE_CONTRASENA: Record<MotivoContrasena, string> = {
  CORTA: `Usa al menos ${CONTRASENA_MIN} caracteres. Una frase de varias palabras es más segura y fácil de recordar.`,
  LARGA: `Usa como máximo ${CONTRASENA_MAX} caracteres.`,
  COMUN: 'Esa contraseña es demasiado común y fácil de adivinar. Elige otra.',
  REPETITIVA: 'La contraseña repite muy pocos caracteres. Elige otra más variada.',
  SECUENCIA: 'La contraseña es una secuencia de teclado o de números. Elige otra.',
  DATOS_PERSONALES: 'La contraseña no puede contener tu correo ni tu nombre.',
};

// Contraseñas y raíces más frecuentes en filtraciones públicas (incluidas variantes en español). Se comparan tras
// quitar mayúsculas y los dígitos o símbolos de los extremos: «Password123!» y «teamo2026» también se rechazan.
const COMUNES = new Set(
  `password passw0rd contraseña contrasena contraseña1 clave miclave secreto secret admin administrador root usuario user
  login welcome bienvenido bienvenida hola holamundo helloworld hello qwerty qwertyuiop asdfgh asdfghjkl zxcvbnm azerty
  iloveyou teamo teamomucho tequiero amor amorcito miamor princesa princess monkey dragon master shadow sunshine
  football futbol baseball soccer superman batman spiderman pokemon naruto starwars letmein trustno1 whatever freedom
  abc abcd abcdef abcdefg abcdefgh abc123 a1b2c3 qazwsx 1q2w3e 1q2w3e4r 1qaz2wsx zaq12wsx 000000 111111 112233 121212
  123123 123321 123456 1234567 12345678 123456789 1234567890 0123456789 654321 666666 696969 7777777 987654321 88888888
  mentelyx estudiante estudiar profesor colegio escuela universidad examen examenes matematica matematicas peru lima
  mexico colombia argentina chile espana españa barcelona realmadrid madrid google facebook instagram tiktok youtube
  computadora computer internet samsung iphone android windows linux charlie michael jennifer jordan maria jose juan
  carlos daniel diego alejandro andrea sofia valentina camila nicolas sebastian familia mama papa jesus diosesamor
  chocolate cookie banana pepito pikachu gatito perrito mariposa estrella corazon angel angelito diablo flores
  qwerty123 password1 password123 iloveyou1 letmein1 welcome1 admin123 contraseña123 clave123`.split(/\s+/).filter(Boolean),
);

const SECUENCIAS = ['0123456789', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiopasdfghjklñzxcvbnm', 'qwertyuiopasdfghjklzxcvbnm', '1qaz2wsx3edc4rfv', 'qazwsxedcrfv'];

const normalizar = (s: string) => s.normalize('NFKC').toLowerCase();
const nucleo = (s: string) => s.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');

function esSecuencia(s: string): boolean {
  const limpio = s.replace(/[^\p{L}\p{N}]/gu, '');
  if (limpio.length < 4) return false;
  return SECUENCIAS.some((base) => {
    const larga = base.repeat(Math.ceil(limpio.length / base.length) + 1);
    const inversa = [...larga].reverse().join('');
    return larga.includes(limpio) || inversa.includes(limpio);
  });
}

/**
 * Evalúa una contraseña nueva (registro o cambio). Devuelve el motivo del rechazo o `null` si es aceptable.
 * `contexto` añade el correo y el nombre del usuario para impedir contraseñas derivadas de ellos.
 */
export function evaluarContrasena(contrasena: string, contexto: { correo?: string; nombre?: string } = {}): MotivoContrasena | null {
  const longitud = [...contrasena].length;
  if (longitud < CONTRASENA_MIN) return 'CORTA';
  if (longitud > CONTRASENA_MAX) return 'LARGA';
  const n = normalizar(contrasena);
  if (COMUNES.has(n) || COMUNES.has(nucleo(n)) || COMUNES.has(n.replace(/[^\p{L}\p{N}]/gu, ''))) return 'COMUN';
  if (new Set(n).size <= 2) return 'REPETITIVA';
  if (esSecuencia(n)) return 'SECUENCIA';
  const palabras = [
    ...(contexto.correo ? [normalizar(contexto.correo), ...normalizar(contexto.correo).split('@')[0]!.split(/[^\p{L}\p{N}]+/u)] : []),
    ...(contexto.nombre ? normalizar(contexto.nombre).split(/\s+/) : []),
  ].filter((p) => p.length >= 3);
  if (palabras.some((p) => n.includes(p))) return 'DATOS_PERSONALES';
  return null;
}
