import type { Metadata } from 'next';
import { connection } from 'next/server';
import { listarArchivos } from '@/lib/supabase';
import Novedades from '@/components/Novedades';

export const metadata: Metadata = { title: 'Archivos · Paha' };

const proxy = (url: string) => (url.startsWith('/') ? url : `/api/portada?url=${encodeURIComponent(url)}`);

/** Lista de todos los archivos (perfiles) para ir a ver los estantes de otros */
export default async function Archivos() {
  await connection(); // siempre fresco: sin esto se congelaría al publicar
  const archivos = await listarArchivos();

  return (
    <main style={{ minHeight: '100vh', boxSizing: 'border-box', padding: '28px 16px 48px', color: '#F3EADB', maxWidth: 960, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
        <h1 style={{ margin: 0, fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 32, letterSpacing: 1 }}>ARCHIVOS</h1>
        <a href="/" style={{ display: 'flex', alignItems: 'center', height: 40, padding: '0 16px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.25)', fontFamily: 'var(--f-mono)', fontSize: 11, textDecoration: 'none' }}>
          ← VOLVER
        </a>
      </div>

      <Novedades />
      <h2 style={{ margin: '0 0 14px', fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 20, letterSpacing: 1 }}>TODOS LOS ARCHIVOS</h2>
      {archivos.length === 0 ? (
        <p style={{ fontFamily: 'var(--f-texto)', color: '#A99A86' }}>Todavía no hay archivos.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
          {archivos.map((a) => (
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
    </main>
  );
}
