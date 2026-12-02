import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { HistorialConversaciones, type Sesion, type Tema } from '@/features/aprendizaje';
import { apiServidor, sesionActual } from '@/lib/api-servidor';

export const metadata: Metadata = { title: 'Historial de conversaciones' };
export const dynamic = 'force-dynamic';

export default async function Aprendizaje() {
  if (!(await sesionActual())) redirect('/auth/ingresar?siguiente=/aprendizaje');
  const [temas, sesiones] = await Promise.all([apiServidor<Tema[]>('/espacios'), apiServidor<Sesion[]>('/tutor-ia/conversaciones')]);
  const ordenadas = [...(sesiones.datos ?? [])].sort((a, b) => b.actualizadaEn.localeCompare(a.actualizadaEn));
  return (
    <Suspense>
      <HistorialConversaciones temas={temas.datos ?? []} sesiones={ordenadas} />
    </Suspense>
  );
}
