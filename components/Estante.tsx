'use client';

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import {
  COLOR_ESTADO, CONSOLAS, CONSOLAS_LISTA, ORDEN, PALETA, PALETA_CLARA, TIPOS, formatearFecha,
} from '@/lib/catalogo';
import { agruparEstantes, anunciar, matiz, prepararItems, type Item } from '@/lib/items';
import { guardarPreferenciaSonido, leerPreferenciaSonido } from '@/lib/sonido';
import type { ConsolaId, Resena, Tipo } from '@/lib/tipos';
import Exhibidor from './aparatos/Exhibidor';
import Fichero from './aparatos/Fichero';
import Proyector from './aparatos/Proyector';
import Tele from './aparatos/Tele';
import Tocadiscos from './aparatos/Tocadiscos';
import Vitrina from './aparatos/Vitrina';
import { Arte } from './aparatos/Arte';
import FormularioAgregar, { type FormularioDatos } from './FormularioAgregar';
import Entrar from './Entrar';
import Comentarios from './Comentarios';
import BarraMovil from './BarraMovil';
import { useSeguir, useSocial } from '@/lib/social';
import { hayBaseDeDatos, type Perfil } from '@/lib/supabase';
import { actualizarResena, borrarResena, guardarResena, leerMisPrivadas, useSesion } from '@/lib/sesion';

/** Secciones que ya tienen su aparato. Las demás muestran la portada mientras tanto. */
const CON_APARATO: Array<'all' | Tipo> = ['vinyl', 'movie', 'serie', 'book', 'manga', 'game'];

const ALTO_ESTANTE = 250;
const T_TITULO = 'var(--f-titulo)';
const T_MONO = 'var(--f-mono)';
const T_TEXTO = 'var(--f-texto)';
const EASE = 'cubic-bezier(0.2,0.8,0.2,1)';

const nombreEstante = (n: number) => (ORDEN[n] === 'all' ? 'TODO' : TIPOS[ORDEN[n] as Tipo].label);

interface Props {
  resenas: Resena[];
  estanteInicial?: 'all' | Tipo;
  /** De quién es este archivo (null sin base de datos) */
  perfil?: Perfil | null;
  /** Abrir directo en esta reseña (enlace ?r=id) */
  resenaInicial?: string;
}

export default function Estante({ resenas, estanteInicial = 'all', perfil = null, resenaInicial }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [todas, setTodas] = useState<Resena[]>(resenas);
  /** Reseña que se está editando (el formulario abre con sus datos) */
  const [editando, setEditando] = useState<Resena | null>(null);
  /** id de la reseña que pide confirmar el borrado */
  const [confirmarBorrar, setConfirmarBorrar] = useState<string | null>(null);
  const [consolas, setConsolas] = useState<Record<string, ConsolaId>>({});
  const [hover, setHover] = useState<string | null>(null);
  const [agregando, setAgregando] = useState(false);
  const sesion = useSesion();
  const [entrando, setEntrando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  // Sin base de datos se puede agregar (vive en memoria); con base, solo quien es dueño de este archivo
  const esMio = Boolean(perfil && sesion.perfil && sesion.perfil.id === perfil.id);
  const miId = sesion.perfil?.id ?? null;
  /** Reseña con la ventana de comentarios abierta */
  const [comentando, setComentando] = useState<string | null>(null);
  const puedeEditar = !hayBaseDeDatos || esMio;

  // El servidor solo manda las públicas: si el archivo es mío, traigo también mis privadas
  useEffect(() => {
    if (!esMio || !perfil) return;
    let vivo = true;
    leerMisPrivadas(perfil.id).then((privadas) => {
      if (!vivo || !privadas.length) return;
      setTodas((prev) => [...prev, ...privadas.filter((p) => !prev.some((x) => x.id === p.id))]);
    });
    return () => { vivo = false; };
  }, [esMio, perfil]);
  const [tipoFormulario, setTipoFormulario] = useState<Tipo>('manga');
  // phase 0 = portada guardada (girada y abajo); 1 = portada fuera, al centro
  const [phase, setPhase] = useState(1);
  const [nav, setNav] = useState(() => {
    const pedida = resenaInicial ? resenas.find((r) => r.id === resenaInicial) : undefined;
    // Un enlace a una reseña abre en su sección
    const shelf = Math.max(0, ORDEN.indexOf(pedida ? pedida.tipo : estanteInicial));
    const lista = agruparEstantes(prepararItems(resenas, {}))[shelf];
    const sel = pedida?.id ?? lista[lista.length - 1]?.id ?? resenas[0]?.id ?? '';
    return { shelf, sel, last: { [shelf]: sel } as Record<number, string> };
  });

  const [sonido, setSonido] = useState(false);
  const reducir = useReducedMotion() ?? false;
  const flash = useMotionValue(0);

  const items = prepararItems(todas, consolas);
  const social = useSocial(hayBaseDeDatos ? todas.map((x) => x.id) : [], miId);
  const seguir = useSeguir(hayBaseDeDatos ? perfil?.id ?? null : null, miId);
  const estantes = agruparEstantes(items);
  const seccion = ORDEN[nav.shelf];
  const tieneAparato = CON_APARATO.includes(seccion);

  // En el cel, la pestaña activa se recorre al centro de la barra
  useEffect(() => {
    const barra = document.querySelector<HTMLElement>('.pestanas-movil');
    const activa = barra?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!barra || !activa || !barra.clientWidth) return;
    barra.scrollTo({ left: activa.offsetLeft - (barra.clientWidth - activa.clientWidth) / 2, behavior: 'smooth' });
  }, [nav.shelf]);


  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
    setSonido(leerPreferenciaSonido());
    return () => clearTimeout(timer.current);
  }, []);

  const alternarSonido = () => {
    const v = !sonido;
    setSonido(v);
    guardarPreferenciaSonido(v);
  };

  /** El aparato giró: cambia la selección sin la animación de sacar la portada */
  const seleccionar = (id: string) => {
    setNav((prev) => ({ ...prev, sel: id, last: { ...prev.last, [prev.shelf]: id } }));
  };

  /** Golpe de graves: flash muy sutil de todo el fondo */
  const golpe = (fuerza: number) => {
    flash.jump(0.05 + fuerza * 0.07);
    animate(flash, 0, { duration: 0.55, ease: 'easeOut' });
  };

  const enfocar = () => rootRef.current?.focus({ preventScroll: true });

  /** Cambia la selección con la animación de sacar la portada */
  const sacar = (shelf: number, sel: string) => {
    clearTimeout(timer.current);
    setNav((prev) => ({ shelf, sel, last: { ...prev.last, [shelf]: sel } }));
    setPhase(0);
    timer.current = setTimeout(() => setPhase(1), 40);
  };

  const elegir = (id: string, shelf: number) => {
    sacar(shelf, id);
    enfocar();
  };

  const irEstante = (n: number) => {
    const shelf = (n + ORDEN.length) % ORDEN.length;
    const lista = estantes[shelf];
    const destino = lista.find((x) => x.id === nav.last[shelf]) || lista[lista.length - 1];
    if (!destino) {
      setNav((prev) => ({ ...prev, shelf }));
      return;
    }
    sacar(shelf, destino.id);
  };

  const recorrer = (dir: 1 | -1) => {
    const lista = estantes[nav.shelf];
    if (!lista.length) return;
    const idx = lista.findIndex((x) => x.id === nav.sel);
    const next = idx < 0 ? (dir > 0 ? 0 : lista.length - 1) : (idx + dir + lista.length) % lista.length;
    elegir(lista[next].id, nav.shelf);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (agregando) {
      if (e.key === 'Escape') cerrarFormulario();
      return;
    }
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const acciones: Record<string, () => void> = {
      ArrowUp: () => irEstante(nav.shelf - 1),
      ArrowDown: () => irEstante(nav.shelf + 1),
      // Con aparato, ← → los maneja useCarrusel (con aceleración e imán)
      ...(tieneAparato ? {} : { ArrowLeft: () => recorrer(-1), ArrowRight: () => recorrer(1) }),
    };
    const accion = acciones[e.key];
    if (accion) {
      e.preventDefault();
      accion();
    }
  };

  // Si el foco quedó en <body> (por ejemplo, al cerrar la sala de cine), el teclado sigue funcionando
  const onKeyRef = useRef(onKey);
  onKeyRef.current = onKey;
  useEffect(() => {
    const enBody = (e: globalThis.KeyboardEvent) => {
      if (e.target === document.body) onKeyRef.current(e as unknown as KeyboardEvent<HTMLDivElement>);
    };
    window.addEventListener('keydown', enBody);
    return () => window.removeEventListener('keydown', enBody);
  }, []);

  const abrirFormulario = () => {
    if (!puedeEditar) { setEntrando(true); return; }
    const t = ORDEN[nav.shelf];
    setTipoFormulario(t === 'all' ? 'manga' : t);
    setEditando(null);
    setAgregando(true);
  };

  // La pestaña Agregar desde otra página llega con ?agregar=1
  const abrirRef = useRef(abrirFormulario);
  abrirRef.current = abrirFormulario;
  useEffect(() => {
    if (!esMio) return;
    const u = new URL(window.location.href);
    if (u.searchParams.get('agregar') !== '1') return;
    u.searchParams.delete('agregar');
    window.history.replaceState(null, '', u.pathname + u.search);
    abrirRef.current();
  }, [esMio]);

  const cerrarFormulario = () => {
    setAgregando(false);
    setEditando(null);
    enfocar();
  };

  const avisoBreve = (texto: string) => {
    setAviso(texto);
    setTimeout(() => setAviso((a) => (a === texto ? null : a)), 2500);
  };

  const guardar = (fm: FormularioDatos) => {
    const previa = editando;
    const color = fm.color ?? previa?.color ?? PALETA[(fm.titulo.length + todas.length) % PALETA.length];
    const datos: Resena = {
      id: previa?.id ?? (typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `nueva-${Date.now()}`),
      tipo: fm.tipo,
      titulo: fm.titulo.trim(),
      autor: fm.autor.trim(),
      anio: fm.anio,
      estrellas: fm.estrellas,
      color,
      tinta: fm.tinta ?? previa?.tinta ?? (PALETA_CLARA.includes(color) ? '#1A1410' : '#FFFFFF'),
      estado: fm.estado,
      opinion: fm.opinion.trim(),
      anioArchivo: fm.fecha ? Number(fm.fecha.slice(0, 4)) : previa?.anioArchivo ?? new Date().getFullYear(),
      progreso: fm.progreso,
      nota: fm.nota.trim(),
      cap: fm.cap.trim(),
      donde: fm.donde.trim(),
      fecha: fm.fecha,
      tambienEn: fm.tambienEn,
      portada: fm.portada,
      enlace: fm.enlace || undefined,
      temporadas: fm.temporadas,
      privada: fm.privada,
      ...(fm.tipo === 'game' ? { consola: fm.consola } : {}),
      ...(previa?.lomoAncho ? { lomoAncho: previa.lomoAncho } : {}),
      ...(previa?.lomoAlto ? { lomoAlto: previa.lomoAlto } : {}),
    };
    setTodas((prev) => (previa ? prev.map((x) => (x.id === datos.id ? datos : x)) : [...prev, datos]));
    setAgregando(false);
    setEditando(null);
    if (hayBaseDeDatos) {
      setAviso('Guardando…');
      (previa ? actualizarResena(datos, fm.foto, previa.portada) : guardarResena(datos, fm.foto))
        .then((final) => {
          setTodas((prev) => prev.map((x) => (x.id === final.id ? final : x)));
          avisoBreve(previa ? 'Cambios guardados ✓' : 'Guardada ✓');
        })
        .catch((e: Error) => setAviso(`${e.message}. Se ve aquí, pero se perderá al recargar.`));
    }
    sacar(ORDEN.indexOf(fm.tipo), datos.id);
    enfocar();
  };

  const editar = (r: Resena) => {
    setConfirmarBorrar(null);
    setEditando(r);
    setAgregando(true);
  };

  const borrar = (r: Resena) => {
    // Después de borrar, sale el lomo de al lado en el mismo estante
    const estante = estantes[nav.shelf];
    const i = estante.findIndex((x) => x.id === r.id);
    const vecino = estante[i + 1] ?? estante[i - 1];
    setTodas((prev) => prev.filter((x) => x.id !== r.id));
    setConfirmarBorrar(null);
    if (vecino) sacar(nav.shelf, vecino.id);
    if (hayBaseDeDatos) {
      setAviso('Borrando…');
      borrarResena(r)
        .then(() => avisoBreve(`"${r.titulo}" borrada`))
        .catch((e: Error) => {
          setTodas((prev) => [...prev, r]);
          setAviso(e.message);
        });
    }
    enfocar();
  };

  // ---------- Selección actual ----------
  const cur = items.find((x) => x.id === nav.sel) || items[0];

  // Portada (/) con la sesión abierta pero sin la cookie todavía: a mi archivo
  const esPortada = hayBaseDeDatos && !perfil;
  const miUsuario = sesion.perfil?.usuario;
  useEffect(() => {
    if (esPortada && miUsuario) window.location.replace(`/@${miUsuario}${window.location.search}`);
  }, [esPortada, miUsuario]);

  if (!cur) {
    const nombre = perfil ? `@${perfil.usuario}` : 'Este archivo';
    return (
      <div style={{ minHeight: '100vh', color: '#F3EADB', fontFamily: T_MONO, padding: 28, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 18, alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
        <span style={{ fontFamily: T_TITULO, fontWeight: 700, fontSize: 34, letterSpacing: 2 }}>PAHA</span>
        {perfil && <span style={{ fontSize: 13, color: '#CFC3B0', marginTop: -10 }}>@{perfil.usuario}</span>}
        <p style={{ margin: 0, fontFamily: T_TEXTO, fontSize: 15, color: '#C9BCA8', maxWidth: 360, lineHeight: 1.5 }}>
          {esPortada
            ? (sesion.cargando || miUsuario ? 'Abriendo tu archivo…' : 'Tu archivo de reseñas de películas, series, libros, juegos, manga y música. Entra para empezar el tuyo o busca el de alguien más.')
            : puedeEditar ? 'Tu archivo está vacío. Agrega tu primera reseña: una película, un disco, un libro, un juego…' : `${nombre} todavía no tiene reseñas.`}
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          {esPortada && !sesion.cargando && !miUsuario && (
            <button type="button" onClick={() => setEntrando(true)} style={{ height: 40, padding: '0 18px', borderRadius: 999, border: 'none', background: '#F3EADB', color: '#2A2520', fontFamily: T_MONO, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
              {sesion.sesion ? 'CREAR MI ARCHIVO' : 'ENTRAR O CREAR CUENTA'}
            </button>
          )}
          {hayBaseDeDatos && <a href="/archivos" style={{ display: 'flex', alignItems: 'center', height: 40, padding: '0 16px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.25)', color: '#F3EADB', fontSize: 11, textDecoration: 'none' }}>{esPortada ? 'BUSCAR ARCHIVOS' : 'VER OTROS ARCHIVOS'}</a>}
          {puedeEditar && (
            <button type="button" onClick={abrirFormulario} style={{ height: 40, padding: '0 18px', borderRadius: 999, border: 'none', background: '#F3EADB', color: '#2A2520', fontFamily: T_MONO, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
              + AGREGAR
            </button>
          )}
        </div>
        {agregando && <FormularioAgregar key={editando?.id ?? 'nueva'} tipoInicial={tipoFormulario} inicial={editando ?? undefined} onCerrar={cerrarFormulario} onGuardar={guardar} />}
        <BarraMovil actual="estante" onAgregar={puedeEditar ? abrirFormulario : undefined} onCuenta={() => setEntrando(true)} />
        {entrando && <Entrar sesion={sesion} onCerrar={() => setEntrando(false)} />}
      </div>
    );
  }

  const esVinilo = cur.tipo === 'vinyl';
  const esJuego = cur.tipo === 'game';
  const consolaActual = cur.consolaId ? CONSOLAS[cur.consolaId] : null;
  const kindName = consolaActual ? `Juego · ${consolaActual.name}` : TIPOS[cur.tipo].kind;
  const meta = [kindName, cur.autor, cur.anio].filter(Boolean).join(' · ').toUpperCase();
  const colorEstado = COLOR_ESTADO[cur.estado] || '#B5ADA3';
  const pct = Math.round(cur.progreso * 100);

  const blob: CSSProperties = {
    position: 'absolute', borderRadius: '50%', filter: 'blur(90px)', pointerEvents: 'none', transition: 'background 0.8s',
  };
  const vacio: CSSProperties = { color: '#8F8577', fontFamily: T_TEXTO, fontSize: 14, letterSpacing: 0 };
  const valor: CSSProperties = { color: '#F3EADB', fontFamily: T_TEXTO, fontSize: 14, letterSpacing: 0 };
  const botonPrincipal: CSSProperties = {
    display: 'flex', alignItems: 'center', gap: 8, height: 40, padding: '0 16px', borderRadius: 999, border: 'none', boxSizing: 'border-box',
    background: '#F3EADB', color: '#2A2520', fontFamily: T_MONO, fontSize: 12, fontWeight: 700, cursor: 'pointer',
  };
  const botonContorno: CSSProperties = {
    display: 'flex', alignItems: 'center', height: 40, padding: '0 14px', borderRadius: 999, boxSizing: 'border-box',
    border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(18,14,11,0.45)', color: '#F3EADB', fontFamily: T_MONO, fontSize: 11, cursor: 'pointer',
  };
  const botonChico: CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 6, height: 32, padding: '0 12px', borderRadius: 999,
    border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(18,14,11,0.35)', color: '#F3EADB', fontFamily: T_MONO, fontSize: 11, cursor: 'pointer',
  };
  const pestanas = (clase: string) => (
    <nav aria-label="Estantes" className={`${clase} sin-barra`}>
      {ORDEN.map((t, n) => {
        const activo = n === nav.shelf;
        return (
          <button
            key={t}
            onClick={() => irEstante(n)}
            aria-pressed={activo}
            style={{
              height: 36, padding: '0 14px', borderRadius: 999, cursor: 'pointer', fontFamily: T_MONO, fontSize: 11,
              fontWeight: 700, letterSpacing: 0.5, flex: 'none',
              ...(activo
                ? { background: '#F3EADB', color: '#2A2520', border: '1px solid #F3EADB' }
                : { background: 'rgba(18,14,11,0.45)', color: '#F3EADB', border: '1px solid rgba(255,255,255,0.2)' }),
            }}
          >
            {nombreEstante(n)}
          </button>
        );
      })}
    </nav>
  );
  const campo = (v: string) => <span style={v ? valor : vacio}>{v || 'Vacío'}</span>;

  const radioObjeto = cur.tipo === 'book' ? '2px 6px 6px 2px'
    : esVinilo ? 2
    : cur.consolaId === 'tel' ? 22
    : cur.consolaId === 'sw' || cur.consolaId === 'sw2' || cur.consolaId === 'n3ds' ? 10
    : 6;

  const objeto: CSSProperties = {
    position: 'absolute', left: 0, top: 0, width: cur.ow, height: cur.oh, boxSizing: 'border-box',
    background: cur.color, color: cur.tinta, display: 'flex', flexDirection: 'column', overflow: 'hidden',
    transition: 'width 0.4s, height 0.4s, border-color 0.4s', borderRadius: radioObjeto,
    boxShadow: '0 30px 60px rgba(0,0,0,0.5)' + (cur.tipo === 'book' ? ', inset 10px 0 0 rgba(0,0,0,0.18), inset -6px 0 0 #EFE6D2' : ''),
    ...(cur.plastic ? { border: `6px solid ${cur.plastic}` } : cur.band ? { border: `4px solid ${cur.bb}` } : {}),
  };

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      onKeyDown={onKey}
      aria-label="Archivo de reseñas. Flechas arriba y abajo cambian de estante; izquierda y derecha recorren."
      style={{
        position: 'relative', overflow: 'clip', outline: 'none', minHeight: '100vh', background: '#1E1A16',
        color: '#F3EADB', fontFamily: T_MONO, display: 'flex', flexDirection: 'column', boxSizing: 'border-box',
      }}
    >
      {/* Fondo de color tomado de la portada */}
      <div style={{ ...blob, left: '-10%', top: '-20%', width: '70%', height: '80%', background: cur.color, opacity: 0.95 }} />
      <div style={{ ...blob, right: '-15%', top: '10%', width: '60%', height: '70%', background: matiz(cur.color, 0.35), opacity: 0.8 }} />
      <div style={{ ...blob, left: '25%', bottom: '-10%', width: '60%', height: '55%', background: matiz(cur.color, -0.55), opacity: 0.9 }} />
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(12,10,8,0.28)', pointerEvents: 'none' }} />
      <motion.div aria-hidden style={{ position: 'absolute', inset: 0, background: matiz(cur.color, 0.5), opacity: flash, mixBlendMode: 'screen', pointerEvents: 'none' }} />

      {/* Anuncio del elemento activo para lectores de pantalla */}
      <div aria-live="polite" className="solo-lector">{anunciar(cur)}</div>

      {/* ---------- Encabezado ---------- */}
      <header className="encabezado" style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px 12px' }}>
          <a href={perfil ? `/@${perfil.usuario}` : '/'} style={{ display: 'flex', alignItems: 'baseline', gap: 10, textDecoration: 'none', color: '#F3EADB' }}>
            <span style={{ fontFamily: T_TITULO, fontWeight: 700, fontSize: 24, letterSpacing: 2 }}>PAHA</span>
            {perfil && <span style={{ fontFamily: T_MONO, fontSize: 12, color: '#CFC3B0' }}>@{perfil.usuario}</span>}
          </a>
          {hayBaseDeDatos && perfil && (
            <span style={{ fontFamily: T_MONO, fontSize: 11, color: '#A99A86' }} title={`Sigue a ${seguir.siguiendo}`}>
              {seguir.seguidores} {seguir.seguidores === 1 ? 'SEGUIDOR' : 'SEGUIDORES'}
            </span>
          )}
          {hayBaseDeDatos && perfil && !esMio && (
            <button
              type="button"
              onClick={() => (sesion.perfil ? void seguir.alternar() : setEntrando(true))}
              aria-pressed={seguir.loSigo}
              style={{
                height: 30, padding: '0 12px', borderRadius: 999, fontFamily: T_MONO, fontSize: 11, fontWeight: 700, cursor: 'pointer',
                ...(seguir.loSigo
                  ? { background: 'transparent', color: '#F3EADB', border: '1px solid rgba(255,255,255,0.3)' }
                  : { background: '#F2B84B', color: '#1A1410', border: '1px solid #F2B84B' }),
              }}
            >
              {seguir.loSigo ? 'SIGUIENDO' : '+ SEGUIR'}
            </button>
          )}
        </div>
        {pestanas('pestanas')}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ fontSize: 12, letterSpacing: 1 }}>{items.length} RESEÑAS</span>
          <button
            type="button"
            onClick={alternarSonido}
            aria-pressed={sonido}
            aria-label={sonido ? 'Silenciar los clics al girar' : 'Activar los clics al girar'}
            title={sonido ? 'Sonido activado' : 'Sonido apagado'}
            style={{
              width: 40, height: 40, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.25)', cursor: 'pointer',
              background: sonido ? 'rgba(243,234,219,0.18)' : 'rgba(18,14,11,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2 6 H5 L9 2.5 V13.5 L5 10 H2 Z" fill="#F3EADB" />
              {sonido
                ? <path d="M11.5 5.5 Q13.5 8 11.5 10.5 M13 3.5 Q16.5 8 13 12.5" fill="none" stroke="#F3EADB" strokeWidth="1.4" strokeLinecap="round" />
                : <path d="M11.5 6 L15 10 M15 6 L11.5 10" stroke="#F3EADB" strokeWidth="1.4" strokeLinecap="round" />}
            </svg>
          </button>
          {hayBaseDeDatos && (
            <a href="/archivos" className="solo-compu" style={{ ...botonContorno, textDecoration: 'none' }} title="Ver los archivos de otras personas">ARCHIVOS</a>
          )}
          {hayBaseDeDatos && sesion.sesion && sesion.perfil && (
            <button type="button" className="solo-compu" onClick={() => setEntrando(true)} style={botonContorno} title={sesion.sesion.user.email ?? ''}>
              @{sesion.perfil.usuario}
            </button>
          )}
          {puedeEditar ? (
            <button type="button" className="solo-compu" onClick={abrirFormulario} style={botonPrincipal}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1 V11 M1 6 H11" stroke="#2A2520" strokeWidth="2" strokeLinecap="round" /></svg>
              AGREGAR
            </button>
          ) : sesion.perfil ? (
            <a href={`/@${sesion.perfil.usuario}`} className="solo-compu" style={{ ...botonPrincipal, textDecoration: 'none' }}>MI ARCHIVO</a>
          ) : (
            <button type="button" className="solo-compu" onClick={() => setEntrando(true)} style={botonPrincipal}>
              {sesion.sesion ? 'CREAR MI ARCHIVO' : 'ENTRAR'}
            </button>
          )}
        </div>
      </header>
      {/* En el cel las pestañas se quedan pegadas arriba al bajar por la página */}
      {pestanas('pestanas-movil')}

      {/* ---------- Reseña · portada · estado ---------- */}
      <main className="escena">
        <section aria-label="Mi reseña" className="panel panel-izq" style={panel(320, 22)}>
          <span style={etiqueta}>
            {meta}
            {cur.privada && (
              <span style={{ marginLeft: 8, padding: '2px 8px', borderRadius: 999, background: 'rgba(243,234,219,0.16)', color: '#F3EADB', whiteSpace: 'nowrap' }}>
                🔒 PRIVADA
              </span>
            )}
          </span>
          <h1 style={{ margin: 0, fontFamily: T_TITULO, fontWeight: 700, fontSize: cur.titulo.length > 40 ? 26 : cur.titulo.length > 22 ? 32 : 40, lineHeight: 1, textTransform: 'uppercase', overflowWrap: 'anywhere' }}>{cur.titulo}</h1>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
            <span style={etiqueta}>CALIFICACIÓN</span>
            <span aria-label={`${cur.estrellas} de 5 estrellas`} style={{ color: '#F2B84B', fontSize: 20, letterSpacing: 3 }}>
              {'★'.repeat(cur.estrellas) + '☆'.repeat(5 - cur.estrellas)}
            </span>
          </div>
          <span style={{ ...etiqueta, marginTop: 4 }}>MI OPINIÓN</span>
          <p style={{ margin: 0, fontFamily: T_TEXTO, fontSize: 14, lineHeight: 1.6 }}>{cur.opinion || 'Sin opinión todavía.'}</p>
          {hayBaseDeDatos && perfil && (
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button
                type="button"
                onClick={() => (sesion.perfil ? void social.alternarGusta(cur.id) : setEntrando(true))}
                aria-pressed={social.mios.has(cur.id)}
                aria-label={`${social.mios.has(cur.id) ? 'Quitar me gusta' : 'Me gusta'} · ${social.gustas[cur.id] ?? 0}`}
                style={{ ...botonChico, ...(social.mios.has(cur.id) ? { background: 'rgba(226,70,58,0.22)', borderColor: '#E2463A' } : {}) }}
              >
                <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M8 14 C3 10.5 1 8 1 5.4 A3.4 3.4 0 0 1 8 3.6 A3.4 3.4 0 0 1 15 5.4 C15 8 13 10.5 8 14 Z" fill={social.mios.has(cur.id) ? '#E2463A' : 'none'} stroke={social.mios.has(cur.id) ? '#E2463A' : '#F3EADB'} strokeWidth="1.4" strokeLinejoin="round" />
                </svg>
                {social.gustas[cur.id] ?? 0}
              </button>
              <button type="button" onClick={() => setComentando(cur.id)} aria-label={`Comentarios · ${social.comentarios[cur.id] ?? 0}`} style={botonChico}>
                <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M2 3.5 A1.5 1.5 0 0 1 3.5 2 H12.5 A1.5 1.5 0 0 1 14 3.5 V10 A1.5 1.5 0 0 1 12.5 11.5 H6 L3 14 V11.5 H3.5 A1.5 1.5 0 0 1 2 10 Z" fill="none" stroke="#F3EADB" strokeWidth="1.4" strokeLinejoin="round" />
                </svg>
                {social.comentarios[cur.id] ?? 0}
              </button>
            </div>
          )}
          {puedeEditar && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              {confirmarBorrar === cur.id ? (
                <>
                  <span style={{ ...etiqueta, alignSelf: 'center', color: '#F3EADB' }}>¿BORRARLA PARA SIEMPRE?</span>
                  <button type="button" onClick={() => setConfirmarBorrar(null)} style={botonChico}>NO</button>
                  <button type="button" onClick={() => borrar(cur)} style={{ ...botonChico, background: '#E2463A', borderColor: '#E2463A', color: '#FFFFFF' }}>SÍ, BORRAR</button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => editar(cur)} aria-label="Editar reseña" style={botonChico}>
                    <svg width="14" height="14" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10 L2.6 7.6 L8.6 1.6 L10.4 3.4 L4.4 9.4 Z" fill="none" stroke="#F3EADB" strokeWidth="1.3" strokeLinejoin="round" /></svg>
                    <span className="texto-boton">EDITAR</span>
                  </button>
                  <button type="button" onClick={() => setConfirmarBorrar(cur.id)} aria-label="Borrar reseña" style={botonChico}>
                    <svg width="14" height="14" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 3 H10 M4.5 3 V1.8 H7.5 V3 M3 3 L3.6 10.4 H8.4 L9 3" fill="none" stroke="#F3EADB" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" /></svg>
                    <span className="texto-boton">BORRAR</span>
                  </button>
                </>
              )}
            </div>
          )}
        </section>

        <div className={`escena-centro${tieneAparato ? ' grande' : ''}`}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tieneAparato ? seccion : 'portada'}
              initial={{ opacity: 0, scale: reducir ? 1 : 0.94, y: reducir ? 0 : 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: reducir ? 1 : 0.95, y: reducir ? 0 : -24 }}
              transition={{ duration: reducir ? 0.2 : 0.32, ease: [0.2, 0.8, 0.2, 1] }}
              style={{ width: '100%', display: 'flex', justifyContent: 'center' }}
            >
              {seccion === 'vinyl' ? (
                <Tocadiscos
                  items={estantes[nav.shelf]}
                  index={Math.max(0, estantes[nav.shelf].findIndex((x) => x.id === cur.id))}
                  onChange={(i) => seleccionar(estantes[nav.shelf][i].id)}
                  onSeccion={(d) => irEstante(nav.shelf + d)}
                  onGolpe={golpe}
                  activo={!agregando}
                />
              ) : seccion === 'manga' ? (
                <Exhibidor
                  items={estantes[nav.shelf]}
                  index={Math.max(0, estantes[nav.shelf].findIndex((x) => x.id === cur.id))}
                  onChange={(i) => seleccionar(estantes[nav.shelf][i].id)}
                  onSeccion={(d) => irEstante(nav.shelf + d)}
                  activo={!agregando}
                />
              ) : seccion === 'game' ? (
                <Vitrina
                  items={estantes[nav.shelf]}
                  index={Math.max(0, estantes[nav.shelf].findIndex((x) => x.id === cur.id))}
                  onChange={(i) => seleccionar(estantes[nav.shelf][i].id)}
                  onSeccion={(d) => irEstante(nav.shelf + d)}
                  activo={!agregando}
                />
              ) : seccion === 'book' ? (
                <Fichero
                  items={estantes[nav.shelf]}
                  index={Math.max(0, estantes[nav.shelf].findIndex((x) => x.id === cur.id))}
                  onChange={(i) => seleccionar(estantes[nav.shelf][i].id)}
                  onSeccion={(d) => irEstante(nav.shelf + d)}
                  activo={!agregando}
                />
              ) : seccion === 'serie' ? (
                <Tele
                  items={estantes[nav.shelf]}
                  index={Math.max(0, estantes[nav.shelf].findIndex((x) => x.id === cur.id))}
                  onChange={(i) => seleccionar(estantes[nav.shelf][i].id)}
                  onSeccion={(d) => irEstante(nav.shelf + d)}
                  activo={!agregando}
                />
              ) : seccion === 'movie' ? (
                <Proyector
                  items={estantes[nav.shelf]}
                  index={Math.max(0, estantes[nav.shelf].findIndex((x) => x.id === cur.id))}
                  onChange={(i) => seleccionar(estantes[nav.shelf][i].id)}
                  onSeccion={(d) => irEstante(nav.shelf + d)}
                  activo={!agregando}
                />
              ) : (
                <Portada cur={cur} esVinilo={esVinilo} phase={phase} objeto={objeto} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <section aria-label="Estado y nota" className="panel panel-der" style={panel(300, 20)}>
          <div style={{ display: 'grid', gridTemplateColumns: '78px minmax(0, 1fr)', rowGap: 12, columnGap: 12, alignItems: 'center', fontSize: 11, letterSpacing: 1 }}>
            <span style={{ color: '#CFC3B0' }}>ESTADO</span>
            <span
              style={{
                justifySelf: 'start', display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 10px', borderRadius: 999,
                background: colorEstado, color: '#1A1410', fontFamily: T_TEXTO, fontSize: 13, fontWeight: 500, letterSpacing: 0,
              }}
            >
              {cur.estado}
            </span>
            {esJuego && (
              <>
                <span style={{ color: '#CFC3B0' }}>CONSOLA</span>
                <select
                  aria-label="Consola"
                  value={cur.consolaId ?? 'ps5'}
                  onChange={(e) => setConsolas((prev) => ({ ...prev, [cur.id]: e.target.value as ConsolaId }))}
                  style={{ padding: '6px 8px', fontSize: 13 }}
                >
                  {CONSOLAS_LISTA.map((id) => <option key={id} value={id}>{CONSOLAS[id].name}</option>)}
                </select>
              </>
            )}
            <span style={{ color: '#CFC3B0' }}>CAP.</span>
            {campo(cur.cap)}
            <span style={{ color: '#CFC3B0' }}>DÓNDE</span>
            {campo(cur.donde)}
            <span style={{ color: '#CFC3B0' }}>FECHA</span>
            {campo(formatearFecha(cur.fecha))}
          </div>
          <div style={{ height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pct}%`, background: COLOR_ESTADO[cur.estado] || '#F2B84B', transition: 'width 0.6s' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#CFC3B0' }}>
            <span>PROGRESO</span><span>{pct}%</span>
          </div>
          <div style={separador} />
          <span style={etiqueta}>NOTA</span>
          <p style={{ margin: 0, fontFamily: T_TEXTO, fontSize: 14, lineHeight: 1.55 }}>{cur.nota || 'Sin nota.'}</p>
          <div style={separador} />
          <span style={etiqueta}>TAMBIÉN DISPONIBLE EN</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {cur.tambienEn.map((nombre) => (
              <button
                key={nombre}
                type="button"
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, height: 32, padding: '0 12px', borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(255,255,255,0.08)', color: '#F3EADB',
                  fontFamily: T_MONO, fontSize: 11, cursor: 'pointer',
                }}
              >
                <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2 H10 V8 M10 2 L3 9" fill="none" stroke="#F3EADB" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                {nombre}
              </button>
            ))}
          </div>
        </section>
      </main>

      {/* ---------- Estantes ---------- */}
      <div style={{ position: 'relative', background: '#2A2520', boxShadow: '0 -20px 40px rgba(0,0,0,0.3)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '16px 28px 0' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
            <span style={{ fontFamily: T_TITULO, fontWeight: 700, fontSize: 26, letterSpacing: 1 }}>{nombreEstante(nav.shelf)}</span>
            <span style={{ fontSize: 12, color: '#A99A86' }}>{nav.shelf + 1} / {ORDEN.length}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 11, letterSpacing: 1, color: '#A99A86' }}>↑ ↓ ESTANTE · ← → RECORRER</span>
            <BotonFlecha label="Estante anterior" d="M3 10 L8 5 L13 10" onClick={() => irEstante(nav.shelf - 1)} />
            <BotonFlecha label="Estante siguiente" d="M3 6 L8 11 L13 6" onClick={() => irEstante(nav.shelf + 1)} />
          </div>
        </div>

        <div style={{ height: ALTO_ESTANTE, overflow: 'hidden' }}>
          <div style={{ display: 'flex', flexDirection: 'column', transition: `transform 0.55s ${EASE}`, transform: `translateY(${-nav.shelf * ALTO_ESTANTE}px)` }}>
            {estantes.map((lista, n) => {
              let ultimoAnio: number | null = null;
              return (
                <section key={ORDEN[n]} aria-label={nombreEstante(n)} aria-hidden={n !== nav.shelf} style={{ height: ALTO_ESTANTE, display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
                  <div style={{ flex: 1, overflowX: 'auto', overflowY: 'hidden' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, padding: '52px 28px 0', height: '100%', width: 'max-content', boxSizing: 'border-box' }}>
                      {lista.map((x) => {
                        const marcaAnio = x.anioArchivo !== ultimoAnio;
                        ultimoAnio = x.anioArchivo;
                        return (
                          <Lomo
                            key={x.id}
                            x={x}
                            fuera={nav.sel === x.id && nav.shelf === n}
                            encima={hover === `${x.id}@${n}`}
                            marcaAnio={marcaAnio}
                            enfocable={n === nav.shelf}
                            onClick={() => elegir(x.id, n)}
                            onEnter={() => setHover(`${x.id}@${n}`)}
                            onLeave={() => setHover(null)}
                          />
                        );
                      })}
                    </div>
                  </div>
                  <div style={{ height: 14, flex: 'none', background: '#6B4A2E', borderTop: '3px solid #8A6440' }} />
                </section>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, padding: '10px 28px 14px', fontSize: 11, letterSpacing: 1, color: '#A99A86' }}>
          <span>CLIC EN UN LOMO PARA SACARLO</span>
          <span>ORDENADO POR AÑO EN QUE LO TERMINÉ O EMPECÉ</span>
        </div>
      </div>

      {agregando && <FormularioAgregar key={editando?.id ?? 'nueva'} tipoInicial={tipoFormulario} inicial={editando ?? undefined} onCerrar={cerrarFormulario} onGuardar={guardar} />}
      <BarraMovil actual="estante" onAgregar={puedeEditar ? abrirFormulario : undefined} onCuenta={() => setEntrando(true)} />
      {entrando && <Entrar sesion={sesion} onCerrar={() => { setEntrando(false); enfocar(); }} />}
      {comentando && items.find((x) => x.id === comentando) && (
        <Comentarios
          resena={items.find((x) => x.id === comentando)!}
          sesion={sesion}
          esMio={esMio}
          onCerrar={() => { setComentando(null); enfocar(); }}
          onCambio={(d) => social.sumarComentarios(comentando, d)}
          onEntrar={() => { setComentando(null); setEntrando(true); }}
        />
      )}
      {aviso && (
        <div
          role="status"
          onClick={() => setAviso(null)}
          style={{
            position: 'fixed', left: '50%', bottom: 24, transform: 'translateX(-50%)', zIndex: 70, maxWidth: 'calc(100vw - 32px)',
            background: '#F3EADB', color: '#2A2520', borderRadius: 999, padding: '10px 18px', fontFamily: T_TEXTO, fontSize: 13, cursor: 'pointer',
            boxShadow: '0 10px 30px rgba(0,0,0,0.4)',
          }}
        >
          {aviso}
        </div>
      )}
    </div>
  );
}

// ---------- Piezas pequeñas ----------

/** Portada al centro, para las secciones que todavía no tienen aparato */
function Portada({ cur, esVinilo, phase, objeto }: { cur: Item; esVinilo: boolean; phase: number; objeto: CSSProperties }) {
  return (
    <div style={{ width: '100%', maxWidth: 400, height: 370, display: 'flex', alignItems: 'center', justifyContent: 'center', perspective: 1200 }}>
      <div
        style={{
          position: 'relative', width: esVinilo ? 390 : cur.ow, height: cur.oh,
          transition: `transform 0.6s ${EASE}, opacity 0.4s, width 0.4s, height 0.4s`,
          transform: phase ? 'none' : 'translateY(140px) rotateY(-80deg) scale(0.75)',
          opacity: phase ? 1 : 0,
        }}
      >
        <div style={objeto}>
          {cur.band && (
            <span style={{ flex: 'none', background: cur.bb, color: cur.bi, fontSize: 11, fontWeight: 700, letterSpacing: 2, textAlign: 'center', padding: '6px 0' }}>
              {cur.band}
            </span>
          )}
          <div style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 6, padding: cur.portada ? 0 : 18 }}>
            <Arte item={cur} />
            <span hidden={Boolean(cur.portada)} style={{ fontFamily: T_TITULO, fontWeight: 700, fontSize: 30, lineHeight: 1, textTransform: 'uppercase' }}>{cur.titulo}</span>
            <span hidden={Boolean(cur.portada)} style={{ fontSize: 11, opacity: 0.85 }}>{cur.autor}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const etiqueta: CSSProperties = { fontSize: 11, letterSpacing: 1, color: '#CFC3B0' };
const separador: CSSProperties = { height: 1, background: 'rgba(255,255,255,0.12)', margin: '2px 0' };

function panel(base: number, padding: number): CSSProperties {
  return {
    flex: `0 1 ${base}px`, background: 'rgba(18,14,11,0.62)', backdropFilter: 'blur(14px)',
    border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14, padding, display: 'flex', flexDirection: 'column', gap: 12,
  };
}

function BotonFlecha({ label, d, onClick }: { label: string; d: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      style={{
        width: 44, height: 44, borderRadius: '50%', border: '1px solid #5A5046', background: '#35302A', cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={d} fill="none" stroke="#F3EADB" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  );
}

interface LomoProps {
  x: Item;
  fuera: boolean;
  encima: boolean;
  marcaAnio: boolean;
  enfocable: boolean;
  onClick: () => void;
  onEnter: () => void;
  onLeave: () => void;
}

function Lomo({ x, fuera, encima, marcaAnio, enfocable, onClick, onEnter, onLeave }: LomoProps) {
  const fs = Math.max(8, Math.min(12, x.w * 0.42));
  const aria = (x.consolaId ? `Juego (${CONSOLAS[x.consolaId].name})` : TIPOS[x.tipo].kind) + ': ' + x.titulo;
  return (
    <button
      onClick={onClick}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      aria-label={aria}
      tabIndex={enfocable ? 0 : -1}
      style={{
        all: 'unset', cursor: 'pointer', flex: 'none', position: 'relative', boxSizing: 'border-box', width: x.w, height: x.h,
        background: x.consolaId === 'tel' ? '#0D0D0F' : x.color, color: x.tinta, borderRadius: x.consolaId === 'tel' ? '5px 5px 2px 2px' : '2px 2px 0 0', display: 'flex', flexDirection: 'column',
        alignItems: 'center', overflow: 'visible',
        boxShadow: 'inset 2px 0 0 rgba(255,255,255,0.16), inset -2px 0 0 rgba(0,0,0,0.25)',
        transition: `transform 0.3s ${EASE}, opacity 0.35s, width 0.35s, height 0.35s, background-color 0.4s, border-color 0.4s`,
        transform: `translateY(${fuera ? -30 : encima ? -14 : 0}px)`,
        opacity: fuera ? 0.45 : 1,
        ...(x.plastic ? { borderLeft: `3px solid ${x.plastic}`, borderRight: `3px solid ${x.plastic}` } : {}),
      }}
    >
      {marcaAnio && (
        <span style={{ position: 'absolute', left: 0, top: -40, background: '#F3EADB', color: '#2A2520', fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 3, writingMode: 'horizontal-tb' }}>
          {x.anioArchivo}
        </span>
      )}
      {x.band && (
        <span
          style={{
            alignSelf: 'stretch', flex: 'none', background: x.bb, color: x.bi, fontSize: 6, fontWeight: 700, letterSpacing: 0.5,
            textAlign: 'center', padding: '4px 0', maxHeight: 46, overflow: 'hidden', writingMode: 'vertical-rl', transform: 'rotate(180deg)',
          }}
        >
          {x.band}
        </span>
      )}
      <span
        style={{
          display: x.w < 14 ? 'none' : undefined, writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontFamily: T_TITULO,
          fontWeight: 700, fontSize: fs, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          maxHeight: x.h - (x.band ? 56 : 20), padding: '6px 0',
        }}
      >
        {x.titulo}
      </span>
    </button>
  );
}
