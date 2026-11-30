// Solo se usa en el servidor (app/api/*): aquí viven las claves de las APIs.
import type { ConsolaId } from '../tipos';
import type { DetalleBusqueda, ResultadoBusqueda } from './tipos';

const UA = { 'User-Agent': 'ArchivoResenas/0.1 (archivo personal de reseñas)' };
const LIMITE = 8;

/** "Pokémon: Edición Rojo!" → "pokemon edicion rojo" */
export const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const anioDe = (fecha?: string | number | null) => {
  if (fecha == null || fecha === '') return null;
  const n = typeof fecha === 'number' ? fecha : Number(String(fecha).slice(0, 4));
  return Number.isFinite(n) && n > 0 ? n : null;
};

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { ...UA, ...init?.headers }, signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`${new URL(url).host} respondió ${res.status}`);
  return res.json() as Promise<T>;
}

// ---------- Música: Deezer (sin clave) ----------
// iTunes no tiene varios álbumes en su búsqueda (Nevermind, Un Verano Sin Ti); Deezer sí, y con portada de 1000 px.
// iTunes se sigue usando solo para el preview de 30 s del tocadiscos.

interface AlbumDeezer {
  id: number;
  title: string;
  link: string;
  cover_xl?: string;
  cover_big?: string;
  nb_tracks?: number;
  record_type?: string;
  artist: { name: string };
}

/** Tributos, karaokes y covers: casi nunca es lo que se busca */
const RUIDO_MUSICA = /tribute|tributo|karaoke|piano|lullaby|string quartet|in the style of|made famous|cover version|instrumental|pianoscape/i;

export async function buscarMusica(q: string): Promise<ResultadoBusqueda[]> {
  const data = await json<{ data?: AlbumDeezer[] }>(`https://api.deezer.com/search/album?q=${encodeURIComponent(q)}&limit=25`);
  const palabras = normalizar(q).split(' ');
  // Álbum completo del artista que se escribió, primero; singles y tributos, al final
  const puntaje = (r: AlbumDeezer) => {
    const artista = normalizar(r.artist.name);
    let p = 0;
    if (palabras.some((w) => w.length > 2 && artista.includes(w))) p += 4;
    if (r.record_type === 'single') p -= 3;
    if (RUIDO_MUSICA.test(r.title) || RUIDO_MUSICA.test(r.artist.name) || /various artists/i.test(r.artist.name)) p -= 6;
    return p;
  };
  const ordenados = (data.data ?? []).map((r, i) => ({ r, p: puntaje(r) - i * 0.05 })).sort((a, b) => b.p - a.p).slice(0, LIMITE);
  return ordenados.map(({ r }) => ({
    id: String(r.id),
    fuente: 'deezer' as const,
    tipo: 'vinyl' as const,
    titulo: r.title,
    autor: r.artist.name,
    anio: null, // llega con el detalle
    portada: r.cover_xl ?? r.cover_big ?? null,
    extra: [r.nb_tracks ? `${r.nb_tracks} canciones` : null, r.record_type && r.record_type !== 'album' ? r.record_type : null].filter(Boolean).join(' · ') || undefined,
    enlace: r.link,
  }));
}

export async function detalleDeezer(id: string): Promise<DetalleBusqueda> {
  const r = await json<{ release_date?: string }>(`https://api.deezer.com/album/${id}`);
  return { anio: anioDe(r.release_date) ?? undefined };
}

// ---------- Libros: Open Library (sin clave) ----------

interface LibroOL {
  key: string;
  title: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  number_of_pages_median?: number;
}

export async function buscarLibros(q: string): Promise<ResultadoBusqueda[]> {
  const campos = 'key,title,author_name,first_publish_year,cover_i,number_of_pages_median';
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=${LIMITE}&fields=${campos}`;
  const data = await json<{ docs: LibroOL[] }>(url);
  return data.docs.map((r) => ({
    id: r.key,
    fuente: 'openlibrary',
    tipo: 'book',
    titulo: r.title,
    autor: r.author_name?.slice(0, 2).join(', ') ?? '',
    anio: anioDe(r.first_publish_year),
    portada: r.cover_i ? `https://covers.openlibrary.org/b/id/${r.cover_i}-L.jpg` : null,
    extra: r.number_of_pages_median ? `${r.number_of_pages_median} páginas` : undefined,
    enlace: `https://openlibrary.org${r.key}`,
  }));
}

// ---------- Manga: MangaDex (sin clave) ----------

interface MangaMD {
  id: string;
  attributes: {
    title: Record<string, string>;
    altTitles: Record<string, string>[];
    year: number | null;
    status: string;
    lastVolume: string | null;
    lastChapter: string | null;
  };
  relationships: { type: string; attributes?: { fileName?: string; name?: string } }[];
}

const ESTADO_MD: Record<string, string> = { ongoing: 'en curso', completed: 'terminado', hiatus: 'en pausa', cancelled: 'cancelado' };

function tituloMD(a: MangaMD['attributes']) {
  // Preferir el título en español, luego inglés, luego romaji
  for (const idioma of ['es-la', 'es', 'en', 'ja-ro']) {
    const alt = a.altTitles.find((t) => t[idioma]);
    if (idioma.startsWith('es') && alt) return alt[idioma];
    if (a.title[idioma]) return a.title[idioma];
  }
  return Object.values(a.title)[0] ?? '';
}

/**
 * MangaDex primero (ahí lees), y AniList para lo que MangaDex no tiene (series con licencia, como Berserk).
 * Si un título coincide exacto, va hasta arriba.
 */
export async function buscarManga(q: string): Promise<ResultadoBusqueda[]> {
  const [md, al] = await Promise.allSettled([buscarMangaDex(q), buscarAniList(q)]);
  const lista = [
    ...(md.status === 'fulfilled' ? md.value : []),
    ...(al.status === 'fulfilled' ? al.value : []),
  ];
  if (!lista.length && md.status === 'rejected' && al.status === 'rejected') throw md.reason;
  const n = normalizar(q);
  const vistos = new Set<string>();
  return lista
    .map((r, i) => ({ r, p: (r.coincide?.some((t) => normalizar(t) === n) ? 10 : 0) - i * 0.05 }))
    .sort((a, b) => b.p - a.p)
    .map(({ r }) => r)
    .filter((r) => {
      const clave = normalizar(r.titulo);
      if (vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    })
    .slice(0, LIMITE)
    .map(({ coincide: _, ...r }) => r);
}

type ConTitulos = ResultadoBusqueda & { coincide?: string[] };

async function buscarMangaDex(q: string): Promise<ConTitulos[]> {
  const p = new URLSearchParams({ title: q, limit: String(LIMITE), 'order[followedCount]': 'desc' });
  for (const inc of ['cover_art', 'author']) p.append('includes[]', inc);
  for (const c of ['safe', 'suggestive']) p.append('contentRating[]', c);
  const data = await json<{ data: MangaMD[] }>(`https://api.mangadex.org/manga?${p}`);
  return data.data.map((m) => {
    const a = m.attributes;
    const portada = m.relationships.find((r) => r.type === 'cover_art')?.attributes?.fileName;
    const autor = m.relationships.find((r) => r.type === 'author')?.attributes?.name ?? '';
    const partes = [
      a.lastVolume ? `${a.lastVolume} tomos` : null,
      a.lastChapter ? `${a.lastChapter} caps.` : null,
      ESTADO_MD[a.status] ?? null,
    ].filter(Boolean);
    return {
      id: m.id,
      fuente: 'mangadex' as const,
      tipo: 'manga' as const,
      titulo: tituloMD(a),
      autor,
      anio: anioDe(a.year),
      portada: portada ? `https://uploads.mangadex.org/covers/${m.id}/${portada}.512.jpg` : null,
      extra: partes.join(' · ') || undefined,
      enlace: `https://mangadex.org/title/${m.id}`,
      coincide: [...Object.values(a.title), ...a.altTitles.flatMap((t) => Object.values(t))],
    };
  });
}

interface MangaAniList {
  id: number;
  title: { romaji: string | null; english: string | null; native: string | null };
  synonyms: string[];
  startDate: { year: number | null };
  status: string | null;
  volumes: number | null;
  chapters: number | null;
  coverImage: { large: string | null; extraLarge: string | null };
  siteUrl: string;
  staff: { edges: { role: string; node: { name: { full: string } } }[] };
}

const ESTADO_AL: Record<string, string> = { RELEASING: 'en curso', FINISHED: 'terminado', HIATUS: 'en pausa', CANCELLED: 'cancelado' };

async function buscarAniList(q: string): Promise<ConTitulos[]> {
  const consulta = `query ($q: String) { Page(perPage: ${LIMITE}) { media(search: $q, type: MANGA, sort: SEARCH_MATCH, isAdult: false) {
    id title { romaji english native } synonyms startDate { year } status volumes chapters coverImage { large extraLarge } siteUrl
    staff(perPage: 3) { edges { role node { name { full } } } } } } }`;
  const data = await json<{ data: { Page: { media: MangaAniList[] } } }>('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query: consulta, variables: { q } }),
  });
  return data.data.Page.media.map((m) => {
    const autor = m.staff.edges.find((e) => /story/i.test(e.role))?.node.name.full ?? m.staff.edges[0]?.node.name.full ?? '';
    const partes = [
      m.volumes ? `${m.volumes} tomos` : null,
      m.chapters ? `${m.chapters} caps.` : null,
      m.status ? ESTADO_AL[m.status] ?? null : null,
    ].filter(Boolean);
    return {
      id: `al-${m.id}`,
      fuente: 'anilist' as const,
      tipo: 'manga' as const,
      titulo: m.title.english ?? m.title.romaji ?? m.title.native ?? '',
      autor,
      anio: anioDe(m.startDate.year),
      portada: m.coverImage.extraLarge ?? m.coverImage.large,
      extra: partes.join(' · ') || undefined,
      enlace: m.siteUrl,
      coincide: [m.title.english, m.title.romaji, m.title.native, ...m.synonyms].filter((t): t is string => Boolean(t)),
    };
  });
}

// ---------- Películas y series: TMDB (clave TMDB_TOKEN) ----------

export const hayTmdb = () => Boolean(process.env.TMDB_TOKEN);

const tmdb = <T>(ruta: string) =>
  json<T>(`https://api.themoviedb.org/3${ruta}${ruta.includes('?') ? '&' : '?'}language=es-MX`, {
    headers: { Authorization: `Bearer ${process.env.TMDB_TOKEN}`, Accept: 'application/json' },
  });

interface ObraTmdb {
  id: number;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path: string | null;
  overview?: string;
}

export async function buscarTmdb(q: string, tipo: 'movie' | 'serie'): Promise<ResultadoBusqueda[]> {
  const clase = tipo === 'movie' ? 'movie' : 'tv';
  const data = await tmdb<{ results: ObraTmdb[] }>(`/search/${clase}?query=${encodeURIComponent(q)}&region=MX`);
  return data.results.slice(0, LIMITE).map((r) => ({
    id: String(r.id),
    fuente: 'tmdb',
    tipo,
    titulo: r.title ?? r.name ?? '',
    autor: '', // el director o creador llega con el detalle
    anio: anioDe(r.release_date ?? r.first_air_date),
    portada: r.poster_path ? `https://image.tmdb.org/t/p/w500${r.poster_path}` : null,
    enlace: `https://www.themoviedb.org/${clase}/${r.id}`,
  }));
}

interface ProveedoresTmdb {
  results: Record<string, { flatrate?: { provider_name: string }[]; rent?: { provider_name: string }[]; buy?: { provider_name: string }[] }>;
}

export async function detalleTmdb(id: string, tipo: 'movie' | 'serie'): Promise<DetalleBusqueda> {
  const clase = tipo === 'movie' ? 'movie' : 'tv';
  const [info, prov] = await Promise.all([
    tmdb<{
      created_by?: { name: string }[];
      credits?: { crew: { job: string; name: string }[] };
      seasons?: { season_number: number; episode_count: number }[];
    }>(`/${clase}/${id}?append_to_response=credits`),
    tmdb<ProveedoresTmdb>(`/${clase}/${id}/watch/providers`),
  ]);
  const mx = prov.results.MX;
  const tambienEn = [...new Set([...(mx?.flatrate ?? []), ...(mx?.rent ?? []), ...(mx?.buy ?? [])].map((p) => p.provider_name.replace(/ (Standard|Basic|Premium)? ?with Ads$| Amazon Channel$| Apple TV Channel$/i, '').replace(/ Standard$/, '').trim()))].slice(0, 5);
  const autor = tipo === 'movie'
    ? info.credits?.crew.filter((c) => c.job === 'Director').map((c) => c.name).slice(0, 2).join(', ')
    : info.created_by?.map((c) => c.name).slice(0, 2).join(', ');
  const temporadas = info.seasons
    ?.filter((s) => s.season_number > 0)
    .sort((a, b) => a.season_number - b.season_number)
    .map((s) => s.episode_count);
  return { autor: autor || undefined, tambienEn, temporadas };
}

// ---------- Juegos: IGDB (claves IGDB_CLIENT_ID e IGDB_CLIENT_SECRET, de Twitch) ----------

export const hayIgdb = () => Boolean(process.env.IGDB_CLIENT_ID && process.env.IGDB_CLIENT_SECRET);

let tokenIgdb: { valor: string; vence: number } | null = null;

async function tokenTwitch() {
  if (tokenIgdb && tokenIgdb.vence > Date.now() + 60_000) return tokenIgdb.valor;
  const p = new URLSearchParams({
    client_id: process.env.IGDB_CLIENT_ID!, client_secret: process.env.IGDB_CLIENT_SECRET!, grant_type: 'client_credentials',
  });
  const r = await json<{ access_token: string; expires_in: number }>(`https://id.twitch.tv/oauth2/token?${p}`, { method: 'POST' });
  tokenIgdb = { valor: r.access_token, vence: Date.now() + r.expires_in * 1000 };
  return r.access_token;
}

interface JuegoIgdb {
  id: number;
  name: string;
  slug: string;
  first_release_date?: number;
  total_rating_count?: number;
  hypes?: number;
  cover?: { image_id: string };
  platforms?: { id: number; abbreviation?: string; name: string }[];
  involved_companies?: { developer: boolean; company: { name: string } }[];
}

/** Plataformas de IGDB (por id) a las consolas del catálogo */
const PLATAFORMAS: Record<number, ConsolaId> = {
  8: 'ps2', 9: 'ps3', 48: 'ps4', 167: 'ps5',
  11: 'xbox', 12: 'x360', 49: 'xone', 169: 'xsx',
  21: 'gc', 5: 'wii', 41: 'wiiu', 130: 'sw', 508: 'sw2', 37: 'n3ds', 137: 'n3ds',
  34: 'tel', 39: 'tel', 6: 'pc', 14: 'pc', 3: 'pc',
};

export async function buscarJuegos(q: string): Promise<ResultadoBusqueda[]> {
  const token = await tokenTwitch();
  const cuerpo = `search "${q.replace(/"/g, '')}"; fields name,slug,first_release_date,total_rating_count,hypes,cover.image_id,platforms.name,platforms.abbreviation,involved_companies.developer,involved_companies.company.name; where version_parent = null; limit 30;`;
  const data = await json<JuegoIgdb[]>('https://api.igdb.com/v4/games', {
    method: 'POST',
    headers: { 'Client-ID': process.env.IGDB_CLIENT_ID!, Authorization: `Bearer ${token}`, 'Content-Type': 'text/plain' },
    body: cuerpo,
  });
  // IGDB devuelve primero fan games y homónimos viejos: los más conocidos van arriba,
  // con un empujón si el título coincide exacto
  const n = normalizar(q);
  const fama = (g: JuegoIgdb) => Math.log10(1 + (g.total_rating_count ?? 0) + (g.hypes ?? 0)) + (normalizar(g.name) === n ? 1.5 : 0) + (g.cover ? 0.3 : 0);
  const ordenados = data.map((g, i) => ({ g, p: fama(g) - i * 0.01 })).sort((a, b) => b.p - a.p).slice(0, LIMITE).map(({ g }) => g);
  return ordenados.map((g) => {
    const consolas = [...new Set((g.platforms ?? []).map((p) => PLATAFORMAS[p.id]).filter((c): c is ConsolaId => Boolean(c)))];
    const dev = g.involved_companies?.find((c) => c.developer)?.company.name ?? g.involved_companies?.[0]?.company.name ?? '';
    return {
      id: String(g.id),
      fuente: 'igdb' as const,
      tipo: 'game' as const,
      titulo: g.name,
      autor: dev,
      anio: g.first_release_date ? new Date(g.first_release_date * 1000).getUTCFullYear() : null,
      portada: g.cover ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${g.cover.image_id}.jpg` : null,
      extra: (g.platforms ?? []).map((p) => p.abbreviation ?? p.name).slice(0, 5).join(', ') || undefined,
      enlace: `https://www.igdb.com/games/${g.slug}`,
      consolas,
    };
  });
}

/** Servidores de donde se permite traer portadas (para no ser un proxy abierto) */
export const HOSTS_PORTADAS = [
  'is1-ssl.mzstatic.com', 'is2-ssl.mzstatic.com', 'is3-ssl.mzstatic.com', 'is4-ssl.mzstatic.com', 'is5-ssl.mzstatic.com',
  'covers.openlibrary.org', 'archive.org',
  'cdn-images.dzcdn.net', 'e-cdns-images.dzcdn.net',
  'uploads.mangadex.org',
  's4.anilist.co',
  'image.tmdb.org',
  'images.igdb.com',
];

export function hostPermitido(host: string) {
  return HOSTS_PORTADAS.includes(host) || host.endsWith('.archive.org') || host.endsWith('.mzstatic.com') || host.endsWith('.supabase.co');
}
