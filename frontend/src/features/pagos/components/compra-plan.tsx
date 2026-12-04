'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Compra, ConfiguracionPagos, ProductoComprable } from '@mentelyx/contratos';
import { Icono } from '@/components/ui/iconos';
import { apiCliente, ErrorApi, mensajeDeError, nuevaClave } from '@/lib/api-cliente';

/**
 * Compra de un plan con Culqi Checkout Custom (ADR-082). La tarjeta se escribe en el formulario de Culqi y se convierte
 * en un token en el navegador: Mentelyx nunca recibe el número ni el CVV. Al backend solo viaja el plan elegido y el
 * token; el precio lo fija M5 y el plan se activa únicamente después de que el servidor verifica el cargo con Culqi.
 */

type CulqiInstancia = {
  open: () => void;
  close: () => void;
  culqi: () => void;
  token?: { id: string } | null;
  error?: { user_message?: string; merchant_message?: string } | null;
};
declare global {
  interface Window {
    CulqiCheckout?: new (llave: string, config: unknown) => CulqiInstancia;
  }
}

const SCRIPT_CULQI = 'https://js.culqi.com/checkout-js';
const NOMBRE: Record<ProductoComprable, string> = { EST_ESTANDAR: 'Estándar', EST_PLUS: 'Plus', EST_PREMIUM: 'Premium' };
const soles = (centimos: number) => `S/ ${(centimos / 100).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = (iso: string) => new Date(`${iso}T12:00:00-05:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Lima' });

function cargarCulqi(): Promise<void> {
  if (window.CulqiCheckout) return Promise.resolve();
  return new Promise((resolver, rechazar) => {
    const previo = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_CULQI}"]`);
    const s = previo ?? Object.assign(document.createElement('script'), { src: SCRIPT_CULQI, async: true });
    s.addEventListener('load', () => resolver(), { once: true });
    s.addEventListener('error', () => rechazar(new Error('culqi')), { once: true });
    if (!previo) document.head.appendChild(s);
  });
}

type Estado = { tipo: 'inicial' } | { tipo: 'procesando'; producto: ProductoComprable } | { tipo: 'resultado'; compra: Compra } | { tipo: 'error'; mensaje: string };

/**
 * Tarjetas oficiales de prueba de Culqi (solo entorno de integración; documentación de Culqi «Tarjetas de prueba»).
 * Comprobadas el 03–04/12/2026: la primera aprueba el cargo; la segunda lo rechaza por fondos insuficientes.
 */
const TARJETAS_PRUEBA = [
  { resultado: 'Pago aprobado', numero: '4111 1111 1111 1111', vence: '09/30', cvv: '123' },
  { resultado: 'Pago rechazado (fondos insuficientes)', numero: '4000 0400 0000 0008', vence: '03/30', cvv: '295' },
] as const;

export function CompraPlan({ configuracion, correo, planActual, planElegido }: { configuracion: ConfiguracionPagos; correo: string; planActual: string; planElegido?: ProductoComprable }) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'inicial' });
  const aviso = useRef<HTMLDivElement>(null);
  const tienePlanDePago = planActual !== 'EST_GRATUITO';

  useEffect(() => {
    if (estado.tipo === 'resultado' || estado.tipo === 'error') aviso.current?.focus();
  }, [estado]);

  /** Envía el token al backend. La Idempotency-Key se fija por token: un reintento nunca crea un segundo cargo. */
  const enviar = useCallback(async (producto: ProductoComprable, token: string) => {
    setEstado({ tipo: 'procesando', producto });
    const clave = nuevaClave();
    try {
      let compra = await apiCliente<Compra>('/pagos/compras', { metodo: 'POST', clave, cuerpo: { producto, token } });
      // Sin confirmación inmediata: se consulta el estado unos segundos (el webhook de Culqi la concilia).
      for (let i = 0; compra.estado === 'PENDIENTE' && i < 5; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        compra = await apiCliente<Compra>(`/pagos/compras/${compra.id}`);
      }
      setEstado({ tipo: 'resultado', compra });
    } catch (e) {
      const motivo = e instanceof ErrorApi ? e.details?.motivo : undefined;
      setEstado({ tipo: 'error', mensaje: motivo === 'PLAN_DE_PAGO_VIGENTE' ? 'Ya tienes un plan de pago vigente en este periodo.' : mensajeDeError(e) });
    }
  }, []);

  async function abrir(producto: ProductoComprable, montoCentimos: number) {
    if (!configuracion.llavePublica) return;
    try {
      await cargarCulqi();
    } catch {
      setEstado({ tipo: 'error', mensaje: 'No se pudo cargar el formulario de pago. Revisa tu conexión e inténtalo de nuevo.' });
      return;
    }
    const Checkout = window.CulqiCheckout;
    if (!Checkout) {
      setEstado({ tipo: 'error', mensaje: 'No se pudo cargar el formulario de pago.' });
      return;
    }
    const instancia = new Checkout(configuracion.llavePublica, {
      settings: { title: 'Mentelyx', currency: 'PEN', amount: montoCentimos },
      client: { email: correo },
      options: {
        lang: 'auto',
        installments: false,
        modal: true,
        paymentMethods: { tarjeta: true, yape: false, billetera: false, bancaMovil: false, agente: false, cuotealo: false },
        paymentMethodsSort: ['tarjeta'],
      },
      appearance: { theme: 'default', hiddenCulqiLogo: false, hiddenBannerContent: false, hiddenBanner: false, hiddenToolBarAmount: false, menuType: 'sidebar', buttonCardPayText: 'Pagar', defaultStyle: { bannerColor: '#0A1F44', buttonBackground: '#84CC16', menuColor: '#0A1F44', linksColor: '#0A1F44', buttonTextColor: '#0A1F44', priceColor: '#0A1F44' } },
    });
    instancia.culqi = () => {
      const token = instancia.token?.id;
      if (token) {
        instancia.close();
        void enviar(producto, token);
      } else if (instancia.error) {
        setEstado({ tipo: 'error', mensaje: instancia.error.user_message ?? 'No se pudo validar la tarjeta.' });
      }
    };
    instancia.open();
  }

  const procesando = estado.tipo === 'procesando';
  return (
    <div className="compra-plan">
      <p className="mensaje mensaje-info" role="note">
        <Icono nombre="info" />
        <span>
          <strong>Modo de prueba.</strong> Los pagos se procesan en el entorno de pruebas de Culqi: no se cobra dinero real. Usa solo tarjetas de prueba.
        </span>
      </p>
      {configuracion.modo === 'test' && (
        <details className="compra-plan-prueba">
          <summary>Tarjetas de prueba</summary>
          <table className="tabla">
            <caption className="visually-hidden">Tarjetas de prueba de Culqi</caption>
            <thead>
              <tr>
                <th scope="col">Resultado</th>
                <th scope="col">Número</th>
                <th scope="col">Vence</th>
                <th scope="col">CVV</th>
              </tr>
            </thead>
            <tbody>
              {TARJETAS_PRUEBA.map((t) => (
                <tr key={t.numero}>
                  <th scope="row">{t.resultado}</th>
                  <td className="num">{t.numero}</td>
                  <td className="num">{t.vence}</td>
                  <td className="num">{t.cvv}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="suave">Estas tarjetas solo funcionan en el entorno de pruebas de Culqi.</p>
        </details>
      )}

      {estado.tipo === 'resultado' && (
        <div ref={aviso} tabIndex={-1} className={`mensaje ${estado.compra.estado === 'PAGADA' ? 'mensaje-exito' : estado.compra.estado === 'PENDIENTE' ? 'mensaje-info' : 'mensaje-error'}`} role="status">
          <Icono nombre={estado.compra.estado === 'PAGADA' ? 'listo' : 'aviso'} />
          <span>
            {estado.compra.estado === 'PAGADA' && estado.compra.periodo
              ? `Listo: tu plan ${NOMBRE[estado.compra.producto]} está activo hasta el ${fecha(estado.compra.periodo.fin)}.`
              : estado.compra.estado === 'PENDIENTE'
                ? 'Estamos esperando la confirmación del pago. Tu plan se activará en cuanto Culqi lo confirme; no vuelvas a pagar.'
                : (estado.compra.mensaje ?? 'El pago no se completó. No se realizó ningún cobro.')}
          </span>
        </div>
      )}
      {estado.tipo === 'error' && (
        <div ref={aviso} tabIndex={-1} className="mensaje mensaje-error" role="alert">
          <Icono nombre="aviso" />
          <span>{estado.mensaje}</span>
        </div>
      )}

      {tienePlanDePago || (estado.tipo === 'resultado' && estado.compra.estado === 'PAGADA') ? (
        <p>Tu plan de pago está vigente. Podrás renovarlo o cambiarlo cuando termine el periodo.</p>
      ) : (
        <ul className="compra-plan-lista">
          {configuracion.planes.map((p) => (
            <li key={p.producto} className="compra-plan-opcion" data-elegido={p.producto === planElegido || undefined}>
              <div>
                <h3>{NOMBRE[p.producto]}</h3>
                <p>
                  <span className="precio">{soles(p.montoCentimos)}</span> <span className="suave">al mes</span>
                </p>
              </div>
              <button type="button" className="boton boton-primario" disabled={procesando} aria-busy={procesando && estado.producto === p.producto} onClick={() => void abrir(p.producto, p.montoCentimos)}>
                {procesando && estado.producto === p.producto ? 'Confirmando el pago…' : `Elegir ${NOMBRE[p.producto]}`}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
