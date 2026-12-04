import {
  COLA_A_TIPO,
  CONDICIONES_TUTORIA_VERSION,
  type ColaRevision,
  type DatosPerfilDocente,
  type DecisionRevision,
  type EstadoSolicitud,
  type EstadosHabilitacion,
  type PerfilDocente,
  type SolicitudAutorizacionEnsenar,
  type SolicitudCredencialAcademica,
  type SolicitudEnRevision,
  type SolicitudVerificacionIdentidad,
} from '@mentelyx/contratos';
import { ErrorAplicacion } from '../../../shared/errores';
import { registrar } from '../../../shared/registro';
import { ESTADO_POR_DECISION, comprobarCredencial, comprobarIdentidad, decidible, eliminarDocumentosDesde, esFinal, evaluarAutorizacion, revocable, validarArchivo, type TipoArchivo } from '../dominio/habilitacion';
import { SolicitudAbierta, type CuentaM4, type CuentasM4, type DocumentosPort, type HabilitacionRepositorio, type NuevoDocumento, type SesionM4, type Solicitud } from '../dominio/puertos';

export type ArchivoSubido = { bytes: Uint8Array };
type ArchivoValidado = { bytes: Uint8Array; tipo: TipoArchivo; sha256: string };

const MAX_CREDENCIALES_ABIERTAS = 5;
const LIMITE_COLA = 50;

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha256 = async (bytes: Uint8Array) => hex(await crypto.subtle.digest('SHA-256', bytes));
const iso = (d: Date | null) => (d ? d.toISOString() : null);

/** Docente, o Estudiante universitario mayor de edad (API 2.4). */
export const esElegible = (c: Pick<CuentaM4, 'tipoCuenta' | 'nivelEducativo' | 'condicionEdad'>) =>
  c.tipoCuenta === 'DOCENTE' || (c.tipoCuenta === 'ESTUDIANTE' && c.nivelEducativo === 'UNIVERSITARIO' && c.condicionEdad === 'ADULTO');

/**
 * Casos de uso de habilitación (M4; ADR-099). Comprobación de identidad, credenciales académicas y autorización para
 * enseñar son tres expedientes con estados propios; la suscripción docente vive en M5 y no altera ninguno.
 */
export class ServicioHabilitacion {
  constructor(
    private readonly repo: HabilitacionRepositorio,
    private readonly cuentas: CuentasM4,
    private readonly documentos: DocumentosPort,
    /** Clave para el HMAC del número de documento (nunca se guarda en claro). */
    private readonly claveHmac: string,
    private readonly ahora: () => Date = () => new Date(),
  ) {}

  // --- Perfil docente ---

  async crearPerfilDocente(usuarioId: string, modalidad: PerfilDocente['modalidad']) {
    await this.repo.crearPerfil(usuarioId, modalidad, this.ahora());
  }

  async perfil(sesion: SesionM4): Promise<PerfilDocente> {
    const p = await this.perfilObligatorio(sesion);
    return { modalidad: p.modalidad, perfil: p.perfil, actualizadoEn: p.actualizadoEn.toISOString() };
  }

  async guardarPerfil(sesion: SesionM4, datos: DatosPerfilDocente): Promise<PerfilDocente> {
    const p = await this.perfilObligatorio(sesion);
    // La modalidad se elige al registrarse; no cambia editando el perfil (actores, 3.2).
    if (datos.modalidad !== p.modalidad) throw new ErrorAplicacion('ENTRADA_INVALIDA', 'La modalidad del perfil no coincide con la de tu cuenta.');
    const g = await this.repo.guardarPerfil(sesion.usuarioId, datos, this.ahora());
    return { modalidad: g.modalidad, perfil: g.perfil, actualizadoEn: g.actualizadoEn.toISOString() };
  }

  private async perfilObligatorio(sesion: SesionM4) {
    if (sesion.tipoCuenta !== 'DOCENTE') throw new ErrorAplicacion('FUNCION_NO_DISPONIBLE_PARA_CUENTA', 'El perfil docente es solo para cuentas docentes.');
    const p = await this.repo.perfil(sesion.usuarioId);
    if (!p) throw new ErrorAplicacion('RECURSO_NO_ENCONTRADO', 'Tu cuenta docente aún no tiene perfil.');
    return p;
  }

  // --- Estados del solicitante ---

  async estados(sesion: SesionM4): Promise<EstadosHabilitacion> {
    const cuenta = await this.cuentaObligatoria(sesion.usuarioId);
    let solicitudes = await this.repo.solicitudesDe(cuenta.usuarioId);
    // La autorización que esperaba el correo o la identidad se reevalúa al consultar (sin tareas programadas).
    if (await this.reevaluarAutorizacion(cuenta, solicitudes)) solicitudes = await this.repo.solicitudesDe(cuenta.usuarioId);
    const perfil = cuenta.tipoCuenta === 'DOCENTE' ? await this.repo.perfil(cuenta.usuarioId) : null;
    const ultima = (tipo: Solicitud['tipo']) => solicitudes.filter((s) => s.tipo === tipo).at(-1) ?? null;
    const identidad = ultima('VERIFICACION_DOCUMENTAL');
    const autorizacion = ultima('HABILITACION_TUTORIA');
    const detalles = (autorizacion?.detalles ?? {}) as { temas?: Array<{ area: string; tema: string }>; esperando?: EstadosHabilitacion['habilitacionTutoria']['esperando'] };
    return {
      elegible: esElegible(cuenta),
      tipoCuenta: cuenta.tipoCuenta,
      modalidad: perfil?.modalidad ?? null,
      correoVerificado: cuenta.correoVerificado,
      verificacionDocumental: { estado: identidad?.estado ?? 'NO_SOLICITADA', actualizadoEn: iso(identidad?.actualizadaEn ?? null), motivo: identidad?.motivo ?? null },
      credencialesAcademicas: solicitudes
        .filter((s) => s.tipo === 'CREDENCIAL_ACADEMICA')
        .map((s) => {
          const d = s.detalles as { grado: EstadosHabilitacion['credencialesAcademicas'][number]['grado']; denominacion: string; institucion: string };
          return { id: s.id, grado: d.grado, denominacion: d.denominacion, institucion: d.institucion, estado: s.estado, motivo: s.motivo, actualizadoEn: s.actualizadaEn.toISOString() };
        }),
      habilitacionTutoria: {
        estado: autorizacion?.estado ?? 'NO_SOLICITADA',
        temas: (detalles.temas ?? []).map((t) => `${t.area}: ${t.tema}`),
        vigenteHasta: iso(autorizacion?.vigenteHasta ?? null),
        controlesMenores: autorizacion?.controlesMenores ?? 'NO_APLICA',
        esperando: autorizacion?.estado === 'PENDIENTE' ? (detalles.esperando ?? null) : null,
        motivo: autorizacion?.motivo ?? null,
        actualizadoEn: iso(autorizacion?.actualizadaEn ?? null),
      },
    };
  }

  // --- Solicitudes ---

  async solicitarIdentidad(sesion: SesionM4, datos: SolicitudVerificacionIdentidad, archivos: ArchivoSubido[]) {
    const cuenta = await this.cuentaElegible(sesion.usuarioId);
    if (archivos.length < 1 || archivos.length > 2) throw new ErrorAplicacion('ENTRADA_INVALIDA', 'Adjunta una o dos imágenes o un PDF del documento (anverso y reverso).');
    const validados = await this.validarArchivos(archivos);
    const solicitudes = await this.repo.solicitudesDe(cuenta.usuarioId);
    const previa = solicitudes.filter((s) => s.tipo === 'VERIFICACION_DOCUMENTAL').at(-1);
    if (previa?.estado === 'PENDIENTE') throw new ErrorAplicacion('SOLICITUD_EN_CURSO', 'Tu verificación de identidad ya está en revisión.');
    if (previa?.estado === 'APROBADA') throw new ErrorAplicacion('SOLICITUD_EN_CURSO', 'Tu identidad ya está verificada.');

    const ref = await this.hmac(`${datos.tipoDocumento}:${datos.numeroDocumento}`);
    const { comprobaciones, prioridad } = comprobarIdentidad({
      ...datos,
      nombreCuenta: cuenta.nombre,
      correoVerificado: cuenta.correoVerificado,
      documentoEnOtraCuenta: await this.repo.identidadEnOtraCuenta(ref, cuenta.usuarioId),
      archivoEnOtraCuenta: await this.repo.archivoEnOtraCuenta(validados.map((a) => a.sha256), cuenta.usuarioId),
      rechazosPrevios: solicitudes.filter((s) => s.tipo === 'VERIFICACION_DOCUMENTAL' && s.estado === 'RECHAZADA').length,
    });
    const detalles = { tipoDocumento: datos.tipoDocumento, numeroEnmascarado: `•••${datos.numeroDocumento.slice(-3)}`, nombreEnDocumento: datos.nombreEnDocumento };
    const motivo = 'Recibida. Las comprobaciones automáticas no acreditan la autenticidad del documento: la revisa una persona.';
    return this.guardarConDocumentos(cuenta.usuarioId, 'IDENTIDAD', validados, async (docs) => {
      const decision = { decididaPor: 'SISTEMA' as const, revisorId: null, estadoAnterior: previa?.estado ?? null, estadoNuevo: 'PENDIENTE', motivo, comprobaciones };
      if (previa?.estado === 'SUBSANACION') {
        return this.repo.actualizar(previa.id, previa.version, { estado: 'PENDIENTE', requiereRevision: true, prioridad, comprobaciones, detalles, refIdentidad: ref, decididaPor: null, revisorId: null, motivo: null, decididaEn: null }, docs, decision, this.ahora());
      }
      return this.repo.crear(
        { usuarioId: cuenta.usuarioId, tipo: 'VERIFICACION_DOCUMENTAL', estado: 'PENDIENTE', requiereRevision: true, prioridad, comprobaciones, detalles, refIdentidad: ref, controlesMenores: 'NO_APLICA', versionCondiciones: null, decididaPor: null, motivo: null, decididaEn: null },
        docs,
        decision,
        this.ahora(),
      );
    });
  }

  async solicitarCredencial(sesion: SesionM4, datos: SolicitudCredencialAcademica, archivos: ArchivoSubido[]) {
    const cuenta = await this.cuentaObligatoria(sesion.usuarioId);
    const perfil = cuenta.tipoCuenta === 'DOCENTE' ? await this.repo.perfil(cuenta.usuarioId) : null;
    if (perfil?.modalidad !== 'NIVEL_ACADEMICO') throw new ErrorAplicacion('MODALIDAD_NO_ADMITE_CREDENCIALES', 'Solo la modalidad Docente por nivel académico registra credenciales académicas.');
    if (archivos.length !== 1) throw new ErrorAplicacion('ENTRADA_INVALIDA', 'Adjunta un archivo del diploma o constancia.');
    const validados = await this.validarArchivos(archivos);
    const solicitudes = await this.repo.solicitudesDe(cuenta.usuarioId);
    const identidad = solicitudes.filter((s) => s.tipo === 'VERIFICACION_DOCUMENTAL').at(-1)?.estado ?? 'NO_SOLICITADA';
    const { comprobaciones, prioridad } = comprobarCredencial({ archivoEnOtraCuenta: await this.repo.archivoEnOtraCuenta(validados.map((a) => a.sha256), cuenta.usuarioId), identidad });
    const { solicitudId, ...campos } = datos;
    const detalles = { ...campos };
    const corregida = solicitudId ? solicitudes.find((s) => s.id === solicitudId && s.tipo === 'CREDENCIAL_ACADEMICA') : undefined;
    if (solicitudId && corregida?.estado !== 'SUBSANACION') throw new ErrorAplicacion('RECURSO_NO_ENCONTRADO', 'No hay una credencial por corregir con ese identificador.');
    if (!corregida && solicitudes.filter((s) => s.tipo === 'CREDENCIAL_ACADEMICA' && (s.estado === 'PENDIENTE' || s.estado === 'SUBSANACION')).length >= MAX_CREDENCIALES_ABIERTAS) {
      throw new ErrorAplicacion('SOLICITUD_EN_CURSO', `Puedes tener hasta ${MAX_CREDENCIALES_ABIERTAS} credenciales en revisión a la vez.`);
    }
    const motivo = 'Recibida. Una persona confirma la credencial; el sistema no la acredita por sí solo.';
    return this.guardarConDocumentos(cuenta.usuarioId, 'CREDENCIAL', validados, async (docs) => {
      const decision = { decididaPor: 'SISTEMA' as const, revisorId: null, estadoAnterior: corregida?.estado ?? null, estadoNuevo: 'PENDIENTE', motivo, comprobaciones };
      if (corregida) {
        return this.repo.actualizar(corregida.id, corregida.version, { estado: 'PENDIENTE', requiereRevision: true, prioridad, comprobaciones, detalles, decididaPor: null, revisorId: null, motivo: null, decididaEn: null }, docs, decision, this.ahora());
      }
      return this.repo.crear(
        { usuarioId: cuenta.usuarioId, tipo: 'CREDENCIAL_ACADEMICA', estado: 'PENDIENTE', requiereRevision: true, prioridad, comprobaciones, detalles, refIdentidad: null, controlesMenores: 'NO_APLICA', versionCondiciones: null, decididaPor: null, motivo: null, decididaEn: null },
        docs,
        decision,
        this.ahora(),
      );
    });
  }

  async solicitarAutorizacion(sesion: SesionM4, datos: SolicitudAutorizacionEnsenar) {
    const cuenta = await this.cuentaElegible(sesion.usuarioId);
    const solicitudes = await this.repo.solicitudesDe(cuenta.usuarioId);
    const previa = solicitudes.filter((s) => s.tipo === 'HABILITACION_TUTORIA').at(-1);
    if (previa?.estado === 'PENDIENTE') throw new ErrorAplicacion('SOLICITUD_EN_CURSO', 'Tu solicitud de autorización para enseñar ya está en curso.');
    if (previa?.estado === 'APROBADA') throw new ErrorAplicacion('SOLICITUD_EN_CURSO', 'Ya tienes autorización para enseñar.');
    const identidad = solicitudes.filter((s) => s.tipo === 'VERIFICACION_DOCUMENTAL').at(-1)?.estado ?? 'NO_SOLICITADA';
    const r = evaluarAutorizacion({ identidad, correoVerificado: cuenta.correoVerificado, adulto: cuenta.condicionEdad === 'ADULTO', atenderaMenores: datos.atenderaMenores, terminosAceptados: datos.aceptaCondiciones.version === CONDICIONES_TUTORIA_VERSION });
    const ahora = this.ahora();
    const decidida = r.estado !== 'PENDIENTE';
    const cambios = {
      estado: r.estado,
      requiereRevision: r.esperando === 'REVISION',
      prioridad: 'NORMAL' as const,
      comprobaciones: r.comprobaciones,
      detalles: { temas: datos.temas, experienciaDeclarada: datos.experienciaDeclarada, atenderaMenores: datos.atenderaMenores, esperando: r.esperando },
      controlesMenores: datos.atenderaMenores ? ('PENDIENTE' as const) : ('NO_APLICA' as const),
      versionCondiciones: datos.aceptaCondiciones.version,
      decididaPor: decidida ? ('SISTEMA' as const) : null,
      motivo: r.motivo,
      decididaEn: decidida ? ahora : null,
    };
    const decision = { decididaPor: 'SISTEMA' as const, revisorId: null, estadoAnterior: previa?.estado ?? null, estadoNuevo: r.estado, motivo: r.motivo ?? `Pendiente: ${r.esperando}`, comprobaciones: r.comprobaciones };
    try {
      if (previa?.estado === 'SUBSANACION') {
        const s = await this.repo.actualizar(previa.id, previa.version, { ...cambios, revisorId: null }, [], decision, ahora);
        if (!s) throw new ErrorAplicacion('CONFLICTO_VERSION', 'La solicitud cambió mientras la enviabas. Recarga la página.');
        return s;
      }
      return await this.repo.crear({ usuarioId: cuenta.usuarioId, tipo: 'HABILITACION_TUTORIA', refIdentidad: null, ...cambios }, [], decision, ahora);
    } catch (e) {
      if (e instanceof SolicitudAbierta) throw new ErrorAplicacion('SOLICITUD_EN_CURSO', 'Tu solicitud de autorización para enseñar ya está en curso.');
      throw e;
    }
  }

  /**
   * Reevalúa la autorización que espera un requisito de la propia cuenta (correo o identidad). `true` si cambió.
   * Nunca decide una solicitud que ya está en revisión humana.
   */
  private async reevaluarAutorizacion(cuenta: CuentaM4, solicitudes: Solicitud[]): Promise<boolean> {
    const a = solicitudes.filter((s) => s.tipo === 'HABILITACION_TUTORIA').at(-1);
    if (!a || a.estado !== 'PENDIENTE' || a.requiereRevision) return false;
    const d = a.detalles as { atenderaMenores?: boolean; esperando?: string | null };
    const identidad = solicitudes.filter((s) => s.tipo === 'VERIFICACION_DOCUMENTAL').at(-1)?.estado ?? 'NO_SOLICITADA';
    const r = evaluarAutorizacion({ identidad, correoVerificado: cuenta.correoVerificado, adulto: cuenta.condicionEdad === 'ADULTO', atenderaMenores: d.atenderaMenores === true, terminosAceptados: a.versionCondiciones === CONDICIONES_TUTORIA_VERSION });
    if (r.estado === 'PENDIENTE' && r.esperando === d.esperando) return false;
    const ahora = this.ahora();
    const decidida = r.estado !== 'PENDIENTE';
    const s = await this.repo.actualizar(
      a.id,
      a.version,
      { estado: r.estado, requiereRevision: r.esperando === 'REVISION', comprobaciones: r.comprobaciones, detalles: { ...a.detalles, esperando: r.esperando }, decididaPor: decidida ? 'SISTEMA' : null, motivo: r.motivo, decididaEn: decidida ? ahora : null },
      [],
      { decididaPor: 'SISTEMA', revisorId: null, estadoAnterior: a.estado, estadoNuevo: r.estado, motivo: r.motivo ?? `Pendiente: ${r.esperando}`, comprobaciones: r.comprobaciones },
      ahora,
    );
    return s !== null;
  }

  // --- Administración (superadministrador con MFA) ---

  exigirAdministrador(sesion: SesionM4 | null): string {
    if (!sesion) throw new ErrorAplicacion('NO_AUTENTICADO', 'Inicia sesión para continuar.');
    // Sin revelar la existencia del panel a otras cuentas: 404 como cualquier recurso ajeno.
    if (sesion.tipoCuenta !== 'SUPERADMIN') throw new ErrorAplicacion('RECURSO_NO_ENCONTRADO', 'No encontramos esa página.');
    if (!sesion.mfa) throw new ErrorAplicacion('MFA_REQUERIDA', 'Activa la verificación en dos pasos para usar la administración.');
    return sesion.usuarioId;
  }

  async cola(cola: ColaRevision, estado: Exclude<EstadoSolicitud, 'NO_SOLICITADA'>): Promise<SolicitudEnRevision[]> {
    const solicitudes = await this.repo.cola(COLA_A_TIPO[cola], estado, LIMITE_COLA);
    return this.aRevision(solicitudes);
  }

  async decidir(revisorId: string, cola: ColaRevision, id: string, d: DecisionRevision): Promise<SolicitudEnRevision> {
    const s = await this.solicitudDeCola(cola, id);
    if (!decidible(s.estado) || !s.requiereRevision) throw new ErrorAplicacion('CONFLICTO_VERSION', 'Esta solicitud ya no está pendiente de revisión.');
    const estado = ESTADO_POR_DECISION[d.decision];
    if (estado === 'APROBADA' && s.tipo === 'HABILITACION_TUTORIA') {
      // Invariante (RF-58, RF-88): la autorización para enseñar exige la identidad aprobada.
      const identidad = (await this.repo.solicitudesDe(s.usuarioId)).filter((x) => x.tipo === 'VERIFICACION_DOCUMENTAL').at(-1)?.estado;
      if (identidad !== 'APROBADA') throw new ErrorAplicacion('ENTRADA_INVALIDA', 'La identidad del solicitante aún no está aprobada.');
    }
    const ahora = this.ahora();
    const final = esFinal(estado);
    const r = await this.repo.actualizar(
      s.id,
      s.version,
      {
        estado,
        requiereRevision: estado !== 'SUBSANACION',
        decididaPor: 'ADMINISTRADOR',
        revisorId,
        motivo: d.motivo,
        decididaEn: ahora,
        ...(s.tipo === 'HABILITACION_TUTORIA' && s.controlesMenores === 'PENDIENTE' && estado === 'APROBADA' ? { controlesMenores: 'APROBADO' as const } : {}),
      },
      [],
      { decididaPor: 'ADMINISTRADOR', revisorId, estadoAnterior: s.estado, estadoNuevo: estado, motivo: d.motivo, comprobaciones: s.comprobaciones },
      ahora,
      final ? eliminarDocumentosDesde(ahora) : undefined,
    );
    if (!r) throw new ErrorAplicacion('CONFLICTO_VERSION', 'Otra persona decidió esta solicitud. Recarga la cola.');
    registrar('info', 'habilitacion.decision', { modulo: 'M4', operacion: s.tipo, resultado: estado });
    if (s.tipo === 'VERIFICACION_DOCUMENTAL') await this.reevaluarTrasIdentidad(s.usuarioId);
    return (await this.aRevision([r]))[0]!;
  }

  async revocar(revisorId: string, cola: ColaRevision, id: string, motivo: string): Promise<SolicitudEnRevision> {
    const s = await this.solicitudDeCola(cola, id);
    if (!revocable(s.estado)) throw new ErrorAplicacion('CONFLICTO_VERSION', 'Solo se puede revocar una solicitud aprobada.');
    const ahora = this.ahora();
    const r = await this.repo.actualizar(
      s.id,
      s.version,
      { estado: 'REVOCADA', requiereRevision: false, decididaPor: 'ADMINISTRADOR', revisorId, motivo, decididaEn: ahora },
      [],
      { decididaPor: 'ADMINISTRADOR', revisorId, estadoAnterior: s.estado, estadoNuevo: 'REVOCADA', motivo, comprobaciones: s.comprobaciones },
      ahora,
      eliminarDocumentosDesde(ahora),
    );
    if (!r) throw new ErrorAplicacion('CONFLICTO_VERSION', 'La solicitud cambió. Recarga la cola.');
    // Sin identidad verificada no hay autorización para enseñar.
    if (s.tipo === 'VERIFICACION_DOCUMENTAL') {
      const a = (await this.repo.solicitudesDe(s.usuarioId)).filter((x) => x.tipo === 'HABILITACION_TUTORIA').at(-1);
      if (a?.estado === 'APROBADA') {
        const m = 'Se revocó la verificación de identidad.';
        await this.repo.actualizar(a.id, a.version, { estado: 'REVOCADA', requiereRevision: false, decididaPor: 'SISTEMA', revisorId: null, motivo: m, decididaEn: ahora }, [], { decididaPor: 'SISTEMA', revisorId: null, estadoAnterior: 'APROBADA', estadoNuevo: 'REVOCADA', motivo: m, comprobaciones: [] }, ahora);
      }
    }
    registrar('info', 'habilitacion.revocacion', { modulo: 'M4', operacion: s.tipo, resultado: 'REVOCADA' });
    return (await this.aRevision([r]))[0]!;
  }

  /** Documento para el superadministrador. Nunca lo entrega si ya se eliminó. */
  async documento(id: string) {
    const d = await this.repo.documento(id);
    if (!d || d.estado !== 'ACTIVO') throw new ErrorAplicacion('RECURSO_NO_ENCONTRADO', 'El documento no existe o ya se eliminó.');
    const o = await this.documentos.leer(d.clave);
    if (!o) throw new ErrorAplicacion('RECURSO_NO_ENCONTRADO', 'El documento no existe o ya se eliminó.');
    return { ...o, tipoContenido: d.tipoContenido };
  }

  /** Elimina de R2 los documentos con el plazo de conservación vencido (cron del Worker). */
  async purgarDocumentos(limite = 100) {
    let eliminados = 0;
    for (const d of await this.repo.documentosVencidos(this.ahora(), limite)) {
      await this.documentos.eliminar(d.clave);
      await this.repo.marcarDocumentoEliminado(d.id);
      eliminados++;
    }
    return eliminados;
  }

  private async reevaluarTrasIdentidad(usuarioId: string) {
    const cuenta = await this.cuentas.datos(usuarioId);
    if (cuenta) await this.reevaluarAutorizacion(cuenta, await this.repo.solicitudesDe(usuarioId));
  }

  private async solicitudDeCola(cola: ColaRevision, id: string) {
    const s = await this.repo.solicitud(id);
    if (!s || s.tipo !== COLA_A_TIPO[cola]) throw new ErrorAplicacion('RECURSO_NO_ENCONTRADO', 'La solicitud no existe.');
    return s;
  }

  private async aRevision(solicitudes: Solicitud[]): Promise<SolicitudEnRevision[]> {
    const docs = await this.repo.documentos(solicitudes.map((s) => s.id));
    const ids = [...new Set(solicitudes.map((s) => s.usuarioId))];
    const cuentas = new Map(await Promise.all(ids.map(async (id) => [id, await this.cuentas.datos(id)] as const)));
    const perfiles = new Map(await Promise.all(ids.map(async (id) => [id, await this.repo.perfil(id)] as const)));
    return solicitudes.map((s) => {
      const c = cuentas.get(s.usuarioId) ?? null;
      return {
        id: s.id,
        tipo: s.tipo,
        estado: s.estado,
        requiereRevision: s.requiereRevision,
        prioridad: s.prioridad,
        solicitante: { id: s.usuarioId, nombre: c?.nombre ?? '—', correo: c?.correo ?? '—', correoVerificado: c?.correoVerificado ?? false, tipoCuenta: c?.tipoCuenta ?? null, modalidad: perfiles.get(s.usuarioId)?.modalidad ?? null },
        comprobaciones: s.comprobaciones,
        detalles: s.detalles,
        documentos: docs.filter((d) => d.solicitudId === s.id).map((d) => ({ id: d.id, tipoContenido: d.tipoContenido, bytes: d.bytes, disponible: d.estado === 'ACTIVO' })),
        creadaEn: s.creadaEn.toISOString(),
        actualizadaEn: s.actualizadaEn.toISOString(),
        decididaEn: iso(s.decididaEn),
        decididaPor: s.decididaPor,
        motivo: s.motivo,
      };
    });
  }

  // --- Auxiliares ---

  private async cuentaObligatoria(usuarioId: string) {
    const c = await this.cuentas.datos(usuarioId);
    if (!c) throw new ErrorAplicacion('NO_AUTENTICADO', 'Inicia sesión para continuar.');
    return c;
  }

  private async cuentaElegible(usuarioId: string) {
    const c = await this.cuentaObligatoria(usuarioId);
    if (!esElegible(c)) throw new ErrorAplicacion('FUNCION_NO_DISPONIBLE_PARA_CUENTA', 'La habilitación es para cuentas docentes y estudiantes universitarios mayores de edad.');
    return c;
  }

  private async validarArchivos(archivos: ArchivoSubido[]): Promise<ArchivoValidado[]> {
    const r: ArchivoValidado[] = [];
    for (const a of archivos) {
      const v = validarArchivo(a);
      if ('codigo' in v) throw new ErrorAplicacion(v.codigo, v.mensaje);
      r.push({ bytes: a.bytes, tipo: v.tipo, sha256: await sha256(a.bytes) });
    }
    return r;
  }

  /** Sube a R2 y luego registra en SQL; si SQL falla, borra lo subido (sin documentos huérfanos). */
  private async guardarConDocumentos(usuarioId: string, tipo: 'IDENTIDAD' | 'CREDENCIAL', archivos: ArchivoValidado[], registrarSolicitud: (docs: NuevoDocumento[]) => Promise<Solicitud | null>) {
    const docs: NuevoDocumento[] = archivos.map((a) => ({ usuarioId, clave: `privado/habilitacion/${usuarioId}/${crypto.randomUUID()}`, tipoDocumento: tipo, tipoContenido: a.tipo, bytes: a.bytes.byteLength, sha256: a.sha256 }));
    const subidos: string[] = [];
    try {
      for (const [i, d] of docs.entries()) {
        await this.documentos.guardar(d.clave, archivos[i]!.bytes, d.tipoContenido);
        subidos.push(d.clave);
      }
      const s = await registrarSolicitud(docs);
      if (!s) throw new ErrorAplicacion('CONFLICTO_VERSION', 'La solicitud cambió mientras la enviabas. Recarga la página.');
      return s;
    } catch (e) {
      await Promise.allSettled(subidos.map((k) => this.documentos.eliminar(k)));
      if (e instanceof SolicitudAbierta) throw new ErrorAplicacion('SOLICITUD_EN_CURSO', 'Ya tienes una solicitud de este tipo en revisión.');
      throw e;
    }
  }

  private async hmac(valor: string) {
    const clave = await crypto.subtle.importKey('raw', new TextEncoder().encode(`mentelyx-habilitacion:${this.claveHmac}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return hex(await crypto.subtle.sign('HMAC', clave, new TextEncoder().encode(valor)));
  }
}
