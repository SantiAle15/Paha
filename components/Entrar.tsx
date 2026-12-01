'use client';

import { useEffect, useRef, useState } from 'react';
import { crearConClave, crearPerfil, entrarConClave, mandarEnlace, ponerClave, recuperarClave, salir, type EstadoSesion } from '@/lib/sesion';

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

/** Entrar con contraseña o con enlace al correo y, la primera vez, elegir @usuario */
export default function Entrar({ sesion, onCerrar, pagina = false }: Props) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onCerrar]);

  let titulo = 'ENTRAR';
  let cuerpo: React.ReactNode;
  if (sesion.cargando) cuerpo = <p style={{ ...texto, color: '#A99A86' }}>Cargando…</p>;
  else if (!sesion.sesion) cuerpo = <Acceso onCerrar={onCerrar} />;
  else if (!sesion.perfil) {
    titulo = 'TU ARCHIVO';
    cuerpo = <ElegirUsuario sesion={sesion} onCerrar={onCerrar} />;
  } else {
    titulo = `@${sesion.perfil.usuario}`;
    cuerpo = (
      <>
        <p style={texto}>Entraste como <b>{sesion.sesion.user.email}</b>.</p>
        <PonerClave />
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button type="button" style={botonSec} onClick={async () => { await salir(); if (!pagina) onCerrar(); }}>SALIR</button>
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

function PedirCorreo({ onCerrar, correoInicial }: { onCerrar: () => void; correoInicial: string }) {
  const [correo, setCorreo] = useState(correoInicial);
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
      <p style={texto}>Te llega un enlace al correo para entrar sin contraseña. En la app instalada del iPhone no sirve: ahí entra con contraseña.</p>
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

const pestana = (activa: boolean) => ({
  flex: 1, height: 34, borderRadius: 999, border: 'none', cursor: 'pointer', fontFamily: 'var(--f-mono)', fontSize: 11, fontWeight: 700,
  background: activa ? '#F3EADB' : 'transparent', color: activa ? '#2A2520' : '#CFC3B0',
} as const);
const enlaceTexto = { border: 'none', background: 'none', padding: 0, color: '#CFC3B0', textDecoration: 'underline', fontFamily: 'var(--f-texto)', fontSize: 12, cursor: 'pointer', alignSelf: 'flex-start' } as const;

/** Sin sesión: con contraseña (entrar o crear cuenta) o con enlace al correo */
function Acceso({ onCerrar }: { onCerrar: () => void }) {
  const [modo, setModo] = useState<'clave' | 'enlace'>('clave');
  const [correo, setCorreo] = useState('');
  return (
    <>
      <div role="tablist" style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 999, background: '#1E1A16' }}>
        <button type="button" role="tab" aria-selected={modo === 'clave'} onClick={() => setModo('clave')} style={pestana(modo === 'clave')}>CONTRASEÑA</button>
        <button type="button" role="tab" aria-selected={modo === 'enlace'} onClick={() => setModo('enlace')} style={pestana(modo === 'enlace')}>ENLACE AL CORREO</button>
      </div>
      {modo === 'clave'
        ? <ConClave onCerrar={onCerrar} correo={correo} setCorreo={setCorreo} />
        : <PedirCorreo onCerrar={onCerrar} correoInicial={correo} />}
    </>
  );
}

function ConClave({ onCerrar, correo, setCorreo }: { onCerrar: () => void; correo: string; setCorreo: (c: string) => void }) {
  const [crear, setCrear] = useState(false);
  const [clave, setClave] = useState('');
  const [ver, setVer] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const correoOk = () => /^\S+@\S+\.\S+$/.test(correo.trim());

  const enviar = async () => {
    if (!correoOk()) { setError('Escribe un correo válido.'); return; }
    if (!clave) { setError('Escribe tu contraseña.'); return; }
    setOcupado(true); setError(null); setAviso(null);
    if (crear) {
      const r = await crearConClave(correo, clave);
      if (r.error) setError(r.error);
      else if (r.confirmar) {
        setAviso(`Te mandé un correo a ${correo.trim()} para confirmarlo. Ábrelo (en cualquier navegador), luego regresa aquí y toca ENTRAR con tu correo y contraseña.`);
        setCrear(false);
      }
    } else {
      const e = await entrarConClave(correo, clave);
      if (e) setError(e);
    }
    setOcupado(false);
  };

  const olvide = async () => {
    if (!correoOk()) { setError('Escribe tu correo arriba y vuelve a tocar “Olvidé mi contraseña”.'); return; }
    setOcupado(true); setError(null); setAviso(null);
    const e = await recuperarClave(correo);
    if (e) setError(e);
    else setAviso(`Te mandé un correo a ${correo.trim()}. Ábrelo y en la pestaña Cuenta escribe tu contraseña nueva.`);
    setOcupado(false);
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void enviar(); }} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <p style={texto}>{crear ? 'Crea tu cuenta para tener tu propio archivo de reseñas.' : 'Entra con tu correo y tu contraseña.'}</p>
      <input type="email" autoComplete="email" autoCapitalize="none" placeholder="tu@correo.com" aria-label="Correo" value={correo} onChange={(e) => setCorreo(e.target.value)} style={entradaEstilo} />
      <div style={{ position: 'relative' }}>
        <input
          type={ver ? 'text' : 'password'}
          autoComplete={crear ? 'new-password' : 'current-password'}
          placeholder={crear ? 'Contraseña (mínimo 8)' : 'Contraseña'}
          aria-label="Contraseña"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          style={{ ...entradaEstilo, width: '100%', boxSizing: 'border-box', paddingRight: 84 }}
        />
        <button
          type="button"
          onClick={() => setVer((v) => !v)}
          aria-label={ver ? 'Ocultar contraseña' : 'Ver contraseña'}
          style={{ position: 'absolute', right: 6, top: 6, height: 30, padding: '0 10px', border: 'none', borderRadius: 8, background: '#35302A', color: '#CFC3B0', fontFamily: 'var(--f-mono)', fontSize: 10, cursor: 'pointer' }}
        >
          {ver ? 'OCULTAR' : 'VER'}
        </button>
      </div>
      {error && <span role="alert" style={{ ...texto, fontSize: 12, color: '#FF8A7A' }}>{error}</span>}
      {aviso && <span role="status" style={{ ...texto, fontSize: 13, color: '#9FD8B5' }}>{aviso}</span>}
      {!crear && <button type="button" onClick={() => void olvide()} style={enlaceTexto}>Olvidé mi contraseña</button>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: 4 }}>
        <button type="button" onClick={onCerrar} style={botonSec}>CANCELAR</button>
        <button type="submit" disabled={ocupado} style={{ ...boton, opacity: ocupado ? 0.6 : 1 }}>{ocupado ? '…' : crear ? 'CREAR CUENTA' : 'ENTRAR'}</button>
      </div>
      <button type="button" onClick={() => { setCrear((c) => !c); setError(null); setAviso(null); }} style={{ ...enlaceTexto, alignSelf: 'center', marginTop: 4 }}>
        {crear ? '¿Ya tienes cuenta? Entra' : '¿No tienes cuenta? Créala aquí'}
      </button>
    </form>
  );
}

/** Con sesión: poner o cambiar la contraseña (para entrar desde la app del iPhone) */
function PonerClave() {
  const [abierto, setAbierto] = useState(false);
  const [clave, setClave] = useState('');
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // Llegó del correo de "olvidé mi contraseña": se abre de una vez
  useEffect(() => { if (/type=recovery/.test(window.location.hash)) setAbierto(true); }, []);

  if (!abierto) {
    return <button type="button" onClick={() => setAbierto(true)} style={enlaceTexto}>Poner o cambiar mi contraseña</button>;
  }
  const guardar = async () => {
    setOcupado(true);
    const e = await ponerClave(clave);
    setEstado(e ? { ok: false, texto: e } : { ok: true, texto: 'Listo. Ya puedes entrar con tu correo y esta contraseña, también desde la app del iPhone.' });
    if (!e) setClave('');
    setOcupado(false);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void guardar(); }} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span style={{ ...texto, fontSize: 13 }}>Contraseña nueva (mínimo 8):</span>
      <div style={{ display: 'flex', gap: 8 }}>
        <input type="password" autoComplete="new-password" aria-label="Contraseña nueva" value={clave} onChange={(e) => setClave(e.target.value)} style={{ ...entradaEstilo, flex: 1, minWidth: 0 }} />
        <button type="submit" disabled={ocupado} style={{ ...boton, opacity: ocupado ? 0.6 : 1 }}>{ocupado ? '…' : 'GUARDAR'}</button>
      </div>
      {estado && <span role="status" style={{ ...texto, fontSize: 12, color: estado.ok ? '#9FD8B5' : '#FF8A7A' }}>{estado.texto}</span>}
    </form>
  );
}
