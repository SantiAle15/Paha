import { notFound } from 'next/navigation';
import Estante from '@/components/Estante';
import { ORDEN } from '@/lib/catalogo';
import respaldo from '@/data/resenas.json';
import { USUARIO_PORTADA, hayBaseDeDatos, leerPerfil, leerResenas } from '@/lib/supabase';
import type { Resena, Tipo } from '@/lib/tipos';

/** Archivo de una persona. Sin base de datos (o si falla) muestra data/resenas.json en la portada. */
export default async function PaginaArchivo({ usuario, seccion, r }: { usuario: string; seccion?: string; r?: string }) {
  const inicial = ORDEN.includes(seccion as Tipo) ? (seccion as 'all' | Tipo) : 'manga';
  const esPortada = usuario.toLowerCase() === USUARIO_PORTADA.toLowerCase();

  if (!hayBaseDeDatos) {
    if (!esPortada) notFound();
    return <Estante key={inicial} resenas={respaldo as Resena[]} estanteInicial={inicial} />;
  }

  const perfil = await leerPerfil(usuario);
  if (!perfil) {
    if (esPortada) return <Estante key={inicial} resenas={respaldo as Resena[]} estanteInicial={inicial} />;
    notFound();
  }
  const resenas = (await leerResenas(perfil.id)) ?? (esPortada ? (respaldo as Resena[]) : []);
  return <Estante key={`${perfil.id}-${inicial}-${r ?? ''}`} resenas={resenas} estanteInicial={inicial} perfil={perfil} resenaInicial={r} />;
}
