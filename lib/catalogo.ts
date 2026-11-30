import type { ConsolaId, Estado, Tipo } from './tipos';

interface Formato {
  /** Ancho y alto del lomo en el estante */
  w: number;
  h: number;
  /** Franja del lomo y de la portada (texto, fondo, tinta) */
  band?: string;
  bb?: string;
  bi?: string;
  /** Tamaño de la portada al centro */
  ow: number;
  oh: number;
}

interface TipoInfo extends Formato {
  kind: string;
  label: string;
}

interface ConsolaInfo extends Formato {
  name: string;
  /** Color del plástico de la caja */
  plastic: string;
  band: string;
  bb: string;
  bi: string;
  /** Color de la tira de luz de la vitrina (familia de la consola); null = el color del ícono del juego */
  led: string | null;
  /** Qué hay dentro del estuche */
  medio: 'disco' | 'cartucho' | 'telefono';
}

const PS = '#2F7BFF';
const XB = '#3FD14A';
const NIN = '#FF3B30';

/** Orden de los estantes; 'all' es el estante TODO */
export const ORDEN: Array<'all' | Tipo> = ['all', 'movie', 'serie', 'book', 'game', 'manga', 'vinyl'];
export const TIPOS_LISTA: Tipo[] = ['movie', 'serie', 'book', 'game', 'manga', 'vinyl'];

export const TIPOS: Record<Tipo, TipoInfo> = {
  movie: { kind: 'Película', label: 'PELÍCULAS', w: 18, h: 150, band: 'BLU-RAY', bb: '#1F5FBF', bi: '#FFFFFF', ow: 240, oh: 310 },
  serie: { kind: 'Serie', label: 'SERIES', w: 30, h: 156, band: 'SERIE', bb: '#151515', bi: '#FFFFFF', ow: 250, oh: 310 },
  book: { kind: 'Libro', label: 'LIBROS', w: 30, h: 170, ow: 225, oh: 320 },
  // Los juegos toman su tamaño de la consola; estos valores no se usan
  game: { kind: 'Juego', label: 'JUEGOS', w: 14, h: 150, ow: 240, oh: 305 },
  manga: { kind: 'Manga', label: 'MANGA', w: 20, h: 136, band: 'VOL', bb: '#FFFFFF', bi: '#1A1410', ow: 205, oh: 295 },
  vinyl: { kind: 'Álbum', label: 'MÚSICA', w: 10, h: 176, ow: 280, oh: 280 },
};

/** Cajas por consola: tamaño del lomo, color del plástico, franja superior y tamaño de la caja al centro */
export const CONSOLAS: Record<ConsolaId, ConsolaInfo> = {
  ps2: { name: 'PlayStation 2', w: 15, h: 167, plastic: '#151515', band: 'PS2', bb: '#151515', bi: '#FFFFFF', ow: 240, oh: 335, led: PS, medio: 'disco' },
  ps3: { name: 'PlayStation 3', w: 14, h: 150, plastic: '#1E1E1E', band: 'PS3', bb: '#3A3A3A', bi: '#EDEDED', ow: 240, oh: 305, led: PS, medio: 'disco' },
  ps4: { name: 'PlayStation 4', w: 14, h: 150, plastic: '#1E56B4', band: 'PS4', bb: '#1E56B4', bi: '#FFFFFF', ow: 240, oh: 305, led: PS, medio: 'disco' },
  ps5: { name: 'PlayStation 5', w: 14, h: 150, plastic: '#2C64C6', band: 'PS5', bb: '#FFFFFF', bi: '#111111', ow: 240, oh: 305, led: PS, medio: 'disco' },
  xbox: { name: 'Xbox', w: 15, h: 167, plastic: '#151515', band: 'XBOX', bb: '#3E8E1F', bi: '#FFFFFF', ow: 240, oh: 335, led: XB, medio: 'disco' },
  x360: { name: 'Xbox 360', w: 15, h: 167, plastic: '#3A9A2B', band: 'XBOX 360', bb: '#E9EEE6', bi: '#2E7D1E', ow: 240, oh: 335, led: XB, medio: 'disco' },
  xone: { name: 'Xbox One', w: 14, h: 150, plastic: '#2F8F2A', band: 'XBOX ONE', bb: '#43A83A', bi: '#FFFFFF', ow: 240, oh: 305, led: XB, medio: 'disco' },
  xsx: { name: 'Xbox Series X|S', w: 14, h: 150, plastic: '#2F8F2A', band: 'SERIES X|S', bb: '#111111', bi: '#FFFFFF', ow: 240, oh: 305, led: XB, medio: 'disco' },
  gc: { name: 'GameCube', w: 15, h: 162, plastic: '#1A1A1A', band: 'GAMECUBE', bb: '#4B4B5A', bi: '#FFFFFF', ow: 235, oh: 325, led: NIN, medio: 'disco' },
  wii: { name: 'Wii', w: 15, h: 167, plastic: '#F2F2F2', band: 'Wii', bb: '#FFFFFF', bi: '#8A8A8A', ow: 240, oh: 335, led: NIN, medio: 'disco' },
  wiiu: { name: 'Wii U', w: 15, h: 167, plastic: '#1F7FC9', band: 'Wii U', bb: '#1F7FC9', bi: '#FFFFFF', ow: 240, oh: 335, led: NIN, medio: 'disco' },
  sw: { name: 'Nintendo Switch', w: 11, h: 150, plastic: '#D7221F', band: 'SWITCH', bb: '#D7221F', bi: '#FFFFFF', ow: 190, oh: 300, led: NIN, medio: 'cartucho' },
  sw2: { name: 'Nintendo Switch 2', w: 11, h: 150, plastic: '#C81E1B', band: 'SWITCH 2', bb: '#C81E1B', bi: '#FFFFFF', ow: 190, oh: 300, led: NIN, medio: 'cartucho' },
  // La caja más pequeña de todas, casi cuadrada, con la franja superior roja
  n3ds: { name: 'Nintendo 3DS', w: 11, h: 128, plastic: '#F4F4F2', band: '3DS', bb: '#D7221F', bi: '#FFFFFF', ow: 200, oh: 220, led: NIN, medio: 'cartucho' },
  // Los juegos de celular no tienen caja: en el estante es un teléfono delgado y negro
  tel: { name: 'Teléfono', w: 9, h: 140, plastic: '#0D0D0F', band: '', bb: '#0D0D0F', bi: '#FFFFFF', ow: 170, oh: 340, led: null, medio: 'telefono' },
  pc: { name: 'PC', w: 12, h: 150, plastic: '#2B2B2B', band: 'PC', bb: '#2B2B2B', bi: '#CFCFCF', ow: 230, oh: 305, led: '#D9E2EC', medio: 'disco' },
};

export const CONSOLAS_LISTA = Object.keys(CONSOLAS) as ConsolaId[];

export const COLOR_ESTADO: Record<Estado, string> = {
  'Terminado': '#7DD3C0',
  'En progreso': '#F2B84B',
  'En pausa': '#A7A1FF',
  'Abandonado': '#B5ADA3',
  'Pendiente': '#8EC5FF',
};

export const ESTADOS = Object.keys(COLOR_ESTADO) as Estado[];

/** Sugerencias de "Dónde" en el formulario, por tipo */
export const SUGERENCIAS_DONDE: Record<Tipo, string[]> = {
  movie: ['Cine', 'Netflix', 'Disney+', 'Prime Video', 'Max', 'Físico'],
  serie: ['Netflix', 'Disney+', 'Prime Video', 'Max', 'Crunchyroll'],
  book: ['Físico', 'Kindle', 'Google Play Libros', 'PDF'],
  game: ['Físico', 'Steam', 'PlayStation Store', 'Microsoft Store', 'eShop'],
  manga: ['Físico', 'MangaDex', 'MANGA Plus', 'Comikey'],
  vinyl: ['Spotify', 'Apple Music', 'YouTube Music', 'CD', 'Vinilo'],
};

/** Colores para portadas nuevas mientras no haya imágenes reales */
export const PALETA = ['#E2463A', '#F2A541', '#3BA99C', '#7FB7E6', '#9B7BD4', '#F28B82', '#5E9E4A', '#C9A86A', '#3F88C5', '#F2C14E'];
export const PALETA_CLARA = ['#F2A541', '#7FB7E6', '#F28B82', '#C9A86A', '#F2C14E'];

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "2023-06-02" → "2 jun 2023" */
export function formatearFecha(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${Number(m[3])} ${MESES[Number(m[2]) - 1]} ${m[1]}`;
}
