/** Un tema (espacio de M2) y una sesión del Tutor (conversación de M6), como los devuelve la API. */
export type Tema = { id: string; titulo: string; fuentes: number };
export type Sesion = { id: string; titulo: string; espacioId: string | null; actualizadaEn: string };
