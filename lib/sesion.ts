'use client';

import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { BUCKET_PORTADAS, aFila, hayBaseDeDatos, supabase } from './supabase';
import type { Resena } from './tipos';

export interface EstadoSesion {
  /** Hay alguien con sesión iniciada */
  sesion: Session | null;
  /** Esa persona está en la tabla duenos: puede agregar y editar */
  esDueno: boolean;
  cargando: boolean;
}

/** Sigue la sesión de Supabase y dice si quien entró es dueño del archivo */
export function useSesion(): EstadoSesion {
  const [estado, setEstado] = useState<EstadoSesion>({ sesion: null, esDueno: false, cargando: hayBaseDeDatos });

  useEffect(() => {
    if (!hayBaseDeDatos) return;
    const sb = supabase();
    let vivo = true;

    const revisar = async (sesion: Session | null) => {
      if (!sesion) {
        if (vivo) setEstado({ sesion: null, esDueno: false, cargando: false });
        return;
      }
      const { data } = await sb.from('duenos').select('user_id').eq('user_id', sesion.user.id).maybeSingle();
      if (vivo) setEstado({ sesion, esDueno: Boolean(data), cargando: false });
    };

    sb.auth.getSession().then(({ data }) => revisar(data.session));
    // Llamar a Supabase dentro del callback puede trabarse: se difiere un tick
    const { data: sub } = sb.auth.onAuthStateChange((_evento, sesion) => { setTimeout(() => revisar(sesion), 0); });
    return () => { vivo = false; sub.subscription.unsubscribe(); };
  }, []);

  return estado;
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

/** Guarda una reseña nueva (y su foto, si la subí) en Supabase. Regresa la reseña con la URL final de la foto. */
export async function guardarResena(r: Resena, foto: Blob | null): Promise<Resena> {
  const sb = supabase();
  let final = r;
  if (foto) {
    const ruta = `${r.id}.jpg`;
    const { error } = await sb.storage.from(BUCKET_PORTADAS).upload(ruta, foto, { contentType: foto.type || 'image/jpeg', upsert: true });
    if (error) throw new Error(`No se pudo subir la foto: ${error.message}`);
    final = { ...r, portada: sb.storage.from(BUCKET_PORTADAS).getPublicUrl(ruta).data.publicUrl };
  }
  const { error } = await sb.from('resenas').insert(aFila(final));
  if (error) throw new Error(`No se pudo guardar: ${error.message}`);
  return final;
}
