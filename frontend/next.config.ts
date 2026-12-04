import type { NextConfig } from 'next';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

/**
 * Next.js híbrido en Workers mediante OpenNext (ADR-074). Next.js no contiene reglas de negocio: consume la API Hono
 * por el service binding `API` (ruta /api/v1/*). Cabeceras de seguridad comunes a todas las respuestas.
 */

/**
 * Content-Security-Policy (auditoría OWASP del 02/12/2026, A02). Todo se sirve desde el propio origen: tipografías
 * autoalojadas por next/font, imágenes y modelos en /public, worker y WASM de pdf.js en /pdfjs, API en /api/v1.
 * `script-src` mantiene 'unsafe-inline' porque Next.js inserta scripts en línea en páginas estáticas (SSG/ISR) y un
 * nonce exigiría renderizar cada página en el servidor; el resto de directivas sí bloquea la carga de código ajeno,
 * plugins, cambios de <base>, envíos de formularios a otros sitios, incrustar la web en otra y conexiones externas.
 * 'unsafe-eval' y ws: solo en `next dev` (recarga en caliente).
 */
const desarrollo = process.env.NODE_ENV === 'development';
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${desarrollo ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${desarrollo ? ' ws: wss:' : ''}`,
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/**
 * CSP de la compra de planes (/configuracion/plan): la única página que carga código de terceros, Culqi Checkout
 * Custom (formulario de tarjeta, tokenización y 3DS en dominios de Culqi). El resto del sitio conserva la CSP estricta.
 */
const CULQI = 'https://*.culqi.com';
const CSP_PAGOS = CSP.replace("script-src 'self'", `script-src 'self' ${CULQI}`)
  .replace("style-src 'self'", `style-src 'self' ${CULQI}`)
  .replace("img-src 'self'", `img-src 'self' ${CULQI}`)
  .replace("font-src 'self'", `font-src 'self' ${CULQI}`)
  .replace("connect-src 'self'", `connect-src 'self' ${CULQI}`)
  .concat(`; frame-src ${CULQI}`);

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // `next dev` 16.4 genera un AGENTS.md propio al detectar agentes de IA; las instrucciones del proyecto viven en la raíz.
  agentRules: false,
  transpilePackages: ['@mentelyx/contratos'],
  images: { unoptimized: true },
  // Alias fáciles de recordar hacia las rutas reales de la aplicación.
  async redirects() {
    return [
      { source: '/dashboard', destination: '/inicio', permanent: false },
      { source: '/login', destination: '/auth/ingresar', permanent: false },
      { source: '/registro', destination: '/auth/registro', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: '/:ruta*',
        headers: [
          { key: 'Content-Security-Policy', value: CSP },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
      // Va después de la regla general: para la misma cabecera, Next.js aplica la última regla que coincide.
      { source: '/configuracion/plan', headers: [{ key: 'Content-Security-Policy', value: CSP_PAGOS }] },
      // El enlace del correo lleva el token en la URL: sin Referer (seguridad, sección 3.3), más estricto que la regla general.
      { source: '/api/v1/auth/correo/verificar', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
    ];
  },
};

export default config;

// Enlaces de Cloudflare (service binding `API`, R2) también en `next dev` (documentación de OpenNext).
if (process.env.NODE_ENV === 'development') void initOpenNextCloudflareForDev();
