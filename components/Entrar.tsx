'use client';

import { useEffect, useRef, useState } from 'react';
import { crearPerfil, mandarEnlace, salir, type EstadoSesion } from '@/lib/sesion';

interface Props {
  sesion: EstadoSesion;
  onCerrar: () => void;
  /** Como página (pestaña Cuenta) en vez de ventana encima */
  pagina?: boolean;
}

const texto = { fontFamily: 'var(--f-texto)', fontSize: 14, lineHeight: 1.5, color: '#E8DDCB', margin: 0 } as const;
const boton = {
  height: 40, padding: '0 18px', borderRadius: 999, border: 'none', background: '#F3EADB', color: '#2A2520',
  fontFamily: 'var(--f-mono)', fontSize: 12, fontWeight: 700, cursor: 'pointer',
} as const;
const botonSec = { ...boton, background: 'transparent', color: '#F3EADB', border: '1px solid rgba(255,255,255,0.25)' } as const;
const entradaEstilo = {
  height: 42, borderRadius: 10, border: '1px solid rgba(255,255,255,0.2)', background: '#1E1A16', color: '#F3EADB',
  padding: '0 12px', fontFamily: 'var(--f-texto)', fontSize: 16,
} as const;

/** Entrar con un enlace al correo (sin contraseña) y, la primera vez, elegir @usuario */
export default function Entrar({ sesion, onCerrar, pagina = false }: Props) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onCerrar]);

  let titulo = 'ENTRAR';
  let cuerpo: React.ReactNode;
  if (sesion.cargando) cuerpo = <p style={{ ...texto, color: '#A99A86' }}>Cargando…</p>;
  else if (!sesion.sesion) cuerpo = <PedirCorreo onCerrar={onCerrar} />;
  else if (!sesion.perfil) {
    titulo = 'TU ARCHIVO';
    cuerpo = <ElegirUsuario sesion={sesion} onCerrar={onCerrar} />;
  } else {
    titulo = `@${sesion.perfil.usuario}`;
    cuerpo = (
      <>
        <p style={texto}>Entraste como <b>{sesion.sesion.user.email}</b>.</p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button type="button" style={botonSec} onClick={async () => { await salir(); onCerrar(); }}>SALIR</button>
          <a href={`/@${sesion.perfil.usuario}`} style={{ ...boton, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>IR A MI ARCHIVO</a>
        </div>
      </>
    );
  }

  const tarjeta = (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{ width: '100%', maxWidth: 380, background: '#2A2520', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 18, padding: 24, display: 'flex', flexDirection: 'column', gap: 14, color: '#F3EADB', boxSizing: 'border-box' }}
    >
      <span style={{ fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 24, letterSpacing: 1 }}>{titulo}</span>
      {cuerpo}
    </div>
  );
  if (pagina) return tarjeta;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      onClick={onCerrar}
      style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(10,8,6,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
    >
      {tarjeta}
    </div>
  );
}

function PedirCorreo({ onCerrar }: { onCerrar: () => void }) {
  const [correo, setCorreo] = useState('');
  const [paso, setPaso] = useState<'escribir' | 'mandando' | 'enviado'>('escribir');
  const [error, setError] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  useEffect(() => { entrada.current?.focus(); }, []);

  const mandar = async () => {
    if (!/^\S+@\S+\.\S+$/.test(correo.trim())) { setError('Escribe un correo válido.'); return; }
    setPaso('mandando');
    setError(null);
    const e = await mandarEnlace(correo);
    if (e) { setError(/rate|limit/i.test(e) ? 'Ya se mandaron varios enlaces. Espera unos minutos y vuelve a intentar.' : e); setPaso('escribir'); }
    else setPaso('enviado');
  };

  if (paso === 'enviado') {
    return (
      <>
        <p style={texto}>Te mandé un enlace a <b>{correo.trim()}</b>. Ábrelo desde este mismo navegador y vas a regresar aquí ya con la sesión iniciada.</p>
        <p style={{ ...texto, fontSize: 12, color: '#A99A86' }}>Si no llega en un par de minutos, revisa la carpeta de spam.</p>
        <button type="button" style={boton} onClick={onCerrar}>ENTENDIDO</button>
      </>
    );
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); mandar(); }} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={texto}>Entra con tu correo para tener tu propio archivo de reseñas. Te llega un enlace para entrar, sin contraseña.</p>
      <input ref={entrada} type="email" autoComplete="email" placeholder="tu@correo.com" value={correo} onChange={(e) => setCorreo(e.target.value)} style={entradaEstilo} />
      {error && <span style={{ ...texto, fontSize: 12, color: '#FF8A7A' }}>{error}</span>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button type="button" onClick={onCerrar} style={botonSec}>CANCELAR</button>
        <button type="submit" disabled={paso === 'mandando'} style={{ ...boton, opacity: paso === 'mandando' ? 0.6 : 1 }}>
          {paso === 'mandando' ? 'MANDANDO…' : 'MANDAR ENLACE'}
        </button>
      </div>
    </form>
  );
}

function ElegirUsuario({ sesion, onCerrar }: { sesion: EstadoSesion; onCerrar: () => void }) {
  const [usuario, setUsuario] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  useEffect(() => { entrada.current?.focus(); }, []);

  const elegir = async () => {
    setGuardando(true);
    setError(null);
    const u = usuario.trim().replace(/^@/, '');
    const e = await crearPerfil(sesion.sesion!.user.id, u);
    if (e) { setError(e); setGuardando(false); return; }
    window.location.href = `/@${u}`;
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); elegir(); }} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={texto}>Elige tu nombre de usuario. Tu archivo va a estar en <b>/@{usuario.trim().replace(/^@/, '') || 'usuario'}</b> y ahí vas a poder agregar tus reseñas.</p>
      <div style={{ position: 'relative' }}>
        <span style={{ position: 'absolute', left: 12, top: 11, color: '#A99A86', fontFamily: 'var(--f-texto)', fontSize: 16 }}>@</span>
        <input
          ref={entrada}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={21}
          placeholder="usuario"
          value={usuario}
          onChange={(e) => setUsuario(e.target.value.replace(/\s/g, ''))}
          style={{ ...entradaEstilo, paddingLeft: 30 }}
        />
      </div>
      <span style={{ ...texto, fontSize: 12, color: '#A99A86' }}>3 a 20 letras, números o guion bajo. Por ahora no se puede cambiar.</span>
      {error && <span style={{ ...texto, fontSize: 12, color: '#FF8A7A' }}>{error}</span>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        <button type="button" onClick={async () => { await salir(); onCerrar(); }} style={botonSec}>SALIR</button>
        <button type="submit" disabled={guardando} style={{ ...boton, opacity: guardando ? 0.6 : 1 }}>{guardando ? 'GUARDANDO…' : 'CREAR MI ARCHIVO'}</button>
      </div>
    </form>
  );
}
