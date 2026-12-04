import type { BdDrizzle } from '../../shared/bd/conexion';
import { relojSistema, type Reloj } from '../../shared/fechas';
import type { ResolverActor } from '../../shared/sesion';
import type { ModoPagos } from '@mentelyx/contratos';
import {
  crearComprarPlan,
  crearConciliarEventoPago,
  crearConsultarCompra,
  crearConsultarConfiguracionPagos,
} from './aplicacion/compras-plan.use-cases';
import { crearConfirmarRecurso } from './aplicacion/confirmar-recurso.use-case';
import { crearConsultarDerechos } from './aplicacion/consultar-entitlements.use-case';
import { crearIniciarRecursosDelPeriodo } from './aplicacion/iniciar-recursos-del-periodo.use-case';
import { crearLiberarRecurso } from './aplicacion/liberar-recurso.use-case';
import { crearReintegrarRecurso } from './aplicacion/reintegrar-recurso.use-case';
import { crearReservarRecurso } from './aplicacion/reservar-recurso.use-case';
import type { CompradorSesion, PasarelaPagosPort } from './dominio/pasarela-pagos.port';
import type { ModuloOrigen } from './dominio/recurso-plan';
import { CulqiPasarela } from './infraestructura/culqi-pasarela.adapter';
import { crearKyselyM5 } from './infraestructura/kysely';
import { PostgresConsultaRecursos } from './infraestructura/postgres-entitlement-query.adapter';
import { PostgresComprasPlan } from './infraestructura/postgres-compras-plan.repository';
import { PostgresLibroRecursos } from './infraestructura/postgres-resource-ledger.adapter';
import { crearRutasPagos, crearRutaWebhookCulqi } from './presentacion/pagos.controller';
import { crearRutasSuscripciones } from './presentacion/suscripciones.controller';

/**
 * Configuración de pagos (ADR-082). `test` exige llaves de prueba de Culqi; no existe un modo LIVE en el código.
 * `pasarela` permite sustituir Culqi en pruebas automatizadas.
 */
export type ConfigPagos = {
  modo: ModoPagos;
  llavePublica?: string | undefined;
  llaveSecreta?: string | undefined;
  webhookBasic?: { usuario: string; clave: string } | null;
  pasarela?: PasarelaPagosPort;
};

/** Raíz de composición de M5: único archivo que conoce dominio, aplicación, infraestructura y presentación. */
export function crearModuloSuscripcionesPagos(deps: {
  db: BdDrizzle;
  pool: unknown;
  resolverActor: ResolverActor;
  /** API pública de M1: correo (Culqi lo exige en el cargo) y tipo de cuenta (planes que puede comprar) de la sesión. */
  compradorDeSesion?: (cabeceras: Headers) => Promise<CompradorSesion | null>;
  pagos?: ConfigPagos;
  reloj?: Reloj;
}) {
  const reloj = deps.reloj ?? relojSistema;
  const pagos: ConfigPagos = deps.pagos ?? { modo: 'deshabilitado' };
  const pasarela =
    pagos.modo === 'deshabilitado' ? null : (pagos.pasarela ?? (pagos.llaveSecreta ? new CulqiPasarela(pagos.llaveSecreta) : null));
  const depsCompras = {
    compras: new PostgresComprasPlan(deps.db),
    pasarela,
    modo: pasarela ? pagos.modo : ('deshabilitado' as const),
    llavePublica: pasarela ? (pagos.llavePublica ?? null) : null,
    reloj,
  };
  const libro = new PostgresLibroRecursos(deps.db);
  const consulta = new PostgresConsultaRecursos(crearKyselyM5(deps.pool));

  const reservar = crearReservarRecurso(libro, reloj);
  const confirmar = crearConfirmarRecurso(libro);
  const liberar = crearLiberarRecurso(libro);
  const reintegrar = crearReintegrarRecurso(libro);
  const consultarDerechos = crearConsultarDerechos(consulta, libro, reloj);

  return {
    nombre: 'M5 — Suscripciones y Pagos',
    rutas: (() => {
      const r = crearRutasSuscripciones({ resolverActor: deps.resolverActor, consultarDerechos });
      r.route(
        '/',
        crearRutasPagos({
          resolverActor: deps.resolverActor,
          compradorDeSesion: deps.compradorDeSesion ?? (async () => null),
          configuracion: crearConsultarConfiguracionPagos(depsCompras),
          comprar: crearComprarPlan(depsCompras),
          consultar: crearConsultarCompra(depsCompras),
        }),
      );
      return r;
    })(),
    /** Webhook de Culqi: se monta fuera de /api/v1 protegido por Origin/CSRF (lo llama el servidor de Culqi). */
    rutasWebhook: crearRutaWebhookCulqi({ conciliar: crearConciliarEventoPago(depsCompras), basic: pagos.webhookBasic ?? null }),
    /** API pública para M2, M3 y M6 (API, sección 2.8). El módulo consumidor queda registrado como origen del movimiento. */
    recursosDePlan: (origen: ModuloOrigen) => ({
      reservarRecursoPlan: (cmd: unknown) => reservar(origen, cmd),
      confirmarRecursoPlan: (cmd: unknown) => confirmar(origen, cmd),
      liberarRecursoPlan: (cmd: unknown) => liberar(origen, cmd),
      reintegrarRecursoPlan: (cmd: unknown) => reintegrar(origen, cmd),
      consultarDerechosPlan: consultarDerechos,
    }),
    /** Uso interno de M5 (confirmación de pago en I-6) y de pruebas con datos sintéticos. */
    iniciarRecursosDelPeriodo: crearIniciarRecursosDelPeriodo(libro),
  };
}

export type ModuloSuscripcionesPagos = ReturnType<typeof crearModuloSuscripcionesPagos>;
export type RecursosDePlanApi = ReturnType<ModuloSuscripcionesPagos['recursosDePlan']>;
