import type { SVGProps } from 'react';

/**
 * Íconos propios de Mentelyx: trazo de 1,75 px sobre una cuadrícula de 20 px, color heredado (currentColor).
 * Decorativos por defecto (aria-hidden); el control que los contiene lleva el nombre accesible.
 */
const TRAZOS = {
  espacios: 'M3.5 3.5h5v5h-5zM11.5 3.5h5v5h-5zM3.5 11.5h5v5h-5zM11.5 11.5h5v5h-5z',
  conversaciones: 'M4 4.5h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H9l-3.5 3v-3H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z',
  biblioteca: 'M4 3.5v13M8 3.5v13M11.5 4.2l3.6 12.1M3 16.5h14',
  planes: 'M3.5 6.5h13v9h-13zM3.5 9.5h13M6.5 13h3',
  mas: 'M10 4v12M4 10h12',
  menu: 'M3.5 6h13M3.5 10h13M3.5 14h13',
  cerrar: 'M5 5l10 10M15 5L5 15',
  contraer: 'M3.5 3.5h13v13h-13zM8 3.5v13M12.5 8l-2 2 2 2',
  expandir: 'M3.5 3.5h13v13h-13zM8 3.5v13M10.5 8l2 2-2 2',
  enviar: 'M3.5 10L16.5 4l-4.5 12.5-2.5-5.2z',
  fuente: 'M5 2.5h6.5L15 6v11.5H5zM11.5 2.5V6H15M7.5 10h5M7.5 13h5',
  cita: 'M4 6.5h4v4H5.5L4 13.5zM11.5 6.5h4v4H13l-1.5 3z',
  salir: 'M8 4H4.5v12H8M12.5 6.5L16 10l-3.5 3.5M16 10H8',
  candado: 'M5.5 9h9v7.5h-9zM7.5 9V6.5a2.5 2.5 0 0 1 5 0V9',
  atras: 'M12 4.5L6.5 10l5.5 5.5',
  aviso: 'M10 3.5l7 12.5H3zM10 8.5v3.5M10 14.2v.3',
  info: 'M10 3.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM10 9v4.5M10 6.6v.3',
  idea: 'M7.5 14.5h5M8.5 17h3M10 3a5 5 0 0 0-3 9c.6.5 1 1.2 1 2.5h4c0-1.3.4-2 1-2.5a5 5 0 0 0-3-9z',
  listo: 'M4.5 10.5l3.5 3.5 7.5-8',
  subir: 'M10 13.5V4M6 8l4-4 4 4M4 16h12',
  historial: 'M4 10a6 6 0 1 0 1.8-4.3M4 4v3h3M10 7v3.5l2.5 1.5',
  reintentar: 'M15.5 10a5.5 5.5 0 1 1-1.6-3.9M15.5 4v3h-3',
  buscar: 'M9 3.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11zM13 13l3.5 3.5',
  cursor: 'M5 3.5l10 6-4.5 1.2L8.5 15z',
  resaltar: 'M12.5 3.5l4 4-7 7H5.5v-4zM4 17h6',
  region: 'M4 4h3M9.5 4h3M15 4h1v1M16 7.5v3M16 13v3h-1M12.5 16h-3M7 16H4v-3M4 10.5v-3',
  lazo: 'M10 4c4 0 6.5 1.8 6.5 4.2S13.5 12.5 10 12.5 3.5 10.6 3.5 8.2 6 4 10 4zM6 12c-1 1.5-.5 3 1 3.5',
  nota: 'M4.5 4.5h11v7l-4 4h-7zM11.5 15.5v-4h4',
  copiar: 'M7.5 7.5h8v9h-8zM4.5 12.5v-9h8',
  fijar: 'M10 12.5v4.5M6.5 12.5h7l-1.5-3V5h1V3.5h-6V5h1v4.5z',
  borrar: 'M4.5 6h11M8 6V4h4v2M6 6l.8 10h6.4L14 6',
  carpeta: 'M3 5.5a1 1 0 0 1 1-1h3.5l1.5 2H16a1 1 0 0 1 1 1V15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
  opciones: 'M5 10h.01M10 10h.01M15 10h.01',
  mover: 'M3 5.5a1 1 0 0 1 1-1h3.5l1.5 2H16a1 1 0 0 1 1 1V9M3 9.5V15a1 1 0 0 0 1 1h6M12 14h5M15 12l2 2-2 2',
  archivar: 'M3.5 4.5h13v3h-13zM4.5 7.5V16h11V7.5M8 10.5h4',
  editar: 'M12.5 4l3.5 3.5L8 15.5H4.5V12zM10.5 6l3.5 3.5',
  inicio: 'M3.5 9L10 3.5 16.5 9M5 8v8.5h10V8M8.5 16.5v-4.5h3v4.5',
  examen: 'M6 3.5h8v13H6zM8.5 7h3M8.5 10h3M8.5 13h1.5M4 6v8',
  ajustes: 'M10 7a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4',
  derecha: 'M8 4.5l5.5 5.5L8 15.5',
  lapiz: 'M13.5 3.5l3 3L7 16H4v-3zM11.5 5.5l3 3',
  plumon: 'M12.5 3l4.5 4.5-6.5 6.5L6 9.5zM6 9.5L3.5 16.5l7-2.5',
  borrador: 'M8.5 16.5h8M3.8 12.2l7.4-7.4a1.5 1.5 0 0 1 2.1 0l2.9 2.9a1.5 1.5 0 0 1 0 2.1l-6 6H7.3l-3.5-3.5a1.5 1.5 0 0 1 0-2.1zM7 9l4.5 4.5',
  texto: 'M4.5 5V3.5h11V5M10 3.5v13M7.5 16.5h5',
  linea: 'M4 16L16 4',
  flecha: 'M4 16L16 4M9.5 4H16v6.5',
  rectangulo: 'M3.5 5.5h13v9h-13z',
  circulo: 'M10 3.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z',
  mano: 'M7 10V5a1.2 1.2 0 0 1 2.4 0v4M9.4 9V4a1.2 1.2 0 0 1 2.4 0v5M11.8 9V5.5a1.2 1.2 0 0 1 2.4 0V11c0 3-2 5.5-5 5.5-2.2 0-3.4-1-4.6-3L3 11a1.2 1.2 0 0 1 2-1.3L7 12',
  deshacer: 'M7.5 5L4 8.5 7.5 12M4 8.5h8a4 4 0 0 1 0 8H9',
  rehacer: 'M12.5 5L16 8.5 12.5 12M16 8.5H8a4 4 0 0 0 0 8h3',
  acercar: 'M9 3.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11zM13 13l3.5 3.5M9 6.5v5M6.5 9h5',
  alejar: 'M9 3.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11zM13 13l3.5 3.5M6.5 9h5',
  ajustar: 'M3.5 7.5v-4h4M12.5 3.5h4v4M16.5 12.5v4h-4M7.5 16.5h-4v-4',
  enfocar: 'M3.5 7.5v-4h4M12.5 3.5h4v4M16.5 12.5v4h-4M7.5 16.5h-4v-4M10 7.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  pantalla: 'M3.5 7.5v-4h4M3.5 3.5L8 8M16.5 7.5v-4h-4M16.5 3.5L12 8M3.5 12.5v4h4M3.5 16.5L8 12M16.5 12.5v4h-4M16.5 16.5L12 12',
  ecuacion: 'M4 6h5M6.5 3.5v5M11.5 6h4.5M4 13.5h5M11.5 12h4.5M11.5 15h4.5',
  grafico: 'M3.5 3.5v13h13M5.5 14c2-6 4-8 6-6s2.5 2 5-3',
  diagrama: 'M3 4h5v4H3zM12 12h5v4h-5zM8 6h2.5v8H12',
  imagen: 'M3.5 4.5h13v11h-13zM3.5 13l4-4 3 3 2-2 4 4M13 7.5h.01',
  tabla: 'M3.5 4.5h13v11h-13zM3.5 8.5h13M3.5 12h13M8.5 4.5v11',
  cubo: 'M10 3l6.5 3.5v7L10 17l-6.5-3.5v-7zM10 10l6.5-3.5M10 10v7M10 10L3.5 6.5',
  detener: 'M6 6h8v8H6z',
  adjuntar: 'M14.5 9.5l-5.2 5.2a3 3 0 0 1-4.2-4.2l6-6a2 2 0 0 1 2.8 2.8l-6 6a1 1 0 0 1-1.4-1.4l5.2-5.2',
  fondo: 'M3.5 3.5h13v13h-13zM3.5 8h13M3.5 12.5h13M8 3.5v13M12.5 3.5v13',
  seleccionar: 'M4 4h3M9.5 4h3M15 4h1v1M16 7.5v3M16 13v3h-1M12.5 16h-3M7 16H4v-3M4 10.5v-3M9 9l6 2.5-2.5 1L11.5 15z',
  abajo: 'M4.5 8l5.5 5.5L15.5 8',
  sigma: 'M14.5 5V3.5h-9l5 6.5-5 6.5h9V15',
} as const;

export type NombreIcono = keyof typeof TRAZOS;

export function Icono({ nombre, tamano = 20, ...resto }: { nombre: NombreIcono; tamano?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="icono"
      {...resto}
    >
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
