import { notFound } from 'next/navigation';
import Estante from '@/components/Estante';
import { ORDEN } from '@/lib/catalogo';
import respaldo from '@/data/resenas.json';
import { hayBaseDeDatos, leerPerfil, leerResenas } from '@/lib/supabase';
import type { Resena, Tipo } from '@/lib/tipos';

/** Archivo de una persona. Sin base de datos (desarrollo) muestra los datos de ejemplo de data/resenas.json. */
export default async function PaginaArchivo({ usuario, seccion, r }: { usuario: string; seccion?: string; r?: string }) {
  const inicial = ORDEN.includes(seccion as Tipo) ? (seccion as 'all' | Tipo) : 'manga';

  if (!hayBaseDeDatos) return <Estante key={inicial} resenas={respaldo as Resena[]} estanteInicial={inicial} />;

  const perfil = await leerPerfil(usuario);
  if (!perfil) notFound();
  const resenas = (await leerResenas(perfil.id)) ?? [];
  return <Estante key={`${perfil.id}-${inicial}-${r ?? ''}`} resenas={resenas} estanteInicial={inicial} perfil={perfil} resenaInicial={r} />;
}
