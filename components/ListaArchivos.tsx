'use client';

import { useState } from 'react';
import type { Archivo } from '@/lib/supabase';

const proxy = (url: string) => (url.startsWith('/') ? url : `/api/portada?url=${encodeURIComponent(url)}`);
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^@/, '').trim();

/** Buscador de archivos por @usuario (no hace falta entrar) y la lista de todos */
export default function ListaArchivos({ archivos, children }: { archivos: Archivo[]; children?: React.ReactNode }) {
  const [q, setQ] = useState('');
  const buscando = norm(q).length > 0;
  const lista = buscando ? archivos.filter((a) => norm(a.usuario).includes(norm(q))) : archivos;

  return (
    <>
      <div role="search" style={{ position: 'relative', marginBottom: 28 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ position: 'absolute', left: 16, top: 15, color: '#A99A86' }}>
          <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M15.5 15.5 L20.5 20.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar un @usuario"
          aria-label="Buscar archivos por nombre de usuario"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          style={{
            width: '100%', boxSizing: 'border-box', height: 48, borderRadius: 999, border: '1px solid rgba(255,255,255,0.18)',
            background: '#2A2520', color: '#F3EADB', padding: '0 18px 0 44px', fontFamily: 'var(--f-texto)', fontSize: 16,
          }}
        />
      </div>

      {/* Lo de quienes sigo solo cuando no estoy buscando */}
      {!buscando && children}

      <h2 style={{ margin: '0 0 14px', fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 20, letterSpacing: 1 }}>
        {buscando ? `RESULTADOS (${lista.length})` : 'TODOS LOS ARCHIVOS'}
      </h2>
      {lista.length === 0 ? (
        <p style={{ fontFamily: 'var(--f-texto)', color: '#A99A86' }}>
          {buscando ? `No hay ningún archivo que se llame “${q.trim()}”.` : 'Todavía no hay archivos.'}
        </p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
          {lista.map((a) => (
            <li key={a.id}>
              <a
                href={`/@${a.usuario}`}
                style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 18, borderRadius: 16, background: '#2A2520', border: '1px solid rgba(255,255,255,0.1)', textDecoration: 'none' }}
              >
                {/* Lomos con las portadas más recientes */}
                <div aria-hidden style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 96, borderBottom: '6px solid #6B4A2E', paddingBottom: 2 }}>
                  {a.portadas.length === 0 && <span style={{ fontFamily: 'var(--f-texto)', fontSize: 12, color: '#8F8577', alignSelf: 'center' }}>Estante vacío</span>}
                  {a.portadas.map((p, i) => (
                    <img key={p} src={proxy(p)} alt="" loading="lazy" style={{ width: 'calc(20% - 5px)', maxWidth: 58, height: 82 - (i % 2) * 10, objectFit: 'cover', borderRadius: 3, boxShadow: '0 4px 10px rgba(0,0,0,0.4)' }} />
                  ))}
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 22, color: '#F3EADB' }}>@{a.usuario}</span>
                  <span style={{ fontFamily: 'var(--f-mono)', fontSize: 11, color: '#A99A86', textAlign: 'right' }}>
                    {a.total} {a.total === 1 ? 'RESEÑA' : 'RESEÑAS'} · {a.seguidores} {a.seguidores === 1 ? 'SEGUIDOR' : 'SEGUIDORES'}
                  </span>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
