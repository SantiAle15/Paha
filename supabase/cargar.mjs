// Sube data/resenas.json a Supabase (si una reseña ya existe, la reemplaza).
// Uso: node --env-file=.env.local supabase/cargar.mjs
import { readFileSync } from 'node:fs';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const clave = process.env.SUPABASE_SECRET_KEY;
if (!url || !clave) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY en .env.local');

// Las reseñas del archivo se cargan a nombre de este @usuario (por defecto, el de la portada)
const usuario = process.env.CARGAR_USUARIO ?? 'Sag0';
const cab = { apikey: clave, Authorization: `Bearer ${clave}` };
const [perfil] = await (await fetch(`${url}/rest/v1/perfiles?select=id&usuario=ilike.${usuario}`, { headers: cab })).json();
if (!perfil) throw new Error(`No existe el perfil @${usuario}`);

const resenas = JSON.parse(readFileSync(new URL('../data/resenas.json', import.meta.url), 'utf8'));

const filas = resenas.map((r) => ({
  id: r.id,
  user_id: perfil.id,
  tipo: r.tipo,
  titulo: r.titulo,
  autor: r.autor ?? '',
  anio: r.anio ?? null,
  estrellas: r.estrellas ?? 0,
  color: r.color,
  tinta: r.tinta,
  estado: r.estado,
  opinion: r.opinion ?? '',
  anio_archivo: r.anioArchivo,
  progreso: r.progreso ?? 0,
  nota: r.nota ?? '',
  cap: r.cap ?? '',
  donde: r.donde ?? '',
  fecha: r.fecha ?? '',
  tambien_en: r.tambienEn ?? [],
  consola: r.consola ?? null,
  lomo_ancho: r.lomoAncho ?? null,
  lomo_alto: r.lomoAlto ?? null,
  portada: r.portada ?? null,
  enlace: r.enlace ?? null,
  temporadas: r.temporadas ?? null,
}));

const res = await fetch(`${url}/rest/v1/resenas?on_conflict=id`, {
  method: 'POST',
  headers: {
    apikey: clave,
    Authorization: `Bearer ${clave}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=minimal',
  },
  body: JSON.stringify(filas),
});
if (!res.ok) throw new Error(`Supabase respondió ${res.status}: ${await res.text()}`);
console.log(`Listo: ${filas.length} reseñas en Supabase.`);
