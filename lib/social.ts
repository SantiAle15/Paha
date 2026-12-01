'use client';

import { useCallback, useEffect, useState } from 'react';
import { deFila, supabase, type FilaResena } from './supabase';
import type { Resena } from './tipos';

// ---------- Me gusta y número de comentarios de las reseñas de un archivo ----------

export interface Social {
  /** Me gusta por reseña */
  gustas: Record<string, number>;
  /** Reseñas a las que yo di me gusta */
  mios: Set<string>;
  /** Comentarios por reseña */
  comentarios: Record<string, number>;
  alternarGusta: (resenaId: string) => Promise<void>;
  /** Ajusta el contador después de comentar o borrar un comentario */
  sumarComentarios: (resenaId: string, delta: number) => void;
}

export function useSocial(ids: string[], miId: string | null): Social {
  const [gustas, setGustas] = useState<Record<string, number>>({});
  const [mios, setMios] = useState<Set<string>>(new Set());
  const [comentarios, setComentarios] = useState<Record<string, number>>({});
  const clave = ids.join(',');

  useEffect(() => {
    if (!ids.length) return;
    let vivo = true;
    const sb = supabase();
    Promise.all([
      sb.from('me_gusta').select('resena_id, user_id').in('resena_id', ids),
      sb.from('comentarios').select('resena_id').in('resena_id', ids),
    ]).then(([g, c]) => {
      if (!vivo) return;
      const cuenta: Record<string, number> = {};
      const yo = new Set<string>();
      for (const f of (g.data ?? []) as { resena_id: string; user_id: string }[]) {
        cuenta[f.resena_id] = (cuenta[f.resena_id] ?? 0) + 1;
        if (f.user_id === miId) yo.add(f.resena_id);
      }
      const com: Record<string, number> = {};
      for (const f of (c.data ?? []) as { resena_id: string }[]) com[f.resena_id] = (com[f.resena_id] ?? 0) + 1;
      setGustas(cuenta);
      setMios(yo);
      setComentarios(com);
    });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, miId]);

  const alternarGusta = useCallback(async (resenaId: string) => {
    if (!miId) return;
    const ya = mios.has(resenaId);
    // Se ve al instante; si falla, se regresa
    const aplicar = (dar: boolean) => {
      setMios((prev) => { const s = new Set(prev); if (dar) s.add(resenaId); else s.delete(resenaId); return s; });
      setGustas((prev) => ({ ...prev, [resenaId]: Math.max(0, (prev[resenaId] ?? 0) + (dar ? 1 : -1)) }));
    };
    aplicar(!ya);
    const sb = supabase();
    const { error } = ya
      ? await sb.from('me_gusta').delete().eq('user_id', miId).eq('resena_id', resenaId)
      : await sb.from('me_gusta').insert({ user_id: miId, resena_id: resenaId });
    if (error) aplicar(ya);
  }, [miId, mios]);

  const sumarComentarios = useCallback((resenaId: string, delta: number) => {
    setComentarios((prev) => ({ ...prev, [resenaId]: Math.max(0, (prev[resenaId] ?? 0) + delta) }));
  }, []);

  return { gustas, mios, comentarios, alternarGusta, sumarComentarios };
}

// ---------- Comentarios ----------

export interface Comentario {
  id: string;
  texto: string;
  creado: string;
  user_id: string;
  usuario: string;
}

export async function leerComentarios(resenaId: string): Promise<Comentario[]> {
  const { data, error } = await supabase()
    .from('comentarios')
    .select('id, texto, creado, user_id, perfiles(usuario)')
    .eq('resena_id', resenaId)
    .order('creado');
  if (error) throw new Error(error.message);
  return (data as unknown as (Omit<Comentario, 'usuario'> & { perfiles: { usuario: string } | null })[]).map((c) => ({
    id: c.id, texto: c.texto, creado: c.creado, user_id: c.user_id, usuario: c.perfiles?.usuario ?? '?',
  }));
}

export async function comentar(resenaId: string, texto: string): Promise<void> {
  const { error } = await supabase().from('comentarios').insert({ resena_id: resenaId, texto: texto.trim() });
  if (error) throw new Error(error.message);
}

export async function borrarComentario(id: string): Promise<void> {
  const { data, error } = await supabase().from('comentarios').delete().eq('id', id).select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('No se pudo borrar');
}

// ---------- Seguir ----------

export interface Seguir {
  seguidores: number;
  siguiendo: number;
  /** Yo sigo este archivo */
  loSigo: boolean;
  alternar: () => Promise<void>;
}

export function useSeguir(perfilId: string | null, miId: string | null): Seguir {
  const [estado, setEstado] = useState({ seguidores: 0, siguiendo: 0, loSigo: false });

  useEffect(() => {
    if (!perfilId) return;
    let vivo = true;
    const sb = supabase();
    Promise.all([
      sb.from('seguidores').select('seguidor').eq('seguido', perfilId),
      sb.from('seguidores').select('seguido', { count: 'exact', head: true }).eq('seguidor', perfilId),
    ]).then(([a, b]) => {
      if (!vivo) return;
      const lista = (a.data ?? []) as { seguidor: string }[];
      setEstado({ seguidores: lista.length, siguiendo: b.count ?? 0, loSigo: Boolean(miId && lista.some((x) => x.seguidor === miId)) });
    });
    return () => { vivo = false; };
  }, [perfilId, miId]);

  const alternar = useCallback(async () => {
    if (!perfilId || !miId || perfilId === miId) return;
    const ya = estado.loSigo;
    setEstado((e) => ({ ...e, loSigo: !ya, seguidores: e.seguidores + (ya ? -1 : 1) }));
    const sb = supabase();
    const { error } = ya
      ? await sb.from('seguidores').delete().eq('seguidor', miId).eq('seguido', perfilId)
      : await sb.from('seguidores').insert({ seguidor: miId, seguido: perfilId });
    if (error) setEstado((e) => ({ ...e, loSigo: ya, seguidores: e.seguidores + (ya ? 1 : -1) }));
  }, [perfilId, miId, estado.loSigo]);

  return { ...estado, alternar };
}

// ---------- Lo reciente de quienes sigo ----------

export interface Novedad {
  resena: Resena;
  usuario: string;
  creado: string;
}

export async function novedadesDeQuienesSigo(miId: string, limite = 24): Promise<Novedad[]> {
  const sb = supabase();
  const { data: seg } = await sb.from('seguidores').select('seguido').eq('seguidor', miId);
  const ids = ((seg ?? []) as { seguido: string }[]).map((x) => x.seguido);
  if (!ids.length) return [];
  const [{ data: filas }, { data: perfiles }] = await Promise.all([
    sb.from('resenas').select('*').in('user_id', ids).order('actualizado', { ascending: false }).limit(limite),
    sb.from('perfiles').select('id, usuario').in('id', ids),
  ]);
  const nombre = new Map(((perfiles ?? []) as { id: string; usuario: string }[]).map((p) => [p.id, p.usuario]));
  return ((filas ?? []) as (FilaResena & { user_id: string; actualizado: string })[]).map((f) => ({
    resena: deFila(f), usuario: nombre.get(f.user_id) ?? '?', creado: f.actualizado,
  }));
}
