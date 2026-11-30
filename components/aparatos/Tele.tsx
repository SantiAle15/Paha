'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue,
} from 'motion/react';
import { COLOR_ESTADO } from '@/lib/catalogo';
import { matiz, type Item } from '@/lib/items';
import { useCarrusel } from '@/lib/useCarrusel';
import type { PropsAparato } from './tipos';
import { ArteAncho } from './Arte';

// ---------- Geometría de la escena ----------
const W = 600;
const H = 480;
/** Mueble de madera */
const MX = 46, MY = 104, MW = 508, MH = 330;
/** Pantalla (4:3) */
const PX = 86, PY = 138, PW = 320, PH = 240;
/** Perillas */
const CANAL = { x: 482, y: 206, r: 38 };
const VOLUMEN = { x: 482, y: 322, r: 26 };
/** Cuánto dura la estática entre canal y canal */
const ESTATICA_MS = 250;
const GRADOS_CANAL = 30; // 12 posiciones: canales 2 a 13

type Modo = 'normal' | 'guia';

const canal = (i: number) => String(i + 2).padStart(2, '0');

/** "T2 · E5" → { t: 2, e: 5 } */
function leerCapitulo(cap: string) {
  const m = /T\s*(\d+)\s*·?\s*E\s*(\d+)/i.exec(cap);
  return m ? { t: Number(m[1]), e: Number(m[2]) } : null;
}

export default function Tele({ items, index, onChange, onOpen, onSeccion, activo = true }: PropsAparato) {
  const reducir = useReducedMotion() ?? false;
  const n = items.length;
  const actual = items[index] ?? items[0];

  const [modo, setModo] = useState<Modo>('normal');
  const [estatica, setEstatica] = useState(false);
  const generacion = useRef(0);

  // Apagado / encendido del CRT
  const escalaX = useMotionValue(1);
  const escalaY = useMotionValue(1);
  const blanco = useMotionValue(0);
  const imagenOp = useMotionValue(1);
  const separacion = useMotionValue(0); // RGB separado al entrar un canal
  const antena = useMotionValue(0);

  async function cambiarModo() {
    onOpen?.(index);
    const g = ++generacion.current;
    const destino: Modo = modo === 'normal' ? 'guia' : 'normal';
    if (reducir) {
      setModo(destino);
      return;
    }
    // Se apaga: la imagen se encoge a una línea y luego a un punto blanco que desaparece
    animate(blanco, 1, { duration: 0.18, ease: 'easeIn' });
    await animate(escalaY, 0.012, { duration: 0.2, ease: [0.7, 0, 0.84, 0] });
    if (g !== generacion.current) return;
    await animate(escalaX, 0.025, { duration: 0.16, ease: [0.7, 0, 0.84, 0] });
    if (g !== generacion.current) return;
    await animate(imagenOp, 0, { duration: 0.35, ease: 'easeOut' });
    if (g !== generacion.current) return;
    await new Promise((r) => setTimeout(r, 220));
    if (g !== generacion.current) return;
    // Se prende en el otro modo
    setModo(destino);
    imagenOp.jump(1);
    await animate(escalaX, 1, { duration: 0.16, ease: [0.16, 1, 0.3, 1] });
    if (g !== generacion.current) return;
    animate(blanco, 0, { duration: 0.45, ease: 'easeOut' });
    await animate(escalaY, 1, { duration: 0.24, ease: [0.16, 1, 0.3, 1] });
  }

  /** Deja la pantalla prendida y normal (al cambiar de canal) */
  function restaurar() {
    ++generacion.current;
    escalaX.jump(1);
    escalaY.jump(1);
    blanco.jump(0);
    imagenOp.jump(1);
  }

  const { pos, tactil, scroll } = useCarrusel({
    count: n, index, onChange, onOpen: cambiarModo, onSeccion, loop: false, enabled: activo,
  });

  // Perilla: salta canal por canal con un rebote ("clac")
  const canalRedondo = useTransform(() => Math.round(pos.get()) * GRADOS_CANAL);
  const perilla = useSpring(canalRedondo, { stiffness: 520, damping: 15 });

  // Estática entre canales: ~250 ms de ruido cada vez que se pasa por un canal
  const relojEstatica = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ruido = useRef(() => {});
  ruido.current = () => {
    if (reducir) return;
    setEstatica(true);
    // La antena se sacude un poco
    animate(antena, 0, { type: 'spring', stiffness: 260, damping: 5, velocity: (Math.random() > 0.5 ? 1 : -1) * 70 });
    clearTimeout(relojEstatica.current);
    relojEstatica.current = setTimeout(() => {
      setEstatica(false);
      separacion.jump(7);
      animate(separacion, 0, { duration: 0.32, ease: 'easeOut' });
    }, ESTATICA_MS);
  };
  useEffect(() => () => clearTimeout(relojEstatica.current), []);

  // Mientras la perilla gira rápido, cada canal que pasa suma estática
  useEffect(() => {
    let ultimo = Math.round(pos.get());
    return pos.on('change', (v) => {
      const k = Math.round(v);
      if (k === ultimo) return;
      ultimo = k;
      ruido.current();
    });
  }, [pos]);

  // Al cambiar de canal: estática de inmediato y se sale de la guía
  const indicePrevio = useRef(index);
  useEffect(() => {
    if (index === indicePrevio.current) return;
    indicePrevio.current = index;
    ruido.current();
    restaurar();
    setModo('normal');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // ---------- Escala responsiva ----------
  const marco = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0);
  useLayoutEffect(() => {
    const el = marco.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setEscala(Math.min(1.08, e.contentRect.width / (W + 16))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const c = actual.color;
  const sombraTitulo = useTransform(() => {
    const s = separacion.get();
    return s < 0.2 ? 'none' : `${s.toFixed(1)}px 0 rgba(255,0,60,0.85), ${(-s).toFixed(1)}px 0 rgba(0,220,255,0.85), 0 ${(s / 3).toFixed(1)}px rgba(60,255,90,0.6)`;
  });
  const antenaIzq = useTransform(() => -28 + antena.get());
  const antenaDer = useTransform(() => 26 - antena.get() * 0.8);

  const etiqueta = modo === 'normal' ? `Ver la guía de ${actual.titulo}` : `Regresar a ${actual.titulo}`;

  return (
    <div
      role="group"
      aria-roledescription="televisión"
      aria-label={`Televisión. ${n} series, una por canal. Flechas izquierda y derecha para cambiar de canal, Enter para ver la guía.`}
      style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}
    >
      <div ref={marco} style={{ position: 'relative', width: '100%', maxWidth: W * 1.08, height: H * escala, opacity: escala ? 1 : 0 }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${escala})`, transformOrigin: '0 0' }}>

          {/* ---------- Antena de conejo ---------- */}
          <div aria-hidden style={{ position: 'absolute', left: 300 - 34, top: MY - 22, width: 68, height: 26, borderRadius: '34px 34px 6px 6px', background: 'linear-gradient(#3a3c40, #16171a)', boxShadow: '0 4px 8px rgba(0,0,0,0.5)' }} />
          {[antenaIzq, antenaDer].map((rot, k) => (
            <motion.div
              key={k}
              aria-hidden
              style={{ position: 'absolute', left: 300 - 1.5, top: MY - 100, width: 3, height: 90, transformOrigin: '50% 100%', rotate: rot, background: 'linear-gradient(90deg, #8d9197, #eef0f2, #8d9197)', borderRadius: 2 }}
            >
              <div style={{ position: 'absolute', left: -3.5, top: -5, width: 10, height: 10, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #fff, #8d9197)' }} />
            </motion.div>
          ))}

          {/* ---------- Mueble ---------- */}
          <div
            aria-hidden
            style={{
              position: 'absolute', left: MX, top: MY, width: MW, height: MH, borderRadius: 24,
              background: 'repeating-linear-gradient(92deg, rgba(255,255,255,0.03) 0 2px, transparent 2px 11px), repeating-linear-gradient(88deg, rgba(0,0,0,0.08) 0 1px, transparent 1px 23px), linear-gradient(170deg, #6b4428, #4a2c17 55%, #33200f)',
              boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.12), inset 0 -4px 0 rgba(0,0,0,0.35), 0 30px 50px rgba(0,0,0,0.55)',
            }}
          />
          {/* Patas */}
          <div aria-hidden style={{ position: 'absolute', left: MX + 40, top: MY + MH - 4, width: 34, height: 26, background: 'linear-gradient(#3a2414, #1f130a)', borderRadius: '0 0 6px 6px', transform: 'skewX(8deg)' }} />
          <div aria-hidden style={{ position: 'absolute', left: MX + MW - 74, top: MY + MH - 4, width: 34, height: 26, background: 'linear-gradient(#3a2414, #1f130a)', borderRadius: '0 0 6px 6px', transform: 'skewX(-8deg)' }} />
          {/* Luz de la pantalla que se escapa al mueble */}
          <div aria-hidden style={{ position: 'absolute', left: PX - 60, top: PY - 50, width: PW + 120, height: PH + 100, borderRadius: '50%', background: `radial-gradient(closest-side, ${c}55, transparent)`, mixBlendMode: 'screen', transition: 'background 0.8s ease', pointerEvents: 'none' }} />

          {/* ---------- Marco de plástico y pantalla ---------- */}
          <div aria-hidden style={{ position: 'absolute', left: PX - 18, top: PY - 16, width: PW + 36, height: PH + 32, borderRadius: 34, background: 'linear-gradient(160deg, #2a2724, #141210)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.1), 0 2px 0 rgba(255,255,255,0.05)' }} />
          <button
            type="button"
            onClick={cambiarModo}
            aria-label={etiqueta}
            tabIndex={-1}
            style={{
              all: 'unset', cursor: 'pointer', position: 'absolute', left: PX, top: PY, width: PW, height: PH, borderRadius: '26px / 22px',
              overflow: 'hidden', background: '#050605', boxShadow: `0 0 40px ${c}66, inset 0 0 30px rgba(0,0,0,0.9)`, transition: 'box-shadow 0.8s ease',
            }}
          >
            {/* Imagen del canal (se apaga y prende con escalaX / escalaY) */}
            <div className="crt-parpadeo" style={{ position: 'absolute', inset: 0 }}>
            <motion.div style={{ position: 'absolute', inset: 0, scaleX: escalaX, scaleY: escalaY, opacity: imagenOp }}>
              <AnimatePresence initial={false}>
                <motion.div
                  key={`${actual.id}-${modo}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reducir ? 0.25 : 0.12 }}
                  style={{ position: 'absolute', inset: 0 }}
                >
                  {modo === 'normal'
                    ? <Canal item={actual} numero={canal(index)} sombraTitulo={sombraTitulo} />
                    : <Guia item={actual} numero={canal(index)} />}
                </motion.div>
              </AnimatePresence>
              <motion.div style={{ position: 'absolute', inset: 0, background: '#f4fff6', opacity: blanco }} />
            </motion.div>
            </div>
            {estatica && <Estatica />}
            {/* Líneas de escaneo, curvatura y reflejo del vidrio */}
            <div style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0 1px, transparent 1px 3px)', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at center, transparent 58%, rgba(0,0,0,0.6) 100%)', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 28%, transparent 29%), radial-gradient(ellipse at 25% 15%, rgba(255,255,255,0.12), transparent 40%)', pointerEvents: 'none' }} />
          </button>

          {/* ---------- Panel de perillas ---------- */}
          <div aria-hidden style={{ position: 'absolute', left: 428, top: MY + 22, width: 108, height: MH - 44, borderRadius: 14, background: 'linear-gradient(160deg, #2b2825, #161412)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)' }} />
          {/* Números de canal alrededor de la perilla */}
          {Array.from({ length: 12 }, (_, k) => {
            const a = ((k * GRADOS_CANAL - 90) * Math.PI) / 180;
            const rr = CANAL.r + 14;
            const sel = k === index % 12;
            return (
              <span
                key={k}
                aria-hidden
                style={{
                  position: 'absolute', left: CANAL.x + Math.cos(a) * rr - 8, top: CANAL.y + Math.sin(a) * rr - 6, width: 16, textAlign: 'center',
                  fontSize: 9, fontWeight: 700, color: sel ? '#F2B84B' : '#b9ab95', transition: 'color 0.2s',
                }}
              >
                {k + 2}
              </span>
            );
          })}
          <motion.div
            aria-hidden
            style={{
              position: 'absolute', left: CANAL.x - CANAL.r, top: CANAL.y - CANAL.r, width: CANAL.r * 2, height: CANAL.r * 2, borderRadius: '50%', rotate: perilla,
              background: 'repeating-conic-gradient(#3a3631 0deg 6deg, #2a2723 6deg 12deg)', boxShadow: '0 6px 12px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.15)',
            }}
          >
            <div style={{ position: 'absolute', inset: 9, borderRadius: '50%', background: 'radial-gradient(circle at 40% 32%, #6a645c, #2a2622 70%)' }} />
            <div style={{ position: 'absolute', left: CANAL.r - 2.5, top: 6, width: 5, height: 22, borderRadius: 3, background: '#e9dcc4' }} />
          </motion.div>
          <span aria-hidden style={{ position: 'absolute', left: 428, width: 108, top: CANAL.y + CANAL.r + 20, textAlign: 'center', fontSize: 8, letterSpacing: 2, color: '#b9ab95' }}>CANAL</span>
          {/* Volumen (decorativa) */}
          <div aria-hidden style={{ position: 'absolute', left: VOLUMEN.x - VOLUMEN.r, top: VOLUMEN.y - VOLUMEN.r, width: VOLUMEN.r * 2, height: VOLUMEN.r * 2, borderRadius: '50%', transform: 'rotate(-40deg)', background: 'repeating-conic-gradient(#3a3631 0deg 8deg, #2a2723 8deg 16deg)', boxShadow: '0 5px 10px rgba(0,0,0,0.6)' }}>
            <div style={{ position: 'absolute', inset: 7, borderRadius: '50%', background: 'radial-gradient(circle at 40% 32%, #6a645c, #2a2622 70%)' }} />
            <div style={{ position: 'absolute', left: VOLUMEN.r - 2, top: 4, width: 4, height: 14, borderRadius: 2, background: '#e9dcc4' }} />
          </div>
          <span aria-hidden style={{ position: 'absolute', left: 428, width: 108, top: VOLUMEN.y + VOLUMEN.r + 8, textAlign: 'center', fontSize: 8, letterSpacing: 2, color: '#b9ab95' }}>VOLUMEN</span>
          {/* Bocina */}
          <div aria-hidden style={{ position: 'absolute', left: 446, top: 378, width: 72, height: 30, borderRadius: 6, background: 'repeating-linear-gradient(0deg, #0f0d0b 0 2px, #2b2723 2px 5px)' }} />
          {/* Piloto */}
          <div aria-hidden style={{ position: 'absolute', left: PX + PW / 2 - 4, top: PY + PH + 24, width: 8, height: 8, borderRadius: '50%', background: '#ff5a3a', boxShadow: '0 0 8px 2px rgba(255,90,58,0.7)' }} />

          {/* ---------- Capa táctil: scroll nativo con snap ---------- */}
          {tactil && (
            <div
              ref={scroll.ref}
              onScroll={scroll.onScroll}
              onTouchStart={scroll.onTouchStart}
              onTouchEnd={scroll.onTouchEnd}
              onClick={cambiarModo}
              className="sin-barra"
              style={{
                position: 'absolute', inset: 0, zIndex: 300, overflowX: 'auto', overflowY: 'hidden', display: 'flex',
                scrollSnapType: 'x mandatory', touchAction: 'pan-x', overscrollBehavior: 'contain',
              }}
            >
              {items.map((it) => <div key={it.id} style={{ flex: '0 0 100%', height: '100%', scrollSnapAlign: 'center' }} />)}
            </div>
          )}
        </div>
      </div>

      <div aria-live="polite" style={{ fontSize: 11, letterSpacing: 1, color: '#CFC3B0', textAlign: 'center', minHeight: 16 }}>
        {modo === 'normal'
          ? `CH ${canal(index)} · ${tactil ? 'TOCA' : 'CLIC EN'} LA PANTALLA PARA VER LA GUÍA`
          : `GUÍA DE ${actual.titulo.toUpperCase()} · ${tactil ? 'TOCA' : 'CLIC'} PARA REGRESAR`}
      </div>
    </div>
  );
}

// ---------- Lo que se ve en la pantalla ----------

const OSD: React.CSSProperties = {
  fontFamily: 'var(--f-mono)', fontWeight: 700, color: '#6dff8a', textShadow: '0 0 6px rgba(109,255,138,0.8), 2px 2px 0 rgba(0,0,0,0.6)', letterSpacing: 1,
};

function Canal({ item, numero, sombraTitulo }: { item: Item; numero: string; sombraTitulo: MotionValue<string> }) {
  return (
    <div
      style={{
        position: 'absolute', inset: 0, color: item.tinta, transform: 'scale(1.03)',
        background: `radial-gradient(ellipse at 35% 30%, ${matiz(item.color, 0.3)}, ${item.color} 50%, ${matiz(item.color, -0.5)})`,
      }}
    >
      {item.portada && <ArteAncho item={item} />}
      <span style={{ ...OSD, position: 'absolute', right: 22, top: 16, fontSize: 20 }}>CH {numero}</span>
      <div style={{ position: 'absolute', left: 24, right: 24, top: 58, display: item.portada ? 'none' : 'flex', flexDirection: 'column', gap: 6 }}>
        <motion.span style={{ fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 38, lineHeight: 0.95, textTransform: 'uppercase', textShadow: sombraTitulo }}>
          {item.titulo}
        </motion.span>
        <span style={{ fontFamily: 'var(--f-mono)', fontSize: 10, opacity: 0.85, textTransform: 'uppercase' }}>{[item.autor, item.anio].filter(Boolean).join(' · ')}</span>
      </div>
      {/* Barra tipo guía de programación */}
      <div
        style={{
          position: 'absolute', left: 14, right: 14, bottom: 16, height: 32, borderRadius: 4, background: 'rgba(10,22,70,0.82)', border: '1px solid rgba(140,170,255,0.4)',
          display: 'flex', alignItems: 'center', gap: 10, padding: '0 10px', boxSizing: 'border-box', fontFamily: 'var(--f-mono)', fontSize: 11, color: '#e6ecff',
        }}
      >
        <span style={{ fontWeight: 700, color: '#ffe066' }}>{item.cap || 'SIN EMPEZAR'}</span>
        <span style={{ opacity: 0.5 }}>|</span>
        <span style={{ textTransform: 'uppercase', color: COLOR_ESTADO[item.estado] }}>{item.estado}</span>
      </div>
    </div>
  );
}

/** Guía de programación: temporadas, episodios y mi progreso */
function Guia({ item, numero }: { item: Item; numero: string }) {
  const cap = leerCapitulo(item.cap);
  const terminado = item.estado === 'Terminado';
  // Episodios reales por temporada (de TMDB). Si no hay, se aproxima:
  // en la temporada actual, hasta donde voy y unos cuantos más.
  const reales = item.temporadas?.length ? item.temporadas : null;
  const actual = cap?.t ?? 1;
  const temporadas = reales ? Math.max(reales.length, actual) : actual;
  const episodiosDe = (t: number) => (reales ? reales[t - 1] ?? 0 : cap ? (terminado ? cap.e : Math.max(cap.e + 3, 8)) : 8);
  // Hasta 5 filas, con la temporada en la que voy a la vista
  const inicio = Math.max(1, Math.min(actual - 2, temporadas - 4));
  const filas = Array.from({ length: Math.min(5, temporadas) }, (_, k) => inicio + k);

  return (
    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(#0b1b56, #071140)', color: '#e6ecff', fontFamily: 'var(--f-mono)', padding: '16px 20px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, letterSpacing: 1 }}>
        <span style={{ color: '#ffe066', fontWeight: 700 }}>GUÍA DE PROGRAMACIÓN</span>
        <span style={OSD}>CH {numero}</span>
      </div>
      <span style={{ fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 22, lineHeight: 1, textTransform: 'uppercase' }}>{item.titulo}</span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 2 }}>
        {filas.map((t) => {
          const esActual = t === actual;
          const total = episodiosDe(t);
          return (
            <div key={t} style={{ display: 'grid', gridTemplateColumns: '28px 1fr', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: '#9fb2ff' }}>T{t}</span>
              {esActual ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                  {Array.from({ length: total }, (_, k) => {
                    const e = k + 1;
                    const visto = cap ? e < cap.e || (terminado && e === cap.e) : false;
                    const aqui = cap && !terminado && e === cap.e;
                    return (
                      <span
                        key={e}
                        title={`Episodio ${e}`}
                        style={{
                          minWidth: 18, height: 16, borderRadius: 2, fontSize: 8, display: 'flex', alignItems: 'center', justifyContent: 'center',
                          background: aqui ? '#ffe066' : visto ? '#3a6bff' : 'rgba(255,255,255,0.08)', color: aqui ? '#0b1b56' : visto ? '#fff' : '#8b97c4',
                          fontWeight: aqui ? 700 : 400, outline: aqui ? '1px solid #fff' : 'none',
                        }}
                      >
                        {e}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <div style={{ height: 16, borderRadius: 2, background: t < actual ? '#3a6bff' : 'rgba(255,255,255,0.08)', color: t < actual ? '#fff' : '#8b97c4', fontSize: 8, display: 'flex', alignItems: 'center', paddingLeft: 6 }}>
                  {t < actual ? `VISTA COMPLETA${total ? ` · ${total} EPS` : ''}` : total ? `${total} EPISODIOS` : ''}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 'auto', display: 'flex', gap: 10, fontSize: 8, color: '#9fb2ff' }}>
        <span><span style={{ color: '#3a6bff' }}>■</span> VISTO</span>
        {!terminado && <span><span style={{ color: '#ffe066' }}>■</span> AQUÍ VOY</span>}
        <span style={{ marginLeft: 'auto', color: COLOR_ESTADO[item.estado] }}>{item.estado.toUpperCase()}</span>
      </div>
    </div>
  );
}

/** Ruido blanco animado + barra que rueda + colores separados */
function Estatica() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = lienzo.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const img = ctx.createImageData(cv.width, cv.height);
    let id = 0;
    const dibujar = () => {
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.random() * 255;
        d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
      }
      // Franjas de color: rojo, verde y azul separados
      for (let s = 0; s < 3; s++) {
        const y = Math.floor(Math.random() * cv.height);
        const canalColor = Math.floor(Math.random() * 3);
        for (let x = 0; x < cv.width; x++) {
          const i = (y * cv.width + x) * 4;
          d[i + canalColor] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      id = requestAnimationFrame(dibujar);
    };
    dibujar();
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <canvas ref={lienzo} width={128} height={96} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', imageRendering: 'pixelated' }} />
      <div className="crt-barra" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '28%', background: 'linear-gradient(transparent, rgba(255,255,255,0.35), transparent)' }} />
    </div>
  );
}
