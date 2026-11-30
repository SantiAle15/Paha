import type { NextRequest } from 'next/server';
import { buscarJuegos, buscarLibros, buscarManga, buscarMusica, buscarTmdb, hayIgdb, hayTmdb } from '@/lib/busqueda/fuentes';
import type { RespuestaBusqueda } from '@/lib/busqueda/tipos';
import type { Tipo } from '@/lib/tipos';

/** GET /api/buscar?tipo=manga&q=chainsaw → resultados con portada, autor y año */
export async function GET(req: NextRequest) {
  const tipo = req.nextUrl.searchParams.get('tipo') as Tipo | null;
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 100);
  if (!tipo || q.length < 2) return Response.json({ resultados: [] } satisfies RespuestaBusqueda);

  try {
    let r: RespuestaBusqueda;
    switch (tipo) {
      case 'vinyl': r = { resultados: await buscarMusica(q) }; break;
      case 'book': r = { resultados: await buscarLibros(q) }; break;
      case 'manga': r = { resultados: await buscarManga(q) }; break;
      case 'movie':
      case 'serie':
        r = hayTmdb() ? { resultados: await buscarTmdb(q, tipo) } : { resultados: [], falta: 'TMDB' };
        break;
      case 'game':
        r = hayIgdb() ? { resultados: await buscarJuegos(q) } : { resultados: [], falta: 'IGDB' };
        break;
      default:
        r = { resultados: [] };
    }
    return Response.json(r, { headers: { 'Cache-Control': 'private, max-age=300' } });
  } catch (e) {
    console.error('[buscar]', e);
    return Response.json({ resultados: [], error: 'No se pudo buscar ahora. Intenta de nuevo o sube tu foto.' } satisfies RespuestaBusqueda, { status: 502 });
  }
}
