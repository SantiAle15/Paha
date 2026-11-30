import Estante from '@/components/Estante';
import { ORDEN } from '@/lib/catalogo';
import resenas from '@/data/resenas.json';
import type { Resena, Tipo } from '@/lib/tipos';

/** /?seccion=vinyl abre directo en Música (sirve como enlace a cada estante) */
export default async function Home({ searchParams }: { searchParams: Promise<{ seccion?: string }> }) {
  const { seccion } = await searchParams;
  const inicial = ORDEN.includes(seccion as Tipo) ? (seccion as 'all' | Tipo) : 'manga';
  return <Estante key={inicial} resenas={resenas as Resena[]} estanteInicial={inicial} />;
}
