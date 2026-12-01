import PaginaArchivo from '@/components/PaginaArchivo';
import { USUARIO_PORTADA } from '@/lib/supabase';

/** La página principal abre el archivo de Sag0. /?seccion=vinyl abre directo en Música. */
export default async function Home({ searchParams }: { searchParams: Promise<{ seccion?: string; r?: string }> }) {
  const { seccion, r } = await searchParams;
  return <PaginaArchivo usuario={USUARIO_PORTADA} seccion={seccion} r={r} />;
}
