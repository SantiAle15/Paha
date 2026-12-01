'use client';

import Entrar from './Entrar';
import BarraMovil from './BarraMovil';
import { useSesion } from '@/lib/sesion';

/** Pestaña Cuenta: entrar, elegir @usuario o salir */
export default function Cuenta() {
  const sesion = useSesion();
  const volver = () => {
    if (window.history.length > 1) window.history.back();
    else window.location.href = '/';
  };
  return (
    <main style={{ minHeight: '100vh', boxSizing: 'border-box', padding: '28px 16px 48px', color: '#F3EADB', maxWidth: 480, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <h1 style={{ margin: 0, fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 32, letterSpacing: 1 }}>CUENTA</h1>
      <Entrar sesion={sesion} onCerrar={volver} pagina />
      <BarraMovil actual="cuenta" />
    </main>
  );
}
