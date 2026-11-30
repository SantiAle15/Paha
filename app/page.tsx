import Estante from '@/components/Estante';
import { ORDEN } from '@/lib/catalogo';
import respaldo from '@/data/resenas.json';
import { leerResenas } from '@/lib/supabase';
import type { Resena, Tipo } from '@/lib/tipos';

/** /?seccion=vinyl abre directo en Música (sirve como enlace a cada estante) */
export default async function Home({ searchParams }: { searchParams: Promise<{ seccion?: string }> }) {
  const { seccion } = await searchParams;
  const inicial = ORDEN.includes(seccion as Tipo) ? (seccion as 'all' | Tipo) : 'manga';
  // Las reseñas vienen de Supabase; si no está configurado o falla, de data/resenas.json
  const resenas = (await leerResenas()) ?? (respaldo as Resena[]);
  return <Estante key={inicial} resenas={resenas} estanteInicial={inicial} />;
}
