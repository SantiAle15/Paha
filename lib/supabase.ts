import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ConsolaId, Estado, Resena, Tipo } from './tipos';

// Son públicas a propósito (NEXT_PUBLIC_): la clave "publishable" solo permite lo que dejan las políticas
// de la base de datos (leer todo; escribir solo el dueño). La clave secreta nunca va aquí.
const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const CLAVE_SB = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** false si no hay Supabase configurado: la app usa data/resenas.json y lo agregado vive solo en memoria */
export const hayBaseDeDatos = Boolean(URL_SB && CLAVE_SB);

export const BUCKET_PORTADAS = 'portadas';

let delNavegador: SupabaseClient | null = null;

/** Cliente del navegador: guarda la sesión del dueño */
export function supabase(): SupabaseClient {
  if (!delNavegador) {
    delNavegador = createClient(URL_SB, CLAVE_SB, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'archivo-sag0-sesion' } });
  }
  return delNavegador;
}

/** Fila de la tabla public.resenas (nombres en snake_case) */
export interface FilaResena {
  id: string;
  tipo: Tipo;
  titulo: string;
  autor: string;
  anio: number | null;
  estrellas: number;
  color: string;
  tinta: string;
  estado: Estado;
  opinion: string;
  anio_archivo: number;
  progreso: number;
  nota: string;
  cap: string;
  donde: string;
  fecha: string;
  tambien_en: string[];
  consola: ConsolaId | null;
  lomo_ancho: number | null;
  lomo_alto: number | null;
  portada: string | null;
  enlace: string | null;
  temporadas: number[] | null;
}

export function deFila(f: FilaResena): Resena {
  return {
    id: f.id,
    tipo: f.tipo,
    titulo: f.titulo,
    autor: f.autor,
    anio: f.anio,
    estrellas: f.estrellas,
    color: f.color,
    tinta: f.tinta,
    estado: f.estado,
    opinion: f.opinion,
    anioArchivo: f.anio_archivo,
    progreso: f.progreso,
    nota: f.nota,
    cap: f.cap,
    donde: f.donde,
    fecha: f.fecha,
    tambienEn: f.tambien_en ?? [],
    ...(f.consola ? { consola: f.consola } : {}),
    ...(f.lomo_ancho ? { lomoAncho: f.lomo_ancho } : {}),
    ...(f.lomo_alto ? { lomoAlto: f.lomo_alto } : {}),
    portada: f.portada,
    ...(f.enlace ? { enlace: f.enlace } : {}),
    ...(f.temporadas?.length ? { temporadas: f.temporadas } : {}),
  };
}

export function aFila(r: Resena): FilaResena {
  return {
    id: r.id,
    tipo: r.tipo,
    titulo: r.titulo,
    autor: r.autor,
    anio: r.anio,
    estrellas: r.estrellas,
    color: r.color,
    tinta: r.tinta,
    estado: r.estado,
    opinion: r.opinion,
    anio_archivo: r.anioArchivo,
    progreso: r.progreso,
    nota: r.nota,
    cap: r.cap,
    donde: r.donde,
    fecha: r.fecha,
    tambien_en: r.tambienEn,
    consola: r.consola ?? null,
    lomo_ancho: r.lomoAncho ?? null,
    lomo_alto: r.lomoAlto ?? null,
    portada: r.portada ?? null,
    enlace: r.enlace ?? null,
    temporadas: r.temporadas ?? null,
  };
}

/** Lee todas las reseñas en el servidor (sin sesión: solo lectura pública). null si no hay base o falló. */
export async function leerResenas(): Promise<Resena[] | null> {
  if (!hayBaseDeDatos) return null;
  try {
    const sb = createClient(URL_SB, CLAVE_SB, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await sb.from('resenas').select('*').order('anio_archivo').order('titulo');
    if (error) throw error;
    return (data as FilaResena[]).map(deFila);
  } catch (e) {
    console.error('[supabase] no se pudieron leer las reseñas', e);
    return null;
  }
}
