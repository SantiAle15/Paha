'use client';

import { useEffect, useRef, useState } from 'react';
import { borrarComentario, comentar, leerComentarios, type Comentario } from '@/lib/social';
import type { EstadoSesion } from '@/lib/sesion';
import type { Resena } from '@/lib/tipos';

interface Props {
  resena: Resena;
  sesion: EstadoSesion;
  /** Soy el dueño del archivo: puedo borrar cualquier comentario de mis reseñas */
  esMio: boolean;
  onCerrar: () => void;
  onCambio: (delta: number) => void;
  onEntrar: () => void;
}

const MONO = 'var(--f-mono)';
const TEXTO = 'var(--f-texto)';

function hace(fecha: string) {
  const s = (Date.now() - new Date(fecha).getTime()) / 1000;
  if (s < 60) return 'ahora';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 30) return `hace ${Math.floor(s / 86400)} d`;
  return new Date(fecha).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Ventana con los comentarios de una reseña */
export default function Comentarios({ resena, sesion, esMio, onCerrar, onCambio, onEntrar }: Props) {
  const [lista, setLista] = useState<Comentario[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [mandando, setMandando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  const miId = sesion.perfil?.id ?? null;

  useEffect(() => {
    let vivo = true;
    leerComentarios(resena.id).then((l) => { if (vivo) setLista(l); }).catch((e: Error) => { if (vivo) setError(e.message); });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', esc);
    return () => { vivo = false; window.removeEventListener('keydown', esc); };
  }, [resena.id, onCerrar]);

  useEffect(() => { fin.current?.scrollIntoView({ block: 'nearest' }); }, [lista?.length]);

  const mandar = async () => {
    const t = texto.trim();
    if (!t || !sesion.perfil) return;
    setMandando(true);
    setError(null);
    try {
      await comentar(resena.id, t);
      setTexto('');
      onCambio(1);
      setLista(await leerComentarios(resena.id));
    } catch (e) {
      setError((e as Error).message);
    }
    setMandando(false);
  };

  const quitar = async (c: Comentario) => {
    try {
      await borrarComentario(c.id);
      setLista((l) => l?.filter((x) => x.id !== c.id) ?? null);
      onCambio(-1);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Comentarios de ${resena.titulo}`}
      onClick={onCerrar}
      onKeyDown={(e) => e.stopPropagation()}
      style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(10,8,6,0.7)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 520, maxHeight: 'min(640px, 85vh)', margin: 'auto', background: '#2A2520', border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: 18, display: 'flex', flexDirection: 'column', color: '#F3EADB', overflow: 'hidden',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '18px 20px 12px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: 1, color: '#A99A86' }}>COMENTARIOS</span>
            <span style={{ fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 22, textTransform: 'uppercase', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{resena.titulo}</span>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            style={{ flex: 'none', width: 36, height: 36, borderRadius: '50%', border: '1px solid #5A5046', background: '#35302A', color: '#F3EADB', cursor: 'pointer' }}
          >
            ✕
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '4px 20px 12px', display: 'flex', flexDirection: 'column', gap: 14, overscrollBehavior: 'contain' }}>
          {lista === null && !error && <span style={{ fontFamily: TEXTO, fontSize: 13, color: '#A99A86' }}>Cargando…</span>}
          {lista?.length === 0 && <span style={{ fontFamily: TEXTO, fontSize: 13, color: '#A99A86' }}>Todavía nadie comenta. Sé la primera persona.</span>}
          {lista?.map((c) => {
            const puedoBorrar = c.user_id === miId || esMio || sesion.esModerador;
            return (
              <div key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <a href={`/@${c.usuario}`} style={{ fontFamily: MONO, fontSize: 12, fontWeight: 700, textDecoration: 'none' }}>@{c.usuario}</a>
                  <span style={{ fontFamily: MONO, fontSize: 10, color: '#8F8577' }}>{hace(c.creado)}</span>
                  {puedoBorrar && (
                    <button type="button" onClick={() => quitar(c)} style={{ marginLeft: 'auto', border: 'none', background: 'none', color: '#8F8577', fontFamily: MONO, fontSize: 10, cursor: 'pointer', padding: 4 }}>
                      BORRAR
                    </button>
                  )}
                </div>
                <p style={{ margin: 0, fontFamily: TEXTO, fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{c.texto}</p>
              </div>
            );
          })}
          <div ref={fin} />
        </div>

        <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {error && <span style={{ fontFamily: TEXTO, fontSize: 12, color: '#FF8A7A' }}>{error}</span>}
          {sesion.perfil ? (
            <form onSubmit={(e) => { e.preventDefault(); void mandar(); }} style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
              <textarea
                value={texto}
                onChange={(e) => setTexto(e.target.value.slice(0, 500))}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void mandar(); } }}
                rows={2}
                placeholder={`Comenta como @${sesion.perfil.usuario}…`}
                aria-label="Escribe un comentario"
                style={{ flex: 1, resize: 'none', fontSize: 16 }}
              />
              <button
                type="submit"
                disabled={mandando || !texto.trim()}
                style={{
                  flex: 'none', height: 42, padding: '0 16px', borderRadius: 999, border: 'none', fontFamily: MONO, fontSize: 12, fontWeight: 700,
                  background: texto.trim() ? '#F2B84B' : '#4A4036', color: texto.trim() ? '#1A1410' : '#8F8577', cursor: texto.trim() ? 'pointer' : 'default',
                }}
              >
                {mandando ? '…' : 'MANDAR'}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={onEntrar}
              style={{ height: 40, borderRadius: 999, border: 'none', background: '#F3EADB', color: '#2A2520', fontFamily: MONO, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
            >
              {sesion.sesion ? 'CREA TU ARCHIVO PARA COMENTAR' : 'ENTRA PARA COMENTAR'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
