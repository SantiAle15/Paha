'use client';

import { useEffect, useRef, useState } from 'react';
import { mandarEnlace, salir, type EstadoSesion } from '@/lib/sesion';

interface Props {
  sesion: EstadoSesion;
  onCerrar: () => void;
}

/** Ventanita para entrar con un enlace al correo (sin contraseña) */
export default function Entrar({ sesion, onCerrar }: Props) {
  const [correo, setCorreo] = useState('');
  const [paso, setPaso] = useState<'escribir' | 'mandando' | 'enviado'>('escribir');
  const [error, setError] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);

  useEffect(() => {
    entrada.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onCerrar]);

  const mandar = async () => {
    if (!/^\S+@\S+\.\S+$/.test(correo.trim())) { setError('Escribe un correo válido.'); return; }
    setPaso('mandando');
    setError(null);
    const e = await mandarEnlace(correo);
    if (e) { setError(e.includes('rate') ? 'Ya se mandaron varios enlaces. Espera unos minutos y vuelve a intentar.' : e); setPaso('escribir'); }
    else setPaso('enviado');
  };

  const texto = { fontFamily: 'var(--f-texto)', fontSize: 14, lineHeight: 1.5, color: '#E8DDCB', margin: 0 } as const;
  const boton = {
    height: 40, padding: '0 18px', borderRadius: 999, border: 'none', background: '#F3EADB', color: '#2A2520',
    fontFamily: 'var(--f-mono)', fontSize: 12, fontWeight: 700, cursor: 'pointer',
  } as const;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Entrar para editar"
      onClick={onCerrar}
      style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(10,8,6,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 380, background: '#2A2520', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 18, padding: 24, display: 'flex', flexDirection: 'column', gap: 14, color: '#F3EADB' }}
      >
        <span style={{ fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 24, letterSpacing: 1 }}>ENTRAR</span>

        {sesion.sesion && !sesion.esDueno ? (
          <>
            <p style={texto}>Entraste como <b>{sesion.sesion.user.email}</b>, pero esa cuenta no puede editar este archivo.</p>
            <button type="button" style={boton} onClick={async () => { await salir(); onCerrar(); }}>SALIR DE ESA CUENTA</button>
          </>
        ) : paso === 'enviado' ? (
          <>
            <p style={texto}>Te mandé un enlace a <b>{correo.trim()}</b>. Ábrelo desde este mismo navegador y vas a regresar aquí ya con la sesión iniciada.</p>
            <p style={{ ...texto, fontSize: 12, color: '#A99A86' }}>Si no llega en un par de minutos, revisa la carpeta de spam.</p>
            <button type="button" style={boton} onClick={onCerrar}>ENTENDIDO</button>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); mandar(); }} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={texto}>Solo el dueño puede agregar reseñas. Escribe tu correo y te llega un enlace para entrar, sin contraseña.</p>
            <input
              ref={entrada}
              type="email"
              autoComplete="email"
              placeholder="tu@correo.com"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              style={{ height: 42, borderRadius: 10, border: '1px solid rgba(255,255,255,0.2)', background: '#1E1A16', color: '#F3EADB', padding: '0 12px', fontFamily: 'var(--f-texto)', fontSize: 16 }}
            />
            {error && <span style={{ ...texto, fontSize: 12, color: '#FF8A7A' }}>{error}</span>}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" onClick={onCerrar} style={{ ...boton, background: 'transparent', color: '#F3EADB', border: '1px solid rgba(255,255,255,0.25)' }}>CANCELAR</button>
              <button type="submit" disabled={paso === 'mandando'} style={{ ...boton, opacity: paso === 'mandando' ? 0.6 : 1 }}>
                {paso === 'mandando' ? 'MANDANDO…' : 'MANDAR ENLACE'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
