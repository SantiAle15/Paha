import type { NextRequest } from 'next/server';
import { detalleDeezer, detalleTmdb, hayTmdb } from '@/lib/busqueda/fuentes';
import type { DetalleBusqueda } from '@/lib/busqueda/tipos';

/** GET /api/detalle?fuente=tmdb&tipo=serie&id=1396 → director/creador, dónde verla en México y temporadas.
 *  GET /api/detalle?fuente=deezer&id=302127 → año del álbum. */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const fuente = p.get('fuente');
  const tipo = p.get('tipo');
  const id = p.get('id') ?? '';
  if (!/^\d+$/.test(id)) return Response.json({} satisfies DetalleBusqueda);

  try {
    if (fuente === 'deezer') {
      return Response.json(await detalleDeezer(id), { headers: { 'Cache-Control': 'private, max-age=86400' } });
    }
    if (fuente === 'tmdb' && hayTmdb() && (tipo === 'movie' || tipo === 'serie')) {
      return Response.json(await detalleTmdb(id, tipo), { headers: { 'Cache-Control': 'private, max-age=3600' } });
    }
    return Response.json({} satisfies DetalleBusqueda);
  } catch (e) {
    console.error('[detalle]', e);
    return Response.json({} satisfies DetalleBusqueda, { status: 502 });
  }
}
