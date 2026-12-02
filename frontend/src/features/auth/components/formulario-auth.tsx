'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { CONTRASENA_MIN, MENSAJE_CONTRASENA, NIVELES_EDUCATIVOS, NOMBRE_NIVEL, evaluarContrasena } from '@mentelyx/contratos';
import { apiCliente, ErrorApi } from '@/lib/api-cliente';
import { useHidratado } from '@/hooks/hidratado';
import { Icono } from '@/components/ui/iconos';
import { consultaDeIntencion, destinoTrasAcceso } from '../destino';
import { useSesion } from '../hooks/use-sesion';

/**
 * Mensajes de autenticación en lenguaje claro según el código de la API (diseño de API, sección 11): credenciales,
 * CSRF u origen (403), límite de intentos (429), servicio no disponible (503) y falta de conexión.
 */
function mensajeDeAcceso(e: unknown, modo: 'ingresar' | 'registro'): string {
  if (!(e instanceof ErrorApi)) return 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  if (e.code === 'RED') return 'No hay conexión con Mentelyx. Revisa tu conexión e inténtalo de nuevo.';
  if (e.code === 'LIMITE_TASA') {
    const espera = Number(e.details?.reintentarEnSeg);
    return Number.isFinite(espera) && espera > 0 ? `Demasiados intentos seguidos. Espera ${Math.ceil(espera)} s y vuelve a intentarlo.` : 'Demasiados intentos seguidos. Espera un momento y vuelve a intentarlo.';
  }
  if (e.code === 'NO_AUTORIZADO' || e.estado === 403) return 'No pudimos validar la solicitud. Recarga la página e inténtalo de nuevo.';
  if (e.code === 'SERVICIO_NO_DISPONIBLE' || e.estado === 503) return 'El acceso no está disponible en este momento. Inténtalo de nuevo en unos minutos.';
  if (modo === 'ingresar' && (e.estado === 401 || e.code === 'NO_AUTENTICADO' || e.code === 'CREDENCIALES_INVALIDAS')) return 'El correo o la contraseña no son correctos.';
  return e.message || 'No pudimos completar la solicitud. Inténtalo de nuevo.';
}

/** Registro en tres pasos cortos (sin desplazamiento): datos, contraseña y perfil académico (RF-100, ADR-095). */
const PASOS = [
  { titulo: 'Tus datos', pregunta: '¿Cómo te llamas y cuál es tu correo?' },
  { titulo: 'Tu contraseña', pregunta: 'Crea una contraseña segura' },
  { titulo: 'Tu perfil', pregunta: 'Cuéntanos un poco sobre ti' },
] as const;
const ULTIMO = PASOS.length - 1;

/**
 * Iniciar sesión o crear la cuenta (M1, Better Auth detrás de la API; la cookie de sesión es HttpOnly).
 * Conserva la intención de entrada (`objetivo`, `siguiente`) y, con una sesión ya iniciada, ofrece continuar o salir.
 * En el registro todos los campos viven en el mismo formulario (los gestores de contraseñas ven correo y contraseña
 * juntos); solo se muestra el paso activo y cada «Siguiente» valida su paso antes de avanzar.
 */
export function FormularioAuth({ modo }: { modo: 'ingresar' | 'registro' }) {
  const router = useRouter();
  const parametros = useSearchParams();
  const { conSesion, saliendo, prepararSalida, salir } = useSesion();
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [verContrasena, setVerContrasena] = useState(false);
  const [paso, setPaso] = useState(0);
  const [contrasena, setContrasena] = useState('');
  const hidratado = useHidratado();
  const aviso = useRef<HTMLParagraphElement>(null);
  const formulario = useRef<HTMLFormElement>(null);
  const cambioDePaso = useRef(false);
  const destino = destinoTrasAcceso(parametros);
  const consulta = consultaDeIntencion(parametros);
  const registro = modo === 'registro';

  // Al cambiar de paso, el foco va al primer campo del paso nuevo (teclado y lectores de pantalla).
  useEffect(() => {
    if (!cambioDePaso.current) return;
    cambioDePaso.current = false;
    formulario.current?.querySelector<HTMLElement>(`[data-paso="${paso}"] :is(input, select)`)?.focus();
  }, [paso]);

  const datos = () => {
    const f = new FormData(formulario.current ?? undefined);
    return { nombre: String(f.get('nombre') ?? '').trim(), correo: String(f.get('correo') ?? '').trim() };
  };

  function mostrarError(texto: string) {
    setError(texto);
    requestAnimationFrame(() => aviso.current?.focus());
  }

  function irA(destinoPaso: number) {
    setError(null);
    cambioDePaso.current = true;
    setPaso(destinoPaso);
  }

  /** Valida los campos del paso visible con las reglas del navegador y, en el paso 2, con la política de contraseñas. */
  function pasoValido(n: number): boolean {
    const campos = [...(formulario.current?.querySelectorAll(`[data-paso="${n}"] :is(input, select)`) ?? [])] as Array<HTMLInputElement | HTMLSelectElement>;
    for (const campo of campos) {
      if (!campo.checkValidity()) {
        campo.reportValidity();
        return false;
      }
    }
    if (n === 1) {
      const motivo = evaluarContrasena(contrasena, datos());
      if (motivo) {
        mostrarError(MENSAJE_CONTRASENA[motivo]);
        return false;
      }
    }
    return true;
  }

  async function enviar() {
    setError(null);
    const f = new FormData(formulario.current ?? undefined);
    const correo = String(f.get('correo') ?? '').trim();
    const clave = String(f.get('contrasena') ?? '');
    setEnviando(true);
    try {
      if (registro) {
        const { nombre } = datos();
        // Perfil académico (RF-100, ADR-095): nivel educativo y «¿Eres mayor de edad?»; ambos obligatorios.
        const nivelEducativo = String(f.get('nivelEducativo') ?? '');
        const edad = f.get('mayorDeEdad');
        await apiCliente('/auth/registro', { metodo: 'POST', cuerpo: { nombre, correo, contrasena: clave, nivelEducativo, condicionEdad: edad === 'si' ? 'ADULTO' : 'MENOR' } });
      } else {
        await apiCliente('/auth/login', { metodo: 'POST', cuerpo: { correo, contrasena: clave } });
      }
      router.push(destino);
      router.refresh();
    } catch (e) {
      // La API vuelve a aplicar la política: si rechaza la contraseña, se vuelve a ese paso con su mensaje.
      if (registro && e instanceof ErrorApi && e.details?.campo === 'contrasena') {
        cambioDePaso.current = true;
        setPaso(1);
      }
      mostrarError(mensajeDeAcceso(e, modo));
    } finally {
      setEnviando(false);
    }
  }

  if (conSesion) {
    return (
      <div className="acceso-sesion" role="status">
        <p className="acceso-sesion-titulo">Ya iniciaste sesión en este dispositivo.</p>
        <p className="acceso-acciones">
          <Link className="boton boton-primario" href={destino}>
            Continuar
          </Link>
          <button type="button" className="boton boton-secundario" aria-busy={saliendo} onClickCapture={prepararSalida} onClick={salir}>
            {saliendo ? 'Cerrando sesión…' : 'Cerrar sesión'}
          </button>
        </p>
      </div>
    );
  }

  const motivoEnVivo = registro && contrasena ? evaluarContrasena(contrasena, datos()) : null;
  const campoContrasena = (
    <div className="campo">
      <label htmlFor="contrasena">Contraseña</label>
      <div className="campo-con-accion">
        <input
          id="contrasena"
          name="contrasena"
          type={verContrasena ? 'text' : 'password'}
          autoComplete={registro ? 'new-password' : 'current-password'}
          required
          minLength={registro ? CONTRASENA_MIN : 1}
          maxLength={128}
          aria-describedby={registro ? 'ayuda-contrasena' : undefined}
          {...(registro ? { value: contrasena, onChange: (e: ChangeEvent<HTMLInputElement>) => setContrasena(e.target.value) } : {})}
        />
        <button type="button" className="campo-accion" aria-pressed={verContrasena} aria-controls="contrasena" onClick={() => setVerContrasena((v) => !v)}>
          {verContrasena ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
      {registro && (
        <p id="ayuda-contrasena" className={`campo-ayuda registro-ayuda-clave${contrasena ? (motivoEnVivo ? ' es-pendiente' : ' es-valida') : ''}`} aria-live="polite">
          {!contrasena
            ? `Al menos ${CONTRASENA_MIN} caracteres. Una frase de varias palabras funciona bien.`
            : motivoEnVivo
              ? MENSAJE_CONTRASENA[motivoEnVivo]
              : 'Contraseña segura.'}
        </p>
      )}
    </div>
  );

  const mensaje = error && (
    <p id="error-auth" ref={aviso} tabIndex={-1} role="alert" className="mensaje mensaje-error">
      <Icono nombre="aviso" />
      <span>{error}</span>
    </p>
  );

  const alterno = (
    <p className="formulario-alterno">
      {registro ? (
        <>
          ¿Ya tienes una cuenta? <Link href={`/auth/ingresar${consulta}`}>Inicia sesión</Link>
        </>
      ) : (
        <>
          ¿Aún no tienes una cuenta? <Link href={`/auth/registro${consulta}`}>Créala gratis</Link>
        </>
      )}
    </p>
  );

  if (!registro) {
    return (
      // onSubmit (no `action`): React 19 reinicia los campos tras una acción aunque falle; así el correo escrito se conserva.
      <form
        ref={formulario}
        method="post"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar();
        }}
        className="formulario acceso-formulario"
        aria-describedby={error ? 'error-auth' : undefined}
        aria-busy={enviando}
      >
        <div className="campo">
          <label htmlFor="correo">Correo electrónico</label>
          <input id="correo" name="correo" type="email" inputMode="email" autoComplete="email" required maxLength={254} />
        </div>
        {campoContrasena}
        {mensaje}
        <button type="submit" className="boton boton-primario boton-grande boton-ancho" disabled={enviando || !hidratado}>
          {enviando && <span className="girador keep-motion" aria-hidden="true" />}
          {enviando ? 'Iniciando sesión…' : 'Iniciar sesión'}
        </button>
        {alterno}
      </form>
    );
  }

  return (
    // noValidate: la validación es por paso (los pasos ocultos aún no tienen valores). Enter avanza al siguiente paso.
    <form
      ref={formulario}
      method="post"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!pasoValido(paso)) return;
        if (paso < ULTIMO) irA(paso + 1);
        else void enviar();
      }}
      className="formulario acceso-formulario registro-pasos"
      aria-describedby={error ? 'error-auth' : undefined}
      aria-busy={enviando}
    >
      <div className="registro-progreso">
        <p className="registro-progreso-texto" aria-live="polite">
          Paso {paso + 1} de {PASOS.length} · <strong>{PASOS[paso]?.titulo}</strong>
        </p>
        <div className="registro-progreso-barra" role="progressbar" aria-label="Progreso del registro" aria-valuemin={1} aria-valuemax={PASOS.length} aria-valuenow={paso + 1}>
          {PASOS.map((p, i) => (
            <span key={p.titulo} className={i <= paso ? 'es-completo' : undefined} />
          ))}
        </div>
      </div>

      <fieldset className="registro-paso" data-paso={0} hidden={paso !== 0}>
        <legend>{PASOS[0].pregunta}</legend>
        <div className="campo">
          <label htmlFor="nombre">Nombre</label>
          <input id="nombre" name="nombre" autoComplete="name" required minLength={2} maxLength={120} />
        </div>
        <div className="campo">
          <label htmlFor="correo">Correo electrónico</label>
          <input id="correo" name="correo" type="email" inputMode="email" autoComplete="email" required maxLength={254} />
        </div>
      </fieldset>

      <fieldset className="registro-paso" data-paso={1} hidden={paso !== 1}>
        <legend>{PASOS[1].pregunta}</legend>
        {campoContrasena}
      </fieldset>

      <fieldset className="registro-paso" data-paso={2} hidden={paso !== 2}>
        <legend>{PASOS[2].pregunta}</legend>
        <div className="campo">
          <label htmlFor="nivelEducativo">Nivel educativo</label>
          <select id="nivelEducativo" name="nivelEducativo" required defaultValue="" aria-describedby="ayuda-nivel">
            <option value="" disabled>
              Elige tu nivel
            </option>
            {NIVELES_EDUCATIVOS.map((n) => (
              <option key={n} value={n}>
                {NOMBRE_NIVEL[n]}
              </option>
            ))}
          </select>
          <p id="ayuda-nivel" className="campo-ayuda">
            El Tutor adapta sus explicaciones a tu nivel.
          </p>
        </div>
        <fieldset className="campo">
          <legend>¿Eres mayor de edad (18 años o más)?</legend>
          <div className="opciones-pastilla">
            <label className="pastilla">
              <input type="radio" name="mayorDeEdad" value="si" required /> Sí
            </label>
            <label className="pastilla">
              <input type="radio" name="mayorDeEdad" value="no" /> No
            </label>
          </div>
          <p className="campo-ayuda">No te pedimos tu fecha de nacimiento.</p>
        </fieldset>
      </fieldset>

      {mensaje}

      <div className="registro-acciones">
        {paso > 0 && (
          <button type="button" className="boton boton-secundario boton-grande" onClick={() => irA(paso - 1)} disabled={enviando}>
            Atrás
          </button>
        )}
        <button type="submit" className="boton boton-primario boton-grande" disabled={enviando || !hidratado}>
          {enviando && <span className="girador keep-motion" aria-hidden="true" />}
          {paso < ULTIMO ? 'Siguiente' : enviando ? 'Creando tu cuenta…' : 'Crear cuenta'}
        </button>
      </div>
      {paso === 0 && alterno}
    </form>
  );
}
