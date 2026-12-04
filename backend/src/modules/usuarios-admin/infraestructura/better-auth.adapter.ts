import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError } from 'better-auth/api';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { TipoCuenta } from '@mentelyx/contratos';
import type { BdDrizzle } from '../../../shared/bd/conexion';
import { CredencialesInvalidas, RegistroRechazado, type AutenticacionPort, type Cuenta, type SesionActiva, type SesionVigente } from '../dominio/autenticacion.port';
import type { CorreoPort } from '../dominio/correo.port';
import { authAccounts, authRateLimits, authVerifications, userSessions, userTwoFactors, users } from './schema';

export type ConfigAuth = { secret: string; baseURL: string; origenesConfiables?: string[]; produccion: boolean };
/** Enlace público de verificación (lo atiende `GET /api/v1/auth/correo/verificar` a través del frontend). */
export const enlaceVerificacion = (baseURL: string, token: string) => `${new URL(baseURL).origin}/api/v1/auth/correo/verificar?token=${encodeURIComponent(token)}`;

function mensajeVerificacion(nombre: string, enlace: string) {
  const texto = `Hola, ${nombre}:

Confirma que este correo es tuyo para usar Mentelyx:
${enlace}

El enlace vence en una hora. Si no creaste una cuenta, ignora este mensaje.`;
  const seguro = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const html = `<p>Hola, ${seguro(nombre)}:</p><p>Confirma que este correo es tuyo para usar Mentelyx.</p><p><a href="${seguro(enlace)}">Verificar mi correo</a></p><p>El enlace vence en una hora. Si no creaste una cuenta, ignora este mensaje.</p>`;
  return { asunto: 'Verifica tu correo en Mentelyx', texto, html };
}

const SIETE_DIAS = 60 * 60 * 24 * 7;

/**
 * Better Auth con su adaptador Drizzle sobre el mismo esquema (ADR-075; seguridad, sección 3).
 * Sesiones solo en SQL; límite propio de M1 antes de auth.api; Better Auth no rastrea IP; cookies Secure fuera de desarrollo.
 */
export function crearBetterAuth(db: BdDrizzle, config: ConfigAuth, correo: CorreoPort) {
  return betterAuth({
    appName: 'Mentelyx',
    secret: config.secret,
    baseURL: config.baseURL,
    basePath: '/api/v1/auth/biblioteca',
    // trustedOrigins no protege auth.api: la frontera HTTP aplica Origin y token CSRF ligado a sesión.
    trustedOrigins: config.origenesConfiables ?? [],
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: { user: users, session: userSessions, account: authAccounts, verification: authVerifications, rateLimit: authRateLimits, twoFactor: userTwoFactors },
    }),
    emailAndPassword: { enabled: true, autoSignIn: true },
    // ADR-099: el tipo de cuenta lo fija M1 (nunca el cliente); Better Auth solo lo devuelve con la sesión.
    user: { additionalFields: { accountType: { type: 'string', required: false, defaultValue: 'ESTUDIANTE', input: false } } },
    // Verificación de correo (RF-02): solo se envía el enlace; la cuenta queda verificada al consumirlo.
    emailVerification: {
      sendOnSignUp: false,
      autoSignInAfterVerification: false,
      expiresIn: 3600,
      sendVerificationEmail: async ({ user, token }) => {
        await correo.enviar({ para: user.email, ...mensajeVerificacion(user.name, enlaceVerificacion(config.baseURL, token)) });
      },
    },
    // Segundo factor TOTP (ADR-099, nota 5): obligatorio para administrar; el código se confirma antes de activarlo.
    plugins: [twoFactor({ issuer: 'Mentelyx', skipVerificationOnEnable: false })],
    session: { expiresIn: SIETE_DIAS, cookieCache: { enabled: false } },
    rateLimit: { enabled: true, storage: 'database', window: 60, max: 30 },
    advanced: {
      cookiePrefix: 'mentelyx',
      useSecureCookies: config.produccion,
      database: { generateId: 'uuid' },
      ipAddress: { disableIpTracking: true },
    },
    telemetry: { enabled: false },
  });
}

type Auth = ReturnType<typeof crearBetterAuth>;
const tipoDe = (u: { accountType?: unknown }): TipoCuenta => TipoCuenta.safeParse(u.accountType).data ?? 'ESTUDIANTE';

/** Cabeceras de entrada con las cookies que acaba de fijar la biblioteca (misma petición, sesión rotada). */
function conCookies(entrada: Headers, fijadas: Headers): Headers {
  const cookies = new Map((entrada.get('cookie') ?? '').split(';').map((c) => c.trim()).filter(Boolean).map((c) => [c.slice(0, c.indexOf('=')), c] as const));
  for (const sc of fijadas.getSetCookie()) {
    const par = sc.split(';')[0]!.trim();
    cookies.set(par.slice(0, par.indexOf('=')), par);
  }
  const h = new Headers(entrada);
  h.set('cookie', [...cookies.values()].join('; '));
  return h;
}

export class BetterAuthAdapter implements AutenticacionPort {
  constructor(private readonly auth: Auth) {}

  async registrar(datos: { nombre: string; correo: string; contrasena: string }, entrada: Headers) {
    try {
      const { headers, response } = await this.auth.api.signUpEmail({
        body: { name: datos.nombre, email: datos.correo, password: datos.contrasena },
        headers: entrada,
        returnHeaders: true,
      });
      return { usuarioId: response.user.id, cabeceras: headers };
    } catch (e) {
      if (e instanceof APIError) throw new RegistroRechazado();
      throw e;
    }
  }

  async iniciarSesion(datos: { correo: string; contrasena: string }, entrada: Headers) {
    try {
      const { headers, response } = await this.auth.api.signInEmail({
        body: { email: datos.correo, password: datos.contrasena },
        headers: entrada,
        returnHeaders: true,
      });
      // Con segundo factor activo no hay sesión todavía: solo una cookie firmada de corta vida para el código TOTP.
      if ('twoFactorRedirect' in response && response.twoFactorRedirect) return { segundoFactor: true as const, cabeceras: headers };
      return { usuarioId: (response as { user: { id: string } }).user.id, cabeceras: headers };
    } catch (e) {
      if (e instanceof APIError) throw new CredencialesInvalidas();
      throw e;
    }
  }

  async verificarSegundoFactor(codigo: string, entrada: Headers) {
    try {
      // Seis dígitos: código TOTP. Otro formato: uno de los códigos de respaldo (cada uno sirve una sola vez).
      const { headers, response } = /^\d{6}$/.test(codigo)
        ? await this.auth.api.verifyTOTP({ body: { code: codigo }, headers: entrada, returnHeaders: true })
        : await this.auth.api.verifyBackupCode({ body: { code: codigo }, headers: entrada, returnHeaders: true });
      return { usuarioId: response.user.id, cabeceras: headers };
    } catch (e) {
      if (e instanceof APIError) throw new CredencialesInvalidas();
      throw e;
    }
  }

  async iniciarActivacionSegundoFactor(entrada: Headers, contrasena: string) {
    try {
      const r = await this.auth.api.enableTwoFactor({ body: { password: contrasena, method: 'totp' }, headers: entrada });
      if (r.method !== 'totp') throw new Error('segundo_factor_sin_totp');
      return { uriTotp: r.totpURI, codigosRespaldo: r.backupCodes };
    } catch (e) {
      if (e instanceof APIError) throw new CredencialesInvalidas();
      throw e;
    }
  }

  /** Confirma el primer código y cierra TODAS las sesiones: la siguiente se abrirá ya con el segundo factor. */
  async confirmarSegundoFactor(entrada: Headers, codigo: string) {
    let rotadas: Headers;
    try {
      // Al activar el segundo factor, Better Auth reemplaza la sesión: las siguientes llamadas usan la cookie nueva.
      rotadas = (await this.auth.api.verifyTOTP({ body: { code: codigo }, headers: entrada, returnHeaders: true })).headers;
    } catch (e) {
      if (e instanceof APIError) throw new CredencialesInvalidas();
      throw e;
    }
    const vigente = conCookies(entrada, rotadas);
    await this.auth.api.revokeSessions({ headers: vigente });
    const { headers } = await this.auth.api.signOut({ headers: vigente, returnHeaders: true }).catch(() => ({ headers: rotadas }));
    return { cabeceras: headers };
  }

  async enviarVerificacionCorreo(entrada: Headers) {
    const sesion = await this.obtenerSesion(entrada);
    if (!sesion || sesion.correoVerificado) return;
    await this.auth.api.sendVerificationEmail({ body: { email: sesion.correo }, headers: entrada });
  }

  async verificarCorreo(token: string) {
    try {
      await this.auth.api.verifyEmail({ query: { token } });
      return true;
    } catch (e) {
      if (e instanceof APIError) return false;
      throw e;
    }
  }

  async cerrarSesion(entrada: Headers) {
    const { headers } = await this.auth.api.signOut({ headers: entrada, returnHeaders: true });
    return { cabeceras: headers };
  }

  async obtenerSesion(entrada: Headers): Promise<SesionVigente | null> {
    const resultado = await this.auth.api.getSession({ headers: entrada, query: { disableCookieCache: true } });
    if (!resultado) return null;
    return {
      usuarioId: resultado.user.id,
      expiraEn: new Date(resultado.session.expiresAt).toISOString(),
      nombre: resultado.user.name,
      correo: resultado.user.email,
      correoVerificado: resultado.user.emailVerified,
      tipoCuenta: tipoDe(resultado.user),
      mfa: resultado.user.twoFactorEnabled === true,
    };
  }

  async cuenta(entrada: Headers): Promise<Cuenta | null> {
    const r = await this.auth.api.getSession({ headers: entrada, query: { disableCookieCache: true } });
    if (!r) return null;
    return { usuarioId: r.user.id, nombre: r.user.name, correo: r.user.email, correoVerificado: r.user.emailVerified, tipoCuenta: tipoDe(r.user), mfa: r.user.twoFactorEnabled === true, creadaEn: new Date(r.user.createdAt).toISOString() };
  }

  async cambiarNombre(entrada: Headers, nombre: string) {
    await this.auth.api.updateUser({ body: { name: nombre }, headers: entrada });
  }

  async cambiarContrasena(entrada: Headers, actual: string, nueva: string) {
    try {
      const { headers } = await this.auth.api.changePassword({ body: { currentPassword: actual, newPassword: nueva, revokeOtherSessions: true }, headers: entrada, returnHeaders: true });
      return { cabeceras: headers };
    } catch (e) {
      if (e instanceof APIError) throw new CredencialesInvalidas();
      throw e;
    }
  }

  async sesiones(entrada: Headers): Promise<SesionActiva[]> {
    const actual = await this.auth.api.getSession({ headers: entrada, query: { disableCookieCache: true } });
    if (!actual) return [];
    const lista = await this.auth.api.listSessions({ headers: entrada });
    // El token nunca sale del servidor: solo id, fechas y un resumen del navegador.
    return lista
      .filter((s) => new Date(s.expiresAt).getTime() > Date.now())
      .map((s) => ({
        id: s.id,
        creadaEn: new Date(s.createdAt).toISOString(),
        expiraEn: new Date(s.expiresAt).toISOString(),
        actual: s.id === actual.session.id,
        dispositivo: s.userAgent ? resumirAgente(s.userAgent) : null,
      }));
  }

  async revocarSesion(entrada: Headers, sesionId: string) {
    const lista = await this.auth.api.listSessions({ headers: entrada });
    const objetivo = lista.find((s) => s.id === sesionId);
    if (!objetivo) return false;
    await this.auth.api.revokeSession({ body: { token: objetivo.token }, headers: entrada });
    return true;
  }
}

/** Resumen legible del agente de usuario (sin versión exacta): «Chrome en Windows», «Safari en iPhone». */
function resumirAgente(ua: string): string {
  const navegador = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  const sistema = /Windows/.test(ua) ? 'Windows' : /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'otro sistema';
  return `${navegador} en ${sistema}`;
}
