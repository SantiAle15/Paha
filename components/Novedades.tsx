'use client';

import { useEffect, useState } from 'react';
import { TIPOS } from '@/lib/catalogo';
import { useSesion } from '@/lib/sesion';
import { novedadesDeQuienesSigo, type Novedad } from '@/lib/social';

const proxy = (url: string) => (url.startsWith('/') ? url : `/api/portada?url=${encodeURIComponent(url)}`);

/** Lo más reciente de los archivos que sigo (solo con sesión) */
export default function Novedades() {
  const sesion = useSesion();
  const [lista, setLista] = useState<Novedad[] | null>(null);
  const miId = sesion.perfil?.id ?? null;

  useEffect(() => {
    if (!miId) return;
    let vivo = true;
    novedadesDeQuienesSigo(miId).then((l) => { if (vivo) setLista(l); }).catch(() => { if (vivo) setLista([]); });
    return () => { vivo = false; };
  }, [miId]);

  if (!miId) return null;

  return (
    <section aria-label="De quienes sigues" style={{ marginBottom: 36 }}>
      <h2 style={{ margin: '0 0 14px', fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 20, letterSpacing: 1 }}>DE QUIENES SIGUES</h2>
      {lista === null ? (
        <p style={{ fontFamily: 'var(--f-texto)', fontSize: 13, color: '#A99A86', margin: 0 }}>Cargando…</p>
      ) : lista.length === 0 ? (
        <p style={{ fontFamily: 'var(--f-texto)', fontSize: 13, color: '#A99A86', margin: 0 }}>
          Todavía no sigues a nadie. Entra a un archivo y dale <b>+ SEGUIR</b>; aquí vas a ver lo que vayan agregando.
        </p>
      ) : (
        <ul className="sin-barra" style={{ listStyle: 'none', margin: 0, padding: '0 0 6px', display: 'flex', gap: 14, overflowX: 'auto' }}>
          {lista.map(({ resena: r, usuario }) => (
            <li key={r.id} style={{ flex: '0 0 132px' }}>
              <a href={`/@${usuario}?r=${encodeURIComponent(r.id)}`} style={{ display: 'flex', flexDirection: 'column', gap: 6, textDecoration: 'none' }}>
                <div style={{ width: 132, height: r.tipo === 'vinyl' ? 132 : 188, borderRadius: 6, overflow: 'hidden', background: r.color, boxShadow: '0 6px 16px rgba(0,0,0,0.4)', display: 'flex', alignItems: 'flex-end', padding: r.portada ? 0 : 8, boxSizing: 'border-box' }}>
                  {r.portada
                    ? <img src={proxy(r.portada)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    : <span style={{ fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 14, color: r.tinta, textTransform: 'uppercase' }}>{r.titulo}</span>}
                </div>
                <span style={{ fontFamily: 'var(--f-mono)', fontSize: 10, color: '#A99A86' }}>@{usuario} · {TIPOS[r.tipo].kind.toUpperCase()}</span>
                <span style={{ fontFamily: 'var(--f-texto)', fontSize: 13, color: '#F3EADB', lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{r.titulo}</span>
                <span style={{ color: '#F2B84B', fontSize: 12, letterSpacing: 2 }}>{'★'.repeat(r.estrellas) + '☆'.repeat(5 - r.estrellas)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
