import type { Metadata } from 'next';
import PaginaArchivo from '@/components/PaginaArchivo';

// Se llega aquí desde /@usuario (ver rewrites en next.config.ts)
type Props = { params: Promise<{ usuario: string }>; searchParams: Promise<{ seccion?: string; r?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { usuario } = await params;
  return { title: `@${decodeURIComponent(usuario)} · Paha` };
}

export default async function Archivo({ params, searchParams }: Props) {
  const [{ usuario }, { seccion, r }] = await Promise.all([params, searchParams]);
  return <PaginaArchivo usuario={decodeURIComponent(usuario)} seccion={seccion} r={r} />;
}
