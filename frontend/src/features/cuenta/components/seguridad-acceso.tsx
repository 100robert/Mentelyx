'use client';

import { useEffect, useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiCliente, ErrorApi, mensajeDeError } from '@/lib/api-cliente';

type Aviso = { tipo: 'ok' | 'error'; texto: string } | null;

function MensajeAviso({ aviso }: { aviso: Aviso }) {
  if (!aviso) return null;
  return (
    <p role={aviso.tipo === 'error' ? 'alert' : 'status'} className={aviso.tipo === 'error' ? 'campo-error' : 'suave'}>
      {aviso.texto}
    </p>
  );
}

/** Resultado de abrir el enlace del correo (`/configuracion?correo=…`). */
export type ResultadoEnlaceCorreo = 'verificado' | 'enlace-invalido' | 'enlace-vencido';

type EstadoVerificacion = {
  verificado: boolean;
  ultimoAviso: { estado: 'PENDIENTE' | 'ENVIADO' | 'USADO' | 'INVALIDADO' | 'FALLIDO'; creadoEn: string; enviadoEn: string | null; venceEn: string | null } | null;
  reenvio: { permitido: true } | { permitido: false; reintentarEnSegundos: number };
};

/** «45 s», «3 min», «19 h»: para decir cuánto falta antes de pedir otro enlace. */
const duracion = (seg: number) => (seg < 60 ? `${Math.ceil(seg)} s` : seg < 3600 ? `${Math.ceil(seg / 60)} min` : `${Math.ceil(seg / 3600)} h`);

const AVISO_RESULTADO: Record<ResultadoEnlaceCorreo, NonNullable<Aviso>> = {
  verificado: { tipo: 'ok', texto: 'Listo: verificamos tu correo.' },
  'enlace-invalido': { tipo: 'error', texto: 'Ese enlace ya no sirve: se usó antes o pediste otro después. Pide uno nuevo.' },
  'enlace-vencido': { tipo: 'error', texto: 'Ese enlace venció (dura 24 horas). Pide uno nuevo.' },
};

/**
 * Verificación del correo (RF-02; ADR-096). Pide un enlace de un solo uso que vence en 24 h; el correo sale en segundo
 * plano y la cuenta queda verificada solo al abrirlo. Pedir otro invalida el anterior (uno por minuto, cinco al día).
 */
export function VerificacionCorreo({ verificado, resultado }: { verificado: boolean; resultado?: ResultadoEnlaceCorreo | undefined }) {
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(resultado ? AVISO_RESULTADO[resultado] : null);
  const [ultimo, setUltimo] = useState<EstadoVerificacion['ultimoAviso']>(null);
  const [yaVerificado, setYaVerificado] = useState(verificado);

  useEffect(() => {
    if (verificado) return;
    let vigente = true;
    apiCliente<EstadoVerificacion>('/auth/correo/verificacion')
      .then((e) => {
        if (!vigente) return;
        setUltimo(e.ultimoAviso);
        if (e.verificado) setYaVerificado(true);
      })
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [verificado]);

  if (yaVerificado) {
    return (
      <div className="ajustes-fila">
        <p>
          Tu correo está <strong>verificado</strong>.
        </p>
        <MensajeAviso aviso={aviso} />
      </div>
    );
  }
  const fallido = ultimo?.estado === 'FALLIDO' && !aviso;
  return (
    <div className="ajustes-fila">
      <p>Tu correo aún no está verificado. Te enviaremos un enlace que sirve una sola vez y vence en 24 horas.</p>
      {fallido ? (
        <p role="alert" className="campo-error">
          No pudimos entregar el último enlace a tu correo. Revisa que la dirección sea correcta y pide otro.
        </p>
      ) : null}
      <button
        type="button"
        className="boton boton-secundario"
        disabled={enviando}
        aria-busy={enviando}
        onClick={async () => {
          setEnviando(true);
          setAviso(null);
          try {
            const r = await apiCliente<{ estado: 'SOLICITADO' | 'YA_VERIFICADO' }>('/auth/correo/verificacion', { metodo: 'POST' });
            if (r.estado === 'YA_VERIFICADO') {
              setYaVerificado(true);
              setAviso({ tipo: 'ok', texto: 'Tu correo ya estaba verificado.' });
            } else {
              setUltimo(null);
              setAviso({ tipo: 'ok', texto: 'Te enviamos el enlace. Llega en unos minutos: revisa tu bandeja de entrada (y la de spam). Si pediste otro antes, ese ya no sirve.' });
            }
          } catch (e) {
            const espera = e instanceof ErrorApi && e.code === 'LIMITE_TASA' ? Number(e.details?.reintentarEnSeg) : NaN;
            setAviso({
              tipo: 'error',
              texto: Number.isFinite(espera) && espera > 0
                ? `Ya te enviamos un enlace hace poco. Podrás pedir otro en ${duracion(espera)}.`
                : e instanceof ErrorApi && e.estado === 503
                  ? 'No pudimos registrar el envío en este momento. Tu correo sigue sin verificar; inténtalo en unos minutos.'
                  : mensajeDeError(e),
            });
          } finally {
            setEnviando(false);
          }
        }}
      >
        {enviando ? 'Enviando…' : 'Enviar el enlace de verificación'}
      </button>
      <MensajeAviso aviso={aviso} />
    </div>
  );
}

/** Secreto en Base32 de la URI otpauth, agrupado de 4 en 4 para escribirlo a mano. */
const secretoDe = (uri: string) => (new URL(uri).searchParams.get('secret') ?? '').replace(/(.{4})/g, '$1 ').trim();

/**
 * Verificación en dos pasos (TOTP). Obligatoria para la administración (ADR-099). Se activa solo al confirmar un código
 * de la aplicación de autenticación; al activarla se cierran todas las sesiones y se vuelve a ingresar con el código.
 */
export function SegundoFactorCuenta({ activo, obligatorio }: { activo: boolean; obligatorio: boolean }) {
  const id = useId();
  const router = useRouter();
  const [paso, setPaso] = useState<'inicio' | 'confirmar'>('inicio');
  const [contrasena, setContrasena] = useState('');
  const [codigo, setCodigo] = useState('');
  const [datos, setDatos] = useState<{ uriTotp: string; codigosRespaldo: string[] } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);

  if (activo) {
    return (
      <div className="ajustes-fila">
        <p>
          La verificación en dos pasos está <strong>activa</strong>: además de tu contraseña, se pide un código de tu aplicación de autenticación.
        </p>
      </div>
    );
  }

  if (paso === 'confirmar' && datos) {
    return (
      <form
        className="formulario"
        onSubmit={async (e) => {
          e.preventDefault();
          setOcupado(true);
          setAviso(null);
          try {
            await apiCliente('/auth/segundo-factor/confirmacion', { metodo: 'POST', cuerpo: { codigo } });
            // Todas las sesiones se cerraron: se vuelve a entrar, ahora con el código.
            router.push('/auth/ingresar?siguiente=/configuracion');
            router.refresh();
          } catch (er) {
            setAviso({ tipo: 'error', texto: er instanceof ErrorApi && er.estado === 401 ? 'El código no es válido. Revisa la hora de tu teléfono y vuelve a intentarlo.' : mensajeDeError(er) });
            setOcupado(false);
          }
        }}
      >
        <ol className="segundo-factor-pasos">
          <li>
            Abre tu aplicación de autenticación (Google Authenticator, Microsoft Authenticator u otra) y agrega una cuenta con esta clave:
            <code className="segundo-factor-clave">{secretoDe(datos.uriTotp)}</code>
            <a href={datos.uriTotp} className="enlace-accion">
              Abrir en la aplicación de este dispositivo
            </a>
          </li>
          <li>
            Guarda estos códigos de respaldo en un lugar seguro. Cada uno sirve una sola vez si pierdes el teléfono; no los volveremos a mostrar:
            <ul className="segundo-factor-respaldo">
              {datos.codigosRespaldo.map((c) => (
                <li key={c}>
                  <code>{c}</code>
                </li>
              ))}
            </ul>
          </li>
          <li>
            <label htmlFor={`${id}-c`}>Escribe el código de 6 dígitos que muestra la aplicación</label>
            <input id={`${id}-c`} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" minLength={6} maxLength={6} required value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} />
          </li>
        </ol>
        <p className="suave">Al activarla cerraremos todas tus sesiones y volverás a entrar con el código.</p>
        <button type="submit" className="boton boton-primario" disabled={ocupado || codigo.length !== 6} aria-busy={ocupado}>
          {ocupado ? 'Activando…' : 'Activar la verificación en dos pasos'}
        </button>
        <MensajeAviso aviso={aviso} />
      </form>
    );
  }

  return (
    <form
      className="formulario"
      onSubmit={async (e) => {
        e.preventDefault();
        setOcupado(true);
        setAviso(null);
        try {
          setDatos(await apiCliente<{ uriTotp: string; codigosRespaldo: string[] }>('/auth/segundo-factor/activacion', { metodo: 'POST', cuerpo: { contrasena } }));
          setContrasena('');
          setPaso('confirmar');
        } catch (er) {
          setAviso({ tipo: 'error', texto: er instanceof ErrorApi && er.estado === 401 ? 'La contraseña no es correcta.' : mensajeDeError(er) });
        } finally {
          setOcupado(false);
        }
      }}
    >
      <p>{obligatorio ? 'Para usar la administración debes activar la verificación en dos pasos.' : 'Protege tu cuenta pidiendo, además de la contraseña, un código de tu teléfono.'}</p>
      <div className="campo">
        <label htmlFor={`${id}-p`}>Tu contraseña actual</label>
        <input id={`${id}-p`} type="password" autoComplete="current-password" required maxLength={128} value={contrasena} onChange={(e) => setContrasena(e.target.value)} />
      </div>
      <button type="submit" className="boton boton-secundario" disabled={ocupado || !contrasena} aria-busy={ocupado}>
        {ocupado ? 'Preparando…' : 'Configurar la verificación en dos pasos'}
      </button>
      <MensajeAviso aviso={aviso} />
    </form>
  );
}
