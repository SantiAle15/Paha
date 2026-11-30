import type { NextRequest } from 'next/server';
import { hostPermitido } from '@/lib/busqueda/fuentes';

/**
 * GET /api/portada?url=… trae una portada desde su servidor original y la sirve desde el nuestro.
 * Así el navegador puede leer sus colores (canvas sin problemas de CORS) y no dependemos del hotlinking.
 * Solo acepta los servidores de las APIs que usamos.
 */
export async function GET(req: NextRequest) {
  const crudo = req.nextUrl.searchParams.get('url') ?? '';
  let url: URL;
  try {
    url = new URL(crudo);
  } catch {
    return new Response('URL inválida', { status: 400 });
  }
  if (url.protocol !== 'https:' || !hostPermitido(url.hostname)) {
    return new Response('Servidor no permitido', { status: 403 });
  }

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ArchivoResenas/0.1 (archivo personal de reseñas)' },
      signal: AbortSignal.timeout(10000),
    });
    const tipo = res.headers.get('content-type') ?? '';
    if (!res.ok || !tipo.startsWith('image/')) return new Response('Sin portada', { status: 404 });
    return new Response(res.body, {
      headers: { 'Content-Type': tipo, 'Cache-Control': 'public, max-age=604800, immutable' },
    });
  } catch {
    return new Response('No se pudo traer la portada', { status: 502 });
  }
}
