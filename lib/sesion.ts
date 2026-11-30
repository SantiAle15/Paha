'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { BUCKET_PORTADAS, USUARIO_VALIDO, aFila, deFila, hayBaseDeDatos, supabase, type FilaResena, type Perfil } from './supabase';
import type { Resena } from './tipos';

export interface EstadoSesion {
  /** Hay alguien con sesión iniciada */
  sesion: Session | null;
  /** Su perfil (@usuario); null si todavía no elige usuario */
  perfil: Perfil | null;
  /** Moderador: puede borrar lo de cualquiera */
  esModerador: boolean;
  cargando: boolean;
  /** Vuelve a leer el perfil (después de elegir usuario) */
  recargar: () => void;
}

/** Sigue la sesión de Supabase y trae el perfil de quien entró */
export function useSesion(): EstadoSesion {
  const [estado, setEstado] = useState<Omit<EstadoSesion, 'recargar'>>({ sesion: null, perfil: null, esModerador: false, cargando: hayBaseDeDatos });
  const [vuelta, setVuelta] = useState(0);
  const recargar = useCallback(() => setVuelta((v) => v + 1), []);

  useEffect(() => {
    if (!hayBaseDeDatos) return;
    const sb = supabase();
    let vivo = true;

    const revisar = async (sesion: Session | null) => {
      if (!sesion) {
        if (vivo) setEstado({ sesion: null, perfil: null, esModerador: false, cargando: false });
        return;
      }
      const [{ data: perfil }, { data: mod }] = await Promise.all([
        sb.from('perfiles').select('id, usuario, nombre').eq('id', sesion.user.id).maybeSingle(),
        sb.from('duenos').select('user_id').eq('user_id', sesion.user.id).maybeSingle(),
      ]);
      if (vivo) setEstado({ sesion, perfil: (perfil as Perfil | null) ?? null, esModerador: Boolean(mod), cargando: false });
    };

    sb.auth.getSession().then(({ data }) => revisar(data.session));
    // Llamar a Supabase dentro del callback puede trabarse: se difiere un tick
    const { data: sub } = sb.auth.onAuthStateChange((_evento, sesion) => { setTimeout(() => revisar(sesion), 0); });
    return () => { vivo = false; sub.subscription.unsubscribe(); };
  }, [vuelta]);

  return { ...estado, recargar };
}

/** Manda el enlace para entrar sin contraseña */
export async function mandarEnlace(correo: string): Promise<string | null> {
  const { error } = await supabase().auth.signInWithOtp({
    email: correo.trim(),
    options: { emailRedirectTo: window.location.origin + window.location.pathname + window.location.search },
  });
  return error ? error.message : null;
}

export async function salir() {
  await supabase().auth.signOut();
}

/** Crea el perfil con el @usuario elegido. Regresa un mensaje de error o null. */
export async function crearPerfil(userId: string, usuario: string): Promise<string | null> {
  const u = usuario.trim().replace(/^@/, '');
  if (!USUARIO_VALIDO.test(u)) return 'Usa de 3 a 20 letras, números o guion bajo (sin espacios ni acentos).';
  const { error } = await supabase().from('perfiles').insert({ id: userId, usuario: u, nombre: u });
  if (!error) return null;
  if (error.code === '23505') return `@${u} ya está ocupado. Prueba otro.`;
  return error.message;
}

/** La parte de la ruta dentro del bucket si la portada es una foto que subí; null si viene de una API */
function rutaDeFoto(portada: string | null | undefined): string | null {
  const marca = `/storage/v1/object/public/${BUCKET_PORTADAS}/`;
  if (!portada || !portada.includes(marca)) return null;
  return decodeURIComponent(portada.split(marca)[1].split('?')[0]);
}

async function usuarioActual() {
  const { data: { user } } = await supabase().auth.getUser();
  if (!user) throw new Error('Tu sesión se cerró; vuelve a entrar');
  return user;
}

/** Sube la foto a <user_id>/<reseña>.jpg y regresa su URL pública (con versión para que no se quede la vieja en caché) */
async function subirFoto(userId: string, resenaId: string, foto: Blob): Promise<string> {
  const sb = supabase();
  const ruta = `${userId}/${resenaId}.jpg`;
  const { error } = await sb.storage.from(BUCKET_PORTADAS).upload(ruta, foto, { contentType: foto.type || 'image/jpeg', upsert: true });
  if (error) throw new Error(`No se pudo subir la foto: ${error.message}`);
  return `${sb.storage.from(BUCKET_PORTADAS).getPublicUrl(ruta).data.publicUrl}?v=${Date.now()}`;
}

/** Guarda una reseña nueva (y su foto, si la subí). Regresa la reseña con la URL final de la foto. */
export async function guardarResena(r: Resena, foto: Blob | null): Promise<Resena> {
  const user = await usuarioActual();
  const final = foto ? { ...r, portada: await subirFoto(user.id, r.id, foto) } : r;
  const { error } = await supabase().from('resenas').insert({ ...aFila(final), user_id: user.id });
  if (error) throw new Error(`No se pudo guardar: ${error.message}`);
  return final;
}

/** Guarda los cambios de una reseña mía. Si cambié de foto (o la quité por una de la API), borra la vieja. */
export async function actualizarResena(r: Resena, foto: Blob | null, portadaAnterior: string | null | undefined): Promise<Resena> {
  const user = await usuarioActual();
  const final = foto ? { ...r, portada: await subirFoto(user.id, r.id, foto) } : r;
  const { id, ...cambios } = aFila(final);
  const { data, error } = await supabase().from('resenas').update(cambios).eq('id', id).select('id');
  if (error) throw new Error(`No se pudo guardar: ${error.message}`);
  if (!data?.length) throw new Error('No se encontró la reseña o no es tuya');
  const vieja = rutaDeFoto(portadaAnterior);
  if (vieja && vieja !== rutaDeFoto(final.portada)) await supabase().storage.from(BUCKET_PORTADAS).remove([vieja]);
  return final;
}

/** Borra una reseña mía y su foto, si era subida */
export async function borrarResena(r: Resena): Promise<void> {
  await usuarioActual();
  const { data, error } = await supabase().from('resenas').delete().eq('id', r.id).select('id');
  if (error) throw new Error(`No se pudo borrar: ${error.message}`);
  if (!data?.length) throw new Error('No se encontró la reseña o no es tuya');
  const ruta = rutaDeFoto(r.portada);
  if (ruta) await supabase().storage.from(BUCKET_PORTADAS).remove([ruta]);
}

/** Mis reseñas privadas (el servidor solo manda las públicas) */
export async function leerMisPrivadas(userId: string): Promise<Resena[]> {
  const { data, error } = await supabase().from('resenas').select('*').eq('user_id', userId).eq('privada', true);
  if (error) return [];
  return (data as FilaResena[]).map(deFila);
}
