import type { Metadata } from 'next';
import { connection } from 'next/server';
import { listarArchivos } from '@/lib/supabase';
import Novedades from '@/components/Novedades';
import ListaArchivos from '@/components/ListaArchivos';
import BarraMovil from '@/components/BarraMovil';

export const metadata: Metadata = { title: 'Archivos · Paha' };

/** Lista de todos los archivos (perfiles) para ir a ver los estantes de otros */
export default async function Archivos() {
  await connection(); // siempre fresco: sin esto se congelaría al publicar
  const archivos = await listarArchivos();

  return (
    <main style={{ minHeight: '100vh', boxSizing: 'border-box', padding: '28px 16px 48px', color: '#F3EADB', maxWidth: 960, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
        <h1 style={{ margin: 0, fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 32, letterSpacing: 1 }}>ARCHIVOS</h1>
        <a href="/" className="solo-compu" style={{ display: 'flex', alignItems: 'center', height: 40, padding: '0 16px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.25)', fontFamily: 'var(--f-mono)', fontSize: 11, textDecoration: 'none' }}>
          ← VOLVER
        </a>
      </div>

      <ListaArchivos archivos={archivos}>
        <Novedades />
      </ListaArchivos>
      <BarraMovil actual="buscar" />
    </main>
  );
}
