/**
 * Editor científico (Entrega 1 de la especificación de refinamiento científico; diseño de interfaces, 16): plantillas
 * editables, teclado contextual, modo LaTeX y mensaje compuesto. Reutilizable fuera del Tutor (pizarra, exámenes).
 * API pública: el resto de funcionalidades importa solo desde aquí.
 *
 * Carga diferida (sección 42): el panel y el catálogo del teclado se descargan la primera vez que se abre el editor (o al
 * acercar el puntero a Σ, con `precargarEditor`). Lo que se usa al cargar la pantalla es pequeño: el modelo, el LaTeX
 * (para dibujar las fichas y recuperar las fórmulas de un texto) y la disciplina sugerida. KaTeX y mhchem van aparte.
 */
import { lazy } from 'react';
import './components/editor-cientifico.css';

const cargarEditor = () => import('./components/editor-cientifico');
export const precargarEditor = () => void cargarEditor();
export const EditorCientifico = lazy(() => cargarEditor().then((m) => ({ default: m.EditorCientifico })));

export { aLatex, aLineal, deLatex, textoPlano } from './latex';
export { aLectura } from './lectura';
export { deserializarMensaje, insertarMarca, marca, numeroLibre, partesDelMensaje, serializarMensaje, sincronizar, MAX_EXPRESIONES } from './mensaje';
export { disciplinaDeTexto, type Categoria } from './disciplina';
export type { Ranura } from './modelo';
