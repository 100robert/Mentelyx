'use client';

import { useId, useState } from 'react';
import { NIVELES_EDUCATIVOS, NOMBRE_NIVEL, type CondicionEdad, type NivelEducativo, type PerfilAcademico } from '@mentelyx/contratos';
import { apiCliente, mensajeDeError } from '@/lib/api-cliente';

/**
 * Perfil académico (RF-100, ADR-095): nivel educativo y «¿Eres mayor de edad?». Sin fecha de nacimiento. `inicial` es
 * `null` en las cuentas creadas antes de que el registro lo pidiera: entonces se pide completarlo.
 */
export function PerfilAcademicoCuenta({ inicial }: { inicial: PerfilAcademico | null }) {
  const id = useId();
  const [nivel, setNivel] = useState<NivelEducativo | ''>(inicial?.nivelEducativo ?? '');
  const [condicion, setCondicion] = useState<CondicionEdad | null>(inicial?.condicionEdad ?? null);
  const [guardado, setGuardado] = useState(inicial);
  const [estado, setEstado] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const sinCambios = guardado !== null && guardado.nivelEducativo === nivel && guardado.condicionEdad === condicion;

  return (
    <form
      className="formulario"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!nivel || !condicion) return setEstado({ tipo: 'error', texto: 'Elige tu nivel educativo y responde si eres mayor de edad.' });
        try {
          const r = await apiCliente<PerfilAcademico>('/usuarios/me/perfil-academico', { metodo: 'PUT', cuerpo: { nivelEducativo: nivel, condicionEdad: condicion } });
          setGuardado(r);
          setEstado({ tipo: 'ok', texto: 'Perfil académico guardado. El Tutor usará tu nivel desde la próxima pregunta.' });
        } catch (er) {
          setEstado({ tipo: 'error', texto: mensajeDeError(er) });
        }
      }}
    >
      <h3>Perfil académico</h3>
      {!inicial && (
        <p role="status" className="mensaje">
          Completa tu nivel educativo y tu edad para que el Tutor adapte sus explicaciones.
        </p>
      )}
      <div className="campo">
        <label htmlFor={`${id}-nivel`}>Nivel educativo</label>
        <select id={`${id}-nivel`} className="campo-corto" required value={nivel} onChange={(e) => setNivel(e.target.value as NivelEducativo)}>
          <option value="" disabled>
            Elige tu nivel
          </option>
          {NIVELES_EDUCATIVOS.map((n) => (
            <option key={n} value={n}>
              {NOMBRE_NIVEL[n]}
            </option>
          ))}
        </select>
        <p className="suave campo-ayuda">El Tutor adapta el vocabulario y la profundidad a tu nivel. No limita los temas que puedes estudiar.</p>
      </div>
      <fieldset className="campo">
        <legend>¿Eres mayor de edad (18 años o más)?</legend>
        <div className="opciones-pastilla">
          {(
            [
              ['ADULTO', 'Sí'],
              ['MENOR', 'No'],
            ] as const
          ).map(([v, t]) => (
            <label key={v} className="pastilla">
              <input type="radio" name={`${id}-edad`} checked={condicion === v} onChange={() => setCondicion(v)} /> {t}
            </label>
          ))}
        </div>
        <p className="suave campo-ayuda">No guardamos tu fecha de nacimiento ni tu edad exacta.</p>
      </fieldset>
      <button type="submit" className="boton boton-secundario" disabled={sinCambios || !nivel || !condicion}>
        Guardar el perfil académico
      </button>
      {estado && (
        <p role={estado.tipo === 'error' ? 'alert' : 'status'} className={estado.tipo === 'error' ? 'campo-error' : 'suave'}>
          {estado.texto}
        </p>
      )}
    </form>
  );
}
