'use client';

/** Vista previa de 30 s desde la iTunes Search API (permite CORS, se llama desde el navegador) */

export interface Preview {
  url: string;
  cancion: string;
}

interface ResultadoItunes {
  trackName?: string;
  collectionName?: string;
  artistName?: string;
  previewUrl?: string;
}

const cache = new Map<string, Promise<Preview | null>>();

const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function buscarPreview(album: string, artista: string): Promise<Preview | null> {
  const clave = `${album}|${artista}`;
  const enCache = cache.get(clave);
  if (enCache) return enCache;

  const p = (async () => {
    const term = encodeURIComponent(`${artista} ${album}`.trim());
    const res = await fetch(`https://itunes.apple.com/search?term=${term}&media=music&entity=song&limit=25`);
    if (!res.ok) return null;
    const data = (await res.json()) as { results?: ResultadoItunes[] };
    const lista = (data.results ?? []).filter((r) => r.previewUrl);
    const a = normalizar(album);
    // Preferir una canción del mismo álbum
    const elegido = lista.find((r) => normalizar(r.collectionName ?? '').includes(a)) ?? lista[0];
    return elegido?.previewUrl ? { url: elegido.previewUrl, cancion: elegido.trackName ?? album } : null;
  })().catch(() => {
    cache.delete(clave); // reintentar la próxima vez si falló la red
    return null;
  });

  cache.set(clave, p);
  return p;
}
