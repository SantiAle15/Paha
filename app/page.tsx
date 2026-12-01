import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import PaginaArchivo from '@/components/PaginaArchivo';
import Estante from '@/components/Estante';
import { COOKIE_USUARIO, hayBaseDeDatos, leerPerfil } from '@/lib/supabase';

/**
 * Portada. Si la cuenta está recordada, lleva directo a mi archivo (con ?seccion= y ?r= si vienen).
 * Si no, un estante vacío para entrar o buscar archivos. Sin base de datos muestra los datos de ejemplo.
 */
export default async function Home({ searchParams }: { searchParams: Promise<{ seccion?: string; r?: string }> }) {
  const { seccion, r } = await searchParams;
  if (!hayBaseDeDatos) return <PaginaArchivo usuario="" seccion={seccion} r={r} />;

  const usuario = (await cookies()).get(COOKIE_USUARIO)?.value;
  if (usuario && (await leerPerfil(usuario))) {
    const q = new URLSearchParams();
    if (seccion) q.set('seccion', seccion);
    if (r) q.set('r', r);
    redirect(`/@${usuario}${q.size ? `?${q}` : ''}`);
  }
  return <Estante resenas={[]} />;
}
