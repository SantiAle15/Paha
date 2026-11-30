import type { ConsolaId, Tipo } from '../tipos';

export type Fuente = 'deezer' | 'openlibrary' | 'mangadex' | 'anilist' | 'tmdb' | 'igdb';

/** Un resultado de búsqueda, igual para todas las APIs */
export interface ResultadoBusqueda {
  /** Identificador dentro de su fuente (para pedir el detalle) */
  id: string;
  fuente: Fuente;
  tipo: Tipo;
  titulo: string;
  autor: string;
  anio: number | null;
  /** URL de la portada en su servidor original (se muestra a través de /api/portada) */
  portada: string | null;
  /** Texto corto bajo el título: "12 tomos · en curso", "PS5, Switch"… */
  extra?: string;
  /** Página del elemento en su fuente (MangaDex, TMDB…) */
  enlace?: string;
  /** Solo juegos: consolas donde salió, ya traducidas a las del catálogo */
  consolas?: ConsolaId[];
}

/** Lo que trae el detalle (segunda llamada al elegir un resultado) */
export interface DetalleBusqueda {
  autor?: string;
  anio?: number;
  /** Plataformas donde está disponible en México */
  tambienEn?: string[];
  /** Series: episodios por temporada, [10, 8, 9] */
  temporadas?: number[];
}

export interface RespuestaBusqueda {
  resultados: ResultadoBusqueda[];
  /** Si falta configurar una clave, cuál (para avisarlo en el formulario) */
  falta?: string;
  error?: string;
}
