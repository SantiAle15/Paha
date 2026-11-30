'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence, animate, motion, useAnimationFrame, useMotionValue, useReducedMotion, useTransform, useVelocity,
  type MotionValue,
} from 'motion/react';
import { COLOR_ESTADO, TIPOS, formatearFecha } from '@/lib/catalogo';
import { matiz, type Item } from '@/lib/items';
import { useCarrusel } from '@/lib/useCarrusel';
import type { PropsAparato } from './tipos';
import { ArteAncho } from './Arte';

// ---------- Geometría de la escena ----------
const W = 600;
const H = 480;

/** Pantalla: rectángulo girado en 3D hacia el proyector */
const SX = 344;
const SY = 34;
const SW = 240;
const SH = 160;
const S_ROT = 18;
const S_PERS = 900;

/** Lente (de donde sale el haz) */
const LX = 280;
const LY = 236;
const L_ALTO = 16;

/** Tira de película */
const TIRA_Y = 372;
const TIRA_H = 94;
const F = 118; // paso entre cuadros
const GX = W / 2; // la ventanilla iluminada, al centro

/** Bobinas */
const BOB_R = 62;
const BOB_TRAS = { x: 82, y: 98 };
const BOB_FRENTE = { x: 194, y: 86 };

const PARTICULAS = 38;

/** Esquinas de la pantalla en 2D, con el mismo cálculo que hace CSS para perspective() rotateY() */
function esquinaPantalla(dx: number, dy: number) {
  const t = (S_ROT * Math.PI) / 180;
  const x = dx * Math.cos(t);
  const z = -dx * Math.sin(t);
  const s = S_PERS / (S_PERS - z);
  return [SX + SW / 2 + x * s, SY + SH / 2 + dy * s] as const;
}
const ESQ = {
  ti: esquinaPantalla(-SW / 2, -SH / 2),
  td: esquinaPantalla(SW / 2, -SH / 2),
  bd: esquinaPantalla(SW / 2, SH / 2),
  bi: esquinaPantalla(-SW / 2, SH / 2),
};
const HAZ = `polygon(${LX}px ${LY - L_ALTO / 2}px, ${ESQ.ti[0]}px ${ESQ.ti[1]}px, ${ESQ.td[0]}px ${ESQ.td[1]}px, ${ESQ.bd[0]}px ${ESQ.bd[1]}px, ${ESQ.bi[0]}px ${ESQ.bi[1]}px, ${LX}px ${LY + L_ALTO / 2}px)`;

/** Ruido de grano de película (SVG en línea, sin archivos) */
const GRANO =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

/** Generador pseudoaleatorio con semilla: mismas partículas en el servidor y en el navegador */
function semilla(n: number) {
  let s = n;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export default function Proyector({ items, index, onChange, onOpen, onSeccion, activo = true }: PropsAparato) {
  const reducir = useReducedMotion() ?? false;
  const n = items.length;
  const actual = items[index] ?? items[0];
  const [sala, setSala] = useState(false);

  const abrirSala = () => {
    onOpen?.(index);
    setSala(true);
  };

  const { pos, tactil, irA, scroll } = useCarrusel({
    count: n, index, onChange, onOpen: abrirSala, onSeccion, loop: false, enabled: activo && !sala,
  });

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

  // ---------- Movimiento de la cinta ----------
  const velocidad = useVelocity(pos);
  const tiraX = useTransform(() => GX - F / 2 - pos.get() * F);
  // Velocidad lineal de la cinta = velocidad angular × radio del rollo
  const giroTras = useTransform(() => ((pos.get() * F) / 46) * (180 / Math.PI));
  const giroFrente = useTransform(() => ((pos.get() * F) / 34) * (180 / Math.PI));
  // Mientras la cinta corre rápido, la pantalla muestra solo luz
  const imagenOp = useTransform(() => 1 - Math.min(1, Math.abs(velocidad.get()) / 3.5));

  // ---------- Partículas, parpadeo y traqueteo (un solo requestAnimationFrame) ----------
  const particulas = useMemo(() => {
    const r = semilla(7);
    return Array.from({ length: PARTICULAS }, () => {
      const t = 0.12 + r() * 0.85; // qué tan lejos del lente
      const u = r(); // dónde a lo alto del haz
      const bx = (1 - u) * ESQ.ti[0] + u * ESQ.bi[0];
      const by = (1 - u) * ESQ.ti[1] + u * ESQ.bi[1];
      return {
        x: LX + (bx - LX) * t,
        y: LY + (by - LY) * t,
        tam: 1 + r() * 2.2,
        fase: r() * Math.PI * 2,
        vel: 0.08 + r() * 0.18,
        amp: 5 + r() * 12,
      };
    });
  }, []);
  const motas = useRef<(HTMLSpanElement | null)[]>([]);
  const imagen = useRef<HTMLDivElement>(null);
  const haz = useRef<HTMLDivElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  const ultimoParpadeo = useRef(0);

  useAnimationFrame((t) => {
    const s = t / 1000;
    if (!reducir) {
      for (let i = 0; i < PARTICULAS; i++) {
        const el = motas.current[i];
        const p = particulas[i];
        if (!el) continue;
        const dx = Math.sin(s * p.vel + p.fase) * p.amp;
        const dy = Math.cos(s * p.vel * 0.7 + p.fase * 1.3) * p.amp * 0.6 - ((s * 3 * p.vel) % 1) * 4;
        el.style.transform = `translate3d(${(p.x + dx).toFixed(1)}px, ${(p.y + dy).toFixed(1)}px, 0)`;
        el.style.opacity = (0.35 + 0.45 * Math.sin(s * p.vel * 2 + p.fase) ** 2).toFixed(2);
      }
      // Parpadeo de proyector: la opacidad oscila apenas
      if (t - ultimoParpadeo.current > 55) {
        ultimoParpadeo.current = t;
        const f = 0.94 + Math.random() * 0.06;
        if (imagen.current) imagen.current.style.opacity = f.toFixed(3);
        if (haz.current) haz.current.style.opacity = (0.82 + (f - 0.94) * 2.5).toFixed(3);
      }
      // Traqueteo de 1 px mientras la cinta corre
      if (cuerpo.current) {
        const corre = Math.abs(velocidad.get()) > 0.05;
        cuerpo.current.style.transform = corre
          ? `translate(${(Math.random() - 0.5).toFixed(2)}px, ${(Math.random() - 0.5).toFixed(2)}px)`
          : 'none';
      }
    }
  });

  const c = actual.color;

  return (
    <div
      role="group"
      aria-roledescription="proyector"
      aria-label={`Proyector. ${n} películas. Flechas izquierda y derecha para correr la cinta, Enter para proyectar.`}
      style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}
    >
      <div ref={marco} style={{ position: 'relative', width: '100%', maxWidth: W * 1.08, height: H * escala, opacity: escala ? 1 : 0 }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${escala})`, transformOrigin: '0 0' }}>

          {/* ---------- Haz de luz con polvo ---------- */}
          <div aria-hidden style={{ position: 'absolute', inset: 0, clipPath: HAZ, pointerEvents: 'none' }}>
            <div
              ref={haz}
              style={{
                position: 'absolute', inset: 0, opacity: 0.85, transition: 'background 0.8s ease',
                background: `linear-gradient(100deg, rgba(255,248,230,0.55) ${LX - 4}px, ${c}55 ${LX + 90}px, ${c}24 ${ESQ.td[0]}px)`,
              }}
            />
            {particulas.map((p, i) => (
              <span
                key={i}
                ref={(el) => { motas.current[i] = el; }}
                style={{
                  position: 'absolute', left: 0, top: 0, width: p.tam, height: p.tam, borderRadius: '50%',
                  background: 'rgba(255,250,240,0.9)', boxShadow: '0 0 3px rgba(255,250,240,0.8)',
                  transform: `translate3d(${p.x}px, ${p.y}px, 0)`, opacity: 0.5,
                }}
              />
            ))}
          </div>

          {/* ---------- Pantalla ---------- */}
          <div style={{ position: 'absolute', left: SX, top: SY, width: SW, height: SH, transform: `perspective(${S_PERS}px) rotateY(${S_ROT}deg)` }}>
            <div style={{ position: 'absolute', inset: -7, background: '#0c0b0a', borderRadius: 3, boxShadow: '0 20px 40px rgba(0,0,0,0.5)' }} />
            <button
              type="button"
              onClick={abrirSala}
              aria-label={`Proyectar ${actual.titulo} en la sala`}
              tabIndex={-1}
              style={{ all: 'unset', position: 'absolute', inset: 0, cursor: 'pointer', overflow: 'hidden', background: '#e9e3d6' }}
            >
              {/* Luz sola (se ve cuando la cinta corre) */}
              <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 30% 50%, #fffaf0, ${matiz(c, 0.75)})`, transition: 'background 0.8s ease' }} />
              <motion.div style={{ position: 'absolute', inset: 0, opacity: imagenOp }}>
                <div ref={imagen} style={{ position: 'absolute', inset: 0 }}>
                  <AnimatePresence initial={false}>
                    <motion.div
                      key={actual.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.35, ease: 'easeOut' }}
                      style={{ position: 'absolute', inset: 0 }}
                    >
                      <Fotograma item={actual} tam="pantalla" />
                    </motion.div>
                  </AnimatePresence>
                </div>
              </motion.div>
              <Grano activo={!reducir} opacidad={0.16} />
              <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.45))' }} />
            </button>
          </div>

          {/* ---------- Proyector ---------- */}
          <div ref={cuerpo} aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            {/* Pie */}
            <div style={{ position: 'absolute', left: 112, top: 300, width: 40, height: 52, background: 'linear-gradient(90deg, #1b1c1f, #3a3c41 50%, #1b1c1f)' }} />
            <div style={{ position: 'absolute', left: 66, top: 346, width: 132, height: 14, borderRadius: 7, background: 'linear-gradient(#34363b, #141518)', boxShadow: '0 8px 16px rgba(0,0,0,0.5)' }} />
            {/* Brazos de las bobinas */}
            <div style={{ position: 'absolute', left: BOB_TRAS.x - 4, top: BOB_TRAS.y, width: 8, height: 100, background: 'linear-gradient(90deg, #2a2c30, #55585e, #2a2c30)', transform: 'rotate(-14deg)', transformOrigin: '50% 0' }} />
            <div style={{ position: 'absolute', left: BOB_FRENTE.x - 4, top: BOB_FRENTE.y, width: 8, height: 108, background: 'linear-gradient(90deg, #2a2c30, #55585e, #2a2c30)', transform: 'rotate(12deg)', transformOrigin: '50% 0' }} />
            {/* Cinta entre las bobinas y el cuerpo */}
            <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
              <path d={`M ${BOB_TRAS.x - 30} ${BOB_TRAS.y + 38} Q 70 210 112 196`} stroke="#0b0b0b" strokeWidth="4" fill="none" />
              <path d={`M ${BOB_FRENTE.x + 34} ${BOB_FRENTE.y + 40} Q 236 170 214 196`} stroke="#0b0b0b" strokeWidth="4" fill="none" />
            </svg>
            {/* Cuerpo */}
            <div
              style={{
                position: 'absolute', left: 44, top: 186, width: 196, height: 118, borderRadius: 14,
                background: 'linear-gradient(160deg, #3b3e44 0%, #24262a 45%, #141518 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -2px 0 rgba(0,0,0,0.5), 0 18px 30px rgba(0,0,0,0.55)',
              }}
            >
              {/* Rejilla de ventilación */}
              <div style={{ position: 'absolute', left: 16, top: 18, width: 70, height: 46, borderRadius: 6, background: 'repeating-linear-gradient(90deg, #0d0e10 0 4px, #2e3035 4px 7px)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)' }} />
              {/* Placa */}
              <div style={{ position: 'absolute', left: 100, top: 20, width: 78, height: 20, borderRadius: 3, background: 'linear-gradient(#c9b98f, #8f7d52)', color: '#2a2214', fontSize: 8, fontWeight: 700, letterSpacing: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                ARCHIVO 35
              </div>
              {/* Perillas y piloto */}
              <div style={{ position: 'absolute', left: 104, top: 56, width: 22, height: 22, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #6a6d73, #1a1b1e)', boxShadow: '0 2px 3px rgba(0,0,0,0.6)' }} />
              <div style={{ position: 'absolute', left: 136, top: 56, width: 22, height: 22, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #6a6d73, #1a1b1e)', boxShadow: '0 2px 3px rgba(0,0,0,0.6)' }} />
              <div style={{ position: 'absolute', left: 168, top: 62, width: 9, height: 9, borderRadius: '50%', background: '#ff4b3a', boxShadow: '0 0 8px 2px rgba(255,75,58,0.7)' }} />
              {/* Remaches */}
              {[[10, 10], [184, 10], [10, 104], [184, 104]].map(([x, y]) => (
                <div key={`${x}-${y}`} style={{ position: 'absolute', left: x - 2, top: y - 2, width: 4, height: 4, borderRadius: '50%', background: '#6b6e74' }} />
              ))}
              {/* Ventanilla de la lámpara: toma el color de la película */}
              <div style={{ position: 'absolute', left: 16, top: 78, width: 70, height: 24, borderRadius: 4, background: `linear-gradient(90deg, #120f0a, ${c}aa, #120f0a)`, boxShadow: `0 0 14px ${c}66`, transition: 'background 0.8s ease, box-shadow 0.8s ease' }} />
            </div>
            {/* Lente */}
            <div style={{ position: 'absolute', left: 236, top: LY - 19, width: 34, height: 38, borderRadius: 4, background: 'linear-gradient(#4b4e54, #1c1d20)' }} />
            <div style={{ position: 'absolute', left: 262, top: LY - 15, width: 18, height: 30, borderRadius: '3px 8px 8px 3px', background: 'linear-gradient(#5d6066, #26282c)' }} />
            <div style={{ position: 'absolute', left: LX - 6, top: LY - 11, width: 12, height: 22, borderRadius: '50%', background: `radial-gradient(circle, #fffaf0, ${c})`, boxShadow: `0 0 18px 6px ${c}88`, transition: 'background 0.8s ease, box-shadow 0.8s ease' }} />
          </div>

          {/* ---------- Bobinas (giran con la cinta) ---------- */}
          <Bobina x={BOB_TRAS.x} y={BOB_TRAS.y} giro={giroTras} relleno={0.78} />
          <Bobina x={BOB_FRENTE.x} y={BOB_FRENTE.y} giro={giroFrente} relleno={0.55} />

          {/* ---------- Tira de 35 mm ---------- */}
          <div
            style={{
              position: 'absolute', left: 0, top: TIRA_Y, width: W, height: TIRA_H, overflow: 'hidden',
              WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent)',
              maskImage: 'linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent)',
            }}
          >
            <motion.div style={{ position: 'absolute', left: 0, top: 0, height: TIRA_H, width: Math.max(1, n) * F, x: tiraX }}>
              {/* Película con "cola" vacía a los lados, como el inicio y el final de un rollo */}
              <div style={{ position: 'absolute', left: -W, right: -W, top: 0, bottom: 0, background: '#0d0c0b' }}>
                <div style={perforaciones(5)} />
                <div style={perforaciones(TIRA_H - 13)} />
                <div style={{ position: 'absolute', left: 0, width: W, top: 17, bottom: 17, background: 'repeating-linear-gradient(90deg, #1a1816 0 104px, transparent 104px 118px)', opacity: 0.8 }} />
                <div style={{ position: 'absolute', right: 0, width: W, top: 17, bottom: 17, background: 'repeating-linear-gradient(90deg, transparent 0 7px, #1a1816 7px 111px, transparent 111px 118px)', opacity: 0.8 }} />
              </div>
              {items.map((it, i) => (
                <Cuadro key={it.id} item={it} i={i} pos={pos} activo={i === index} onClick={() => (i === index ? abrirSala() : irA(i))} />
              ))}
            </motion.div>
            {/* Ventanilla: la luz que atraviesa el cuadro frente al lente */}
            <div
              aria-hidden
              style={{
                position: 'absolute', left: GX - F / 2 - 4, top: 8, width: F + 8, height: TIRA_H - 16, pointerEvents: 'none',
                borderRadius: 6, boxShadow: `0 0 0 2px rgba(255,248,230,0.35), 0 0 26px 4px ${c}77`, transition: 'box-shadow 0.8s ease',
              }}
            />
          </div>

          {/* ---------- Capa táctil: scroll nativo con snap ---------- */}
          {tactil && (
            <div
              ref={scroll.ref}
              onScroll={scroll.onScroll}
              onTouchStart={scroll.onTouchStart}
              onTouchEnd={scroll.onTouchEnd}
              onClick={abrirSala}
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
        {tactil ? 'TOCA PARA PROYECTAR EN LA SALA' : 'CLIC EN LA PANTALLA PARA PROYECTAR EN LA SALA'}
      </div>

      <AnimatePresence>
        {sala && <Sala item={actual} reducir={reducir} onCerrar={() => setSala(false)} />}
      </AnimatePresence>
    </div>
  );
}

// ---------- Piezas ----------

const perforaciones = (top: number): CSSProperties => ({
  position: 'absolute', left: 0, right: 0, top, height: 8,
  backgroundImage: 'linear-gradient(90deg, #e6dfd0 0 8px, transparent 8px)', backgroundSize: '15px 8px', backgroundRepeat: 'repeat-x',
  opacity: 0.85,
});

function Bobina({ x, y, giro, relleno }: { x: number; y: number; giro: MotionValue<number>; relleno: number }) {
  const r = BOB_R;
  // Brida con 5 agujeros redondos (evenodd los recorta)
  const agujeros = Array.from({ length: 5 }, (_, k) => {
    const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
    const cx = r + Math.cos(a) * r * 0.55;
    const cy = r + Math.sin(a) * r * 0.55;
    const ra = r * 0.26;
    return `M ${cx + ra} ${cy} A ${ra} ${ra} 0 1 0 ${cx - ra} ${cy} A ${ra} ${ra} 0 1 0 ${cx + ra} ${cy} Z`;
  }).join(' ');
  const borde = `M ${2 * r} ${r} A ${r} ${r} 0 1 0 0 ${r} A ${r} ${r} 0 1 0 ${2 * r} ${r} Z`;
  return (
    <motion.svg
      aria-hidden
      width={r * 2}
      height={r * 2}
      viewBox={`0 0 ${r * 2} ${r * 2}`}
      style={{ position: 'absolute', left: x - r, top: y - r, rotate: giro, filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.55))', overflow: 'visible' }}
    >
      <defs>
        <radialGradient id={`metal-${x}`} cx="40%" cy="35%" r="75%">
          <stop offset="0" stopColor="#7d8187" />
          <stop offset="0.6" stopColor="#43464c" />
          <stop offset="1" stopColor="#25272b" />
        </radialGradient>
      </defs>
      {/* Película enrollada (se ve a través de los agujeros) */}
      <circle cx={r} cy={r} r={r * relleno} fill="#141210" />
      <circle cx={r} cy={r} r={r * relleno} fill="none" stroke="#2a2622" strokeWidth="1" strokeDasharray="2 3" />
      <path d={`${borde} ${agujeros}`} fill={`url(#metal-${x})`} fillRule="evenodd" stroke="#1a1b1e" strokeWidth="1.5" />
      {/* Cubo central */}
      <circle cx={r} cy={r} r={r * 0.16} fill="#9a9ea4" stroke="#2a2c30" strokeWidth="2" />
      <rect x={r - 2} y={r - r * 0.16} width="4" height={r * 0.12} fill="#2a2c30" />
    </motion.svg>
  );
}

function Cuadro({ item, i, pos, activo, onClick }: { item: Item; i: number; pos: MotionValue<number>; activo: boolean; onClick: () => void }) {
  const idx = useRef(i);
  idx.current = i;
  // Los cuadros fuera de la ventanilla se ven sin luz
  const sombra = useTransform(() => Math.min(0.68, Math.abs(idx.current - pos.get()) * 0.62));
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={activo ? `Proyectar ${item.titulo}` : `Correr la cinta a ${item.titulo}`}
      tabIndex={-1}
      style={{ all: 'unset', cursor: 'pointer', position: 'absolute', left: i * F + 7, top: 17, width: F - 14, height: TIRA_H - 34, borderRadius: 3, overflow: 'hidden' }}
    >
      <Fotograma item={item} tam="cuadro" />
      <motion.div style={{ position: 'absolute', inset: 0, background: '#050404', opacity: sombra }} />
    </button>
  );
}

/** La "imagen" de una película mientras no tengamos pósters: color, título y autor */
function Fotograma({ item, tam }: { item: Item; tam: 'cuadro' | 'pantalla' | 'sala' }) {
  const g = tam === 'pantalla' ? 0.42 : 0.2;
  const sala = tam === 'sala';
  return (
    <div
      style={{
        position: 'absolute', inset: 0, color: item.tinta, overflow: 'hidden',
        background: `radial-gradient(ellipse at 30% 25%, ${matiz(item.color, 0.25)}, ${item.color} 45%, ${matiz(item.color, -0.45)})`,
        display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', boxSizing: 'border-box',
        padding: sala ? 'clamp(14px, 4vw, 48px) clamp(16px, 5vw, 56px)' : `${48 * g}px ${56 * g}px`,
      }}
    >
      {item.portada && <ArteAncho item={item} />}
      {!item.portada && <span style={{ fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: sala ? 'clamp(24px, 5.6vw, 64px)' : 64 * g + (tam === 'cuadro' ? 3 : 0), lineHeight: 0.95, textTransform: 'uppercase', letterSpacing: 0.5 }}>
        {item.titulo}
      </span>}
      {!item.portada && tam !== 'cuadro' && (
        <span style={{ fontFamily: 'var(--f-mono)', fontSize: sala ? 'clamp(10px, 1.7vw, 21px)' : 18 * g + 3, marginTop: sala ? 'clamp(4px, 1vw, 10px)' : 10 * g, opacity: 0.85, textTransform: 'uppercase' }}>
          {[item.autor, item.anio].filter(Boolean).join(' · ')}
        </span>
      )}
    </div>
  );
}

/** Grano de película: textura de ruido que salta de lugar unas 12 veces por segundo */
function Grano({ activo, opacidad }: { activo: boolean; opacidad: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!activo) return;
    const id = setInterval(() => {
      if (ref.current) ref.current.style.transform = `translate(${Math.floor(Math.random() * 60 - 30)}px, ${Math.floor(Math.random() * 60 - 30)}px)`;
    }, 85);
    return () => clearInterval(id);
  }, [activo]);
  return (
    <div
      ref={ref}
      aria-hidden
      style={{ position: 'absolute', inset: -40, backgroundImage: GRANO, opacity: opacidad, mixBlendMode: 'overlay', pointerEvents: 'none' }}
    />
  );
}

// ---------- La sala: se apaga todo, cuenta regresiva y proyección grande ----------

function Sala({ item, reducir, onCerrar }: { item: Item; reducir: boolean; onCerrar: () => void }) {
  const [cuenta, setCuenta] = useState(reducir ? 0 : 3);
  const cerrar = useRef<HTMLButtonElement>(null);
  const brillo = useMotionValue(1);

  useEffect(() => {
    if (cuenta === 0) return;
    const t = setTimeout(() => setCuenta((v) => v - 1), 820);
    return () => clearTimeout(t);
  }, [cuenta]);

  useEffect(() => {
    cerrar.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCerrar();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onCerrar]);

  // Parpadeo leve de la proyección
  useEffect(() => {
    if (reducir || cuenta > 0) return;
    const id = setInterval(() => brillo.set(0.93 + Math.random() * 0.07), 60);
    return () => clearInterval(id);
  }, [reducir, cuenta, brillo]);

  const datos: Array<[string, string]> = [
    ['ESTADO', item.estado],
    ['DÓNDE', item.donde],
    ['FECHA', formatearFecha(item.fecha)],
  ];

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Sala de cine: ${item.titulo}`}
      onKeyDown={(e) => {
        // Que las flechas no lleguen al estante; Escape se atiende aquí porque
        // detener la propagación también impide que llegue al listener de window
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          onCerrar();
        }
      }}
      onClick={onCerrar}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducir ? 0.2 : 0.6, ease: 'easeInOut' }}
      style={{
        position: 'fixed', inset: 0, zIndex: 500, background: 'rgba(4,3,2,0.94)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 20, boxSizing: 'border-box', color: '#F3EADB', fontFamily: 'var(--f-mono)', overflowY: 'auto',
      }}
    >
      {/* Luz de la proyección que ilumina la sala */}
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at 50% 45%, ${item.color}30, transparent 65%)`, pointerEvents: 'none' }} />

      <AnimatePresence mode="wait">
        {cuenta > 0 ? (
          <motion.div
            key="cuenta"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.25 }}
            aria-live="assertive"
            style={{ position: 'relative', width: 'min(300px, 70vw)', aspectRatio: '1', borderRadius: 18, overflow: 'hidden', background: '#a39d8f' }}
          >
            <Cuenta numero={cuenta} />
            <Grano activo opacidad={0.35} />
          </motion.div>
        ) : (
          <motion.div
            key="peli"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reducir ? 0.2 : 0.7, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ position: 'relative', width: 'min(1100px, 94vw)', display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <motion.div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', maxHeight: '78vh', overflow: 'hidden', borderRadius: 4, opacity: brillo, boxShadow: `0 0 120px ${item.color}40` }}>
              <Fotograma item={item} tam="sala" />
              <Grano activo={!reducir} opacidad={0.14} />
              <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at center, transparent 58%, rgba(0,0,0,0.55))', pointerEvents: 'none' }} />
            </motion.div>
              {/* Mi reseña encima de la proyección (debajo, en el cel) */}
              <div
                className="sala-resena"
                style={{
                  background: 'rgba(10,8,6,0.62)', backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12, padding: 18, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 10,
                }}
              >
                <span style={{ fontSize: 10, letterSpacing: 1, color: '#CFC3B0' }}>{TIPOS[item.tipo].kind.toUpperCase()} · MI RESEÑA</span>
                <span aria-label={`${item.estrellas} de 5 estrellas`} style={{ color: '#F2B84B', fontSize: 18, letterSpacing: 3 }}>
                  {'★'.repeat(item.estrellas) + '☆'.repeat(5 - item.estrellas)}
                </span>
                <p style={{ margin: 0, fontFamily: 'var(--f-texto)', fontSize: 15, lineHeight: 1.55 }}>{item.opinion || 'Sin opinión todavía.'}</p>
                {item.nota && <p style={{ margin: 0, fontFamily: 'var(--f-texto)', fontSize: 13, lineHeight: 1.5, color: '#CFC3B0' }}>Nota: {item.nota}</p>}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {datos.filter(([, v]) => v).map(([k, v]) => (
                    <span
                      key={k}
                      style={{
                        fontSize: 10, letterSpacing: 1, padding: '4px 8px', borderRadius: 999,
                        background: k === 'ESTADO' ? COLOR_ESTADO[item.estado] : 'rgba(255,255,255,0.1)', color: k === 'ESTADO' ? '#1A1410' : '#F3EADB',
                      }}
                    >
                      {k} · {v}
                    </span>
                  ))}
                </div>
              </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        ref={cerrar}
        type="button"
        onClick={(e) => { e.stopPropagation(); onCerrar(); }}
        style={{
          position: 'absolute', top: 16, right: 16, height: 40, padding: '0 16px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.3)',
          background: 'rgba(255,255,255,0.08)', color: '#F3EADB', fontFamily: 'var(--f-mono)', fontSize: 11, fontWeight: 700, letterSpacing: 1, cursor: 'pointer',
        }}
      >
        ENCENDER LA LUZ · ESC
      </button>
    </motion.div>,
    document.body,
  );
}

/** Cuenta regresiva de cine viejo: número dentro de un círculo con una manecilla que barre */
function Cuenta({ numero }: { numero: number }) {
  const barrido = useMotionValue(0);
  useEffect(() => {
    barrido.jump(0);
    const c = animate(barrido, 360, { duration: 0.82, ease: 'linear' });
    return () => c.stop();
  }, [numero, barrido]);
  const fondo = useTransform(
    () => `conic-gradient(from 0deg, rgba(40,36,30,0.55) 0deg ${barrido.get()}deg, transparent ${barrido.get()}deg 360deg)`,
  );
  const manecilla = useTransform(() => barrido.get());

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <motion.div style={{ position: 'absolute', inset: 0, background: fondo }} />
      {/* Cruz y círculos */}
      <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 2, marginLeft: -1, background: '#2a2620' }} />
      <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 2, marginTop: -1, background: '#2a2620' }} />
      <div style={{ position: 'absolute', inset: '10%', borderRadius: '50%', border: '3px solid #f4efe4' }} />
      <div style={{ position: 'absolute', inset: '18%', borderRadius: '50%', border: '2px solid #f4efe4' }} />
      <motion.div style={{ position: 'absolute', left: '50%', top: 0, width: 3, height: '50%', marginLeft: -1.5, background: '#1d1a16', transformOrigin: '50% 100%', rotate: manecilla }} />
      <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 'min(150px, 34vw)', color: '#1d1a16' }}>
        {numero}
      </span>
    </div>
  );
}
