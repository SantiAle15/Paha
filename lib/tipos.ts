export type Tipo = 'movie' | 'serie' | 'book' | 'game' | 'manga' | 'vinyl';

export type Estado = 'Terminado' | 'En progreso' | 'En pausa' | 'Abandonado' | 'Pendiente';

export type ConsolaId =
  | 'ps2' | 'ps3' | 'ps4' | 'ps5'
  | 'xbox' | 'x360' | 'xone' | 'xsx'
  | 'gc' | 'wii' | 'wiiu' | 'sw' | 'sw2' | 'n3ds' | 'tel' | 'pc';

/** Una reseña tal como se guarda en data/resenas.json */
export interface Resena {
  id: string;
  tipo: Tipo;
  titulo: string;
  autor: string;
  /** Año de publicación / estreno */
  anio: number | null;
  /** 0 a 5 */
  estrellas: number;
  /** Color de la portada y del lomo */
  color: string;
  /** Color del texto sobre la portada */
  tinta: string;
  estado: Estado;
  opinion: string;
  /** Año en que lo terminé o empecé: ordena el estante */
  anioArchivo: number;
  /** 0 a 1 */
  progreso: number;
  nota: string;
  cap: string;
  donde: string;
  /** Fecha en formato AAAA-MM-DD, o vacío */
  fecha: string;
  tambienEn: string[];
  /** Solo juegos */
  consola?: ConsolaId;
  /** URL de la portada (de la API o la foto que subí). Sin portada se usa el bloque de color. */
  portada?: string | null;
  /** Página del elemento en su fuente (MangaDex, TMDB, IGDB…) */
  enlace?: string;
  /** Series: episodios por temporada, [10, 8, 9] (de TMDB) */
  temporadas?: number[];
  /** Solo la ve quien la escribió */
  privada?: boolean;
  /** Opcional: tamaño propio del lomo (libros) */
  lomoAncho?: number;
  lomoAlto?: number;
}
