'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue,
} from 'motion/react';
import { CONSOLAS } from '@/lib/catalogo';
import { matiz, type Item } from '@/lib/items';
import { useCarrusel, useLugares } from '@/lib/useCarrusel';
import type { ConsolaId } from '@/lib/tipos';
import type { PropsAparato } from './tipos';
import { Arte } from './Arte';

// ---------- Geometría de la escena ----------
const W = 600;
const H = 480;
const CX = W / 2;
/** Altura del piso del carrusel (donde se paran las cajas) */
const PISO = 362;
/** Techo de la vitrina */
const TECHO = 112;
/** Cámara: un poco desde arriba para ver el plato del carrusel */
const P = 1100;
const CAM_X = -5;
/** Las cajas de la vitrina son las del estante a esta escala */
const K = 0.48;
/** Medida base de las caras: se escalan a la medida real con transform */
const B = 100;
/** Vista recortada para el cel */
/** Lugares del carrusel: con más juegos, los de atrás se van cambiando (no crece) */
const MAX_LUGARES = 8;
const COMPACTO_HASTA = 520;
const VW_COMPACTO = 470;

const SPRING_MORPH = { stiffness: 140, damping: 20 };
const SPRING_VIDRIO = { type: 'spring', stiffness: 130, damping: 22 } as const;
const SPRING_SACAR = { type: 'spring', stiffness: 150, damping: 21 } as const;
const SPRING_ABRIR = { type: 'spring', stiffness: 95, damping: 16 } as const;
const SPRING_FLOTAR = { type: 'spring', stiffness: 110, damping: 14 } as const;

const consola = (it: Item) => CONSOLAS[it.consolaId ?? 'ps5'];

/** Medidas de la caja en la vitrina (ancho, alto y grosor) */
function medidas(id: ConsolaId) {
  const c = CONSOLAS[id];
  return { w: c.ow * K, h: c.oh * K, d: c.medio === 'disco' ? 11 : c.medio === 'cartucho' ? 8 : 4 };
}

/** Color de las tiras de luz: la familia de la consola, o el ícono si es de teléfono */
const colorLed = (it: Item) => consola(it).led ?? matiz(it.color, 0.3);

export default function Vitrina({ items, index, onChange, onOpen, onSeccion, activo = true }: PropsAparato) {
  const reducir = useReducedMotion() ?? false;
  const n = items.length;
  const lugares = Math.min(Math.max(n, 7), MAX_LUGARES);
  const paso = 360 / lugares;
  const loop = n >= 7;
  // Radio para que las cajas más anchas no se encimen
  const radio = Math.max(150, (K * 240 + 22) / 2 / Math.tan(Math.PI / lugares));
  const RG = radio + 58; // radio del vidrio
  const ry = RG * 0.13; // las tapas del cilindro se ven como elipses
  const actual = items[index] ?? items[0];

  // ---------- Caja sacada ----------
  const [fuera, setFuera] = useState(false);
  const vidrio = useMotionValue(0);
  const salir = useMotionValue(0);
  const abrir = useMotionValue(0);
  const flotar = useMotionValue(0);
  const generacion = useRef(0);

  async function sacar() {
    const g = ++generacion.current;
    onOpen?.(index);
    setFuera(true);
    if (reducir) { vidrio.jump(1); salir.jump(1); abrir.jump(1); flotar.jump(1); return; }
    await animate(vidrio, 1, SPRING_VIDRIO);
    if (g !== generacion.current) return;
    await animate(salir, 1, SPRING_SACAR);
    if (g !== generacion.current) return;
    await animate(abrir, 1, SPRING_ABRIR);
    if (g !== generacion.current) return;
    animate(flotar, 1, SPRING_FLOTAR);
  }

  async function guardar(inmediato = false) {
    const g = ++generacion.current;
    if (reducir || inmediato) {
      flotar.jump(0); abrir.jump(0); salir.jump(0); vidrio.jump(0); setFuera(false); return;
    }
    animate(flotar, 0, { duration: 0.18 });
    await animate(abrir, 0, SPRING_ABRIR);
    if (g !== generacion.current) return;
    await animate(salir, 0, SPRING_SACAR);
    if (g !== generacion.current) return;
    setFuera(false);
    animate(vidrio, 0, SPRING_VIDRIO);
  }

  const alternar = () => (fuera ? void guardar() : void sacar());

  const indicePrevio = useRef(index);
  const fueraRef = useRef(fuera);
  fueraRef.current = fuera;
  useEffect(() => {
    if (indicePrevio.current === index) return;
    indicePrevio.current = index;
    if (fueraRef.current) void guardar(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const { pos, tactil, irA, scroll } = useCarrusel({
    count: n, index, onChange, onOpen: alternar, onSeccion, loop, enabled: activo,
  });

  const giro = useTransform(() => -pos.get() * paso);
  const enAro = useLugares(pos, n, lugares);

  // ---------- Escala responsiva ----------
  const marco = useRef<HTMLDivElement>(null);
  const [vista, setVista] = useState({ escala: 0, compacto: false });
  useLayoutEffect(() => {
    const el = marco.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const ancho = e.contentRect.width;
      const compacto = ancho < COMPACTO_HASTA;
      setVista({ compacto, escala: Math.min(1.08, ancho / (compacto ? VW_COMPACTO : W + 16)) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { escala, compacto } = vista;
  const anchoVista = compacto ? VW_COMPACTO : W;
  const corte = (W - anchoVista) / 2;

  // ---------- El vidrio: reflejos que se mueven al revés del giro ----------
  const anchoReflejos = RG * 2 + 120;
  const reflejo = (base: number) => (v: number) => {
    const x = base + v * paso * 2.1;
    return ((x % anchoReflejos) + anchoReflejos) % anchoReflejos - 60;
  };
  const r1 = useTransform(pos, reflejo(40));
  const r2 = useTransform(pos, reflejo(190));
  const r3 = useTransform(pos, reflejo(330));
  const vidrioX = useTransform(() => vidrio.get() * (RG * 2 + 30));
  const vidrioOp = useTransform(() => 1 - vidrio.get() * 0.85);

  if (!actual) return null;
  const led = colorLed(actual);
  const esTel = consola(actual).medio === 'telefono';
  const anuncio = `${tactil ? 'TOCA' : 'CLIC EN'} ${esTel ? 'EL TELÉFONO' : 'LA CAJA'} DE ENFRENTE PARA ${esTel ? 'ABRIR EL JUEGO' : 'ABRIRLA'}`;

  return (
    <div
      role="group"
      aria-roledescription="vitrina giratoria"
      aria-label={`Vitrina de juegos. ${n} juegos. Flechas izquierda y derecha para girarla, Enter para sacar el juego.`}
      style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}
    >
      <div ref={marco} style={{ position: 'relative', width: '100%', maxWidth: W * 1.08, height: H * escala, opacity: escala ? 1 : 0 }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: anchoVista, height: H, transform: `scale(${escala})`, transformOrigin: '0 0', overflow: 'hidden', borderRadius: 18 }}>
          <div style={{ position: 'absolute', left: -corte, top: 0, width: W, height: H }}>

            {/* Tienda a media luz */}
            <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 70% 60% at 50% 40%, rgba(40,46,62,0.55), transparent 75%), linear-gradient(transparent 72%, rgba(0,0,0,0.5))' }} />
            {/* Luz de la tira de abajo sobre el piso */}
            <div aria-hidden style={{ position: 'absolute', left: CX - RG - 60, width: RG * 2 + 120, top: PISO + 30, height: 120, borderRadius: '50%', background: led, opacity: 0.22, filter: 'blur(28px)', transition: 'background-color 0.8s' }} />

            {/* Base negra con su tira de luz */}
            <Cilindro cx={CX} r={RG + 8} ry={ry + 2} y={PISO + 6} alto={58} color="#0c0d10" tapa="#1a1c21" led={led} ledArriba z={0} />

            {/* Vidrio, mitad de atrás */}
            <div aria-hidden style={{ position: 'absolute', left: CX - RG, top: TECHO, width: RG * 2, height: PISO + 10 - TECHO, borderRadius: `${RG}px / ${ry}px`, background: 'linear-gradient(90deg, rgba(190,210,255,0.12), rgba(190,210,255,0.03) 25%, rgba(190,210,255,0.03) 75%, rgba(190,210,255,0.12))', border: '1px solid rgba(255,255,255,0.08)', zIndex: 1 }} />

            {/* ---------- Carrusel en 3D ---------- */}
            <div style={{ position: 'absolute', inset: 0, perspective: P, perspectiveOrigin: `${CX}px 190px`, zIndex: 2 }}>
              <div style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateX(${CAM_X}deg)`, transformOrigin: `${CX}px ${PISO}px` }}>
                <motion.div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transformStyle: 'preserve-3d', rotateY: giro, transformOrigin: `${CX}px 0` }}>
                  {/* Plato del carrusel */}
                  <div
                    aria-hidden
                    style={{
                      position: 'absolute', left: CX - radio - 34, top: PISO - radio - 34, width: (radio + 34) * 2, height: (radio + 34) * 2, borderRadius: '50%',
                      transform: 'rotateX(90deg)', transformOrigin: '50% 50%',
                      background: 'repeating-conic-gradient(from 0deg, #22252b 0 6deg, #1b1d22 6deg 12deg)',
                      boxShadow: 'inset 0 0 0 4px #33363d, inset 0 0 30px rgba(0,0,0,0.6)',
                    }}
                  />
                  {enAro.map(({ j, i }) => items[i] && (
                    <Lugar
                      key={items[i].id}
                      item={items[i]}
                      k={j}
                      paso={paso}
                      radio={radio}
                      pos={pos}
                      oculto={fuera && i === index}
                      reducir={reducir}
                      onClick={() => (i === index ? alternar() : irA(i))}
                    />
                  ))}
                </motion.div>
              </div>
            </div>

            {/* Vidrio, mitad de enfrente: se desliza de lado al abrir */}
            <motion.div
              aria-hidden
              style={{
                position: 'absolute', left: CX - RG, top: TECHO, width: RG * 2, height: PISO + 10 - TECHO, borderRadius: `${RG}px / ${ry}px`,
                overflow: 'hidden', zIndex: 3, x: vidrioX, opacity: vidrioOp, pointerEvents: 'none',
                background: 'linear-gradient(90deg, rgba(220,232,255,0.16), rgba(220,232,255,0.02) 18%, rgba(220,232,255,0.02) 82%, rgba(220,232,255,0.14))',
                boxShadow: 'inset 8px 0 14px -6px rgba(255,255,255,0.35), inset -8px 0 14px -6px rgba(255,255,255,0.28)',
              }}
            >
              {/* Luz de las tiras sobre las cajas */}
              <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse 70% 26% at 50% 100%, ${led}40, transparent 70%), radial-gradient(ellipse 70% 18% at 50% 0%, ${led}2e, transparent 70%)`, mixBlendMode: 'screen', transition: 'background 0.8s' }} />
              {/* Reflejos (parallax al revés del giro) */}
              <motion.div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 34, x: r1, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.16) 40%, rgba(255,255,255,0.05) 70%, transparent)', skewX: -8 }} />
              <motion.div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 12, x: r2, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)', skewX: -8 }} />
              <motion.div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 60, x: r3, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.07) 50%, transparent)', skewX: -8 }} />
            </motion.div>

            {/* Techo negro con su tira de luz */}
            <Cilindro cx={CX} r={RG + 8} ry={ry + 2} y={TECHO - 30} alto={34} color="#0c0d10" tapa="#24262c" led={led} z={4} letrero="JUEGOS" />

            {/* ---------- Juego sacado ---------- */}
            {fuera && (
              <Sacado
                item={actual}
                radio={radio}
                anchoVista={anchoVista}
                salir={salir}
                abrir={abrir}
                flotar={flotar}
                onClick={alternar}
              />
            )}
          </div>

          {/* ---------- Capa táctil ---------- */}
          {tactil && (
            <div
              ref={scroll.ref}
              onScroll={scroll.onScroll}
              onClick={alternar}
              className="sin-barra"
              style={{
                position: 'absolute', inset: 0, zIndex: 300, overflowX: 'auto', overflowY: 'hidden', display: 'flex',
                scrollSnapType: 'x mandatory', touchAction: 'pan-x pan-y', overscrollBehaviorX: 'contain',
              }}
            >
              {items.map((it) => <div key={it.id} style={{ flex: '0 0 100%', height: '100%', scrollSnapAlign: 'center' }} />)}
            </div>
          )}
        </div>
      </div>

      <div aria-live="polite" style={{ fontSize: 11, letterSpacing: 1, color: '#CFC3B0', textAlign: 'center', minHeight: 16 }}>
        {fuera ? `${tactil ? 'TOCA' : 'CLIC'} PARA GUARDARLO EN LA VITRINA` : anuncio}
      </div>
    </div>
  );
}

// ---------- Un lugar del carrusel ----------

interface PropsLugar {
  item: Item;
  k: number;
  paso: number;
  radio: number;
  pos: MotionValue<number>;
  oculto: boolean;
  reducir: boolean;
  onClick: () => void;
}

function Lugar({ item, k, paso, radio, pos, oculto, reducir, onClick }: PropsLugar) {
  const conf = useRef({ k, paso });
  conf.current = { k, paso };
  const frente = () => Math.cos(((conf.current.k - pos.get()) * conf.current.paso * Math.PI) / 180);
  const sombra = useTransform(() => ((1 - frente()) / 2) * 0.8);
  const brillo = useTransform(() => Math.max(0, (frente() - 0.94) / 0.06) * 0.16);

  return (
    <div
      onClick={onClick}
      style={{
        position: 'absolute', left: CX, top: PISO, width: 0, height: 0, cursor: 'pointer',
        transformStyle: 'preserve-3d', transform: `rotateY(${k * paso}deg) translateZ(${radio}px)`,
        visibility: oculto ? 'hidden' : 'visible',
      }}
    >
      <Caja3D item={item} sombra={sombra} brillo={brillo} reducir={reducir} />
    </div>
  );
}

// ---------- Caja con grosor real, que se transforma al cambiar de consola ----------

function Caja3D({ item, sombra, brillo, reducir }: { item: Item; sombra: MotionValue<number>; brillo: MotionValue<number>; reducir: boolean }) {
  const c = consola(item);
  const m = medidas(item.consolaId ?? 'ps5');
  const w = useSpring(m.w, SPRING_MORPH);
  const h = useSpring(m.h, SPRING_MORPH);
  const d = useSpring(m.d, SPRING_MORPH);
  useEffect(() => {
    if (reducir) { w.jump(m.w); h.jump(m.h); d.jump(m.d); return; }
    w.set(m.w); h.set(m.h); d.set(m.d);
  }, [m.w, m.h, m.d, reducir, w, h, d]);

  const frente = useTransform(() => `translate3d(0px, ${-h.get() / 2}px, ${d.get() / 2}px) scale(${w.get() / B}, ${h.get() / B})`);
  const atras = useTransform(() => `translate3d(0px, ${-h.get() / 2}px, ${-d.get() / 2}px) rotateY(180deg) scale(${w.get() / B}, ${h.get() / B})`);
  const izq = useTransform(() => `translate3d(${-w.get() / 2}px, ${-h.get() / 2}px, 0px) rotateY(-90deg) scale(${d.get() / B}, ${h.get() / B})`);
  const der = useTransform(() => `translate3d(${w.get() / 2}px, ${-h.get() / 2}px, 0px) rotateY(90deg) scale(${d.get() / B}, ${h.get() / B})`);
  const arriba = useTransform(() => `translate3d(0px, ${-h.get()}px, 0px) rotateX(90deg) scale(${w.get() / B}, ${d.get() / B})`);
  const textoArriba = useTransform(() => `translate3d(0px, ${-h.get()}px, ${d.get() / 2 + 0.6}px)`);
  const textoAbajo = useTransform(() => `translate3d(0px, 0px, ${d.get() / 2 + 0.6}px)`);
  const textoCentro = useTransform(() => `translate3d(0px, ${-h.get() / 2}px, ${d.get() / 2 + 0.6}px)`);
  const tinta = useTransform(() => 1 - sombra.get() * 0.85);

  const cara: CSSProperties = { position: 'absolute', left: -B / 2, top: -B / 2, width: B, height: B, backfaceVisibility: 'hidden', transformOrigin: '50% 50%' };
  const capa: CSSProperties = { position: 'absolute', left: 0, top: 0, width: 0, height: 0, backfaceVisibility: 'hidden' };
  const transicion = 'background-color 0.5s, border-color 0.5s, border-radius 0.5s';
  const tel = c.medio === 'telefono';
  const bandaAlto = c.medio === 'cartucho' ? 10 : 11; // % de la altura

  return (
    <>
      {/* Frente */}
      <motion.div style={{ ...cara, transform: frente, backgroundColor: c.plastic, borderRadius: tel ? '14% / 7%' : 3, transition: transicion, overflow: 'hidden' }}>
        {tel ? (
          <div style={{ position: 'absolute', inset: '4% 6%', borderRadius: '10% / 5%', overflow: 'hidden', background: `linear-gradient(170deg, ${matiz(item.color, -0.25)}, ${matiz(item.color, -0.7)})` }}>
            {/* Brillo de vidrio que cruza la pantalla */}
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(125deg, transparent 30%, rgba(255,255,255,0.22) 42%, transparent 52%)' }} />
          </div>
        ) : (
          <div style={{ position: 'absolute', inset: '3.5%', display: 'flex', flexDirection: 'column', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ flex: `0 0 ${bandaAlto}%`, backgroundColor: c.bb, transition: transicion }} />
            <div style={{ position: 'relative', flex: 1, background: `linear-gradient(160deg, ${matiz(item.color, 0.18)}, ${item.color} 55%, ${matiz(item.color, -0.35)})` }}>
              <Arte item={item} />
            </div>
          </div>
        )}
        <motion.div style={{ position: 'absolute', inset: 0, background: '#04050a', opacity: sombra }} />
        <motion.div style={{ position: 'absolute', inset: 0, background: '#ffffff', opacity: brillo, mixBlendMode: 'soft-light' }} />
      </motion.div>

      {/* Reverso, lomos y orilla de arriba */}
      <motion.div style={{ ...cara, transform: atras, backgroundColor: matiz(c.plastic, -0.35), borderRadius: tel ? '14% / 7%' : 3, transition: transicion }} />
      {[izq, der].map((t, i) => (
        <motion.div key={i} style={{ ...cara, transform: t, backgroundColor: matiz(c.plastic, -0.18), transition: transicion, overflow: 'hidden' }}>
          {!tel && <div style={{ height: `${bandaAlto}%`, backgroundColor: c.bb, transition: transicion }} />}
          <motion.div style={{ position: 'absolute', inset: 0, background: '#04050a', opacity: 0.35 }} />
        </motion.div>
      ))}
      <motion.div style={{ ...cara, transform: arriba, backgroundColor: matiz(c.plastic, 0.12), transition: transicion }} />

      {/* Texto sin escalar, para que no se deforme con el morph */}
      {tel ? (
        <motion.div style={{ ...capa, transform: textoCentro, opacity: tinta }}>
          <Icono item={item} tam={36} style={{ position: 'absolute', left: -18, top: -28 }} />
          <span style={{ position: 'absolute', left: -32, width: 64, top: 12, textAlign: 'center', fontFamily: 'var(--f-texto)', fontSize: 7, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.titulo}</span>
        </motion.div>
      ) : (
        <>
          <motion.div style={{ ...capa, transform: textoArriba, opacity: tinta }}>
            <span style={{ position: 'absolute', left: -30, width: 60, top: 3, textAlign: 'center', fontFamily: 'var(--f-mono)', fontWeight: 700, fontSize: 6, letterSpacing: 0.5, color: c.bi, whiteSpace: 'nowrap', transition: 'color 0.5s' }}>
              {c.band}
            </span>
          </motion.div>
          <motion.div style={{ ...capa, transform: textoAbajo, opacity: tinta, display: item.portada ? 'none' : undefined }}>
            <span style={{ position: 'absolute', left: -30, width: 60, bottom: 7, fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 9.5, lineHeight: 0.95, textTransform: 'uppercase', color: item.tinta }}>
              {item.titulo}
            </span>
          </motion.div>
        </>
      )}
    </>
  );
}

/** Ícono del juego, como en la pantalla de inicio del teléfono */
function Icono({ item, tam, style }: { item: Item; tam: number; style?: CSSProperties }) {
  return (
    <span
      style={{
        width: tam, height: tam, borderRadius: tam * 0.24, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: `linear-gradient(150deg, ${matiz(item.color, 0.25)}, ${item.color} 60%, ${matiz(item.color, -0.3)})`,
        color: item.tinta, fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: tam * 0.5, boxShadow: '0 2px 6px rgba(0,0,0,0.4)',
        position: 'relative', overflow: 'hidden',
        ...style,
      }}
    >
      {item.portada ? <Arte item={item} /> : item.titulo.charAt(0).toUpperCase()}
    </span>
  );
}

// ---------- Cilindro negro (base y techo) con tira de luz ----------

function Cilindro({ cx, r, ry, y, alto, color, tapa, led, ledArriba = false, z, letrero }: {
  cx: number; r: number; ry: number; y: number; alto: number; color: string; tapa: string; led: string; ledArriba?: boolean; z: number; letrero?: string;
}) {
  const izq = cx - r;
  const der = cx + r;
  const cuerpo = `M ${izq} ${y} A ${r} ${ry} 0 0 0 ${der} ${y} L ${der} ${y + alto} A ${r} ${ry} 0 0 1 ${izq} ${y + alto} Z`;
  const yLed = ledArriba ? y + 3 : y + alto - 3;
  const tira = `M ${izq + 2} ${yLed} A ${r - 2} ${ry} 0 0 0 ${der - 2} ${yLed}`;
  return (
    <svg aria-hidden width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: z, overflow: 'visible' }}>
      <defs>
        <linearGradient id={`cil-${y}`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.35" stopColor={color} />
          <stop offset="0.6" stopColor="#2a2d33" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <filter id={`glow-${y}`} x="-20%" y="-200%" width="140%" height="500%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <path d={cuerpo} fill={`url(#cil-${y})`} />
      {/* Tapa de arriba del cilindro */}
      {ledArriba
        ? <ellipse cx={cx} cy={y} rx={r} ry={ry} fill={tapa} />
        : <ellipse cx={cx} cy={y} rx={r} ry={ry} fill={tapa} stroke="#34373e" strokeWidth={1} />}
      {/* Tira de luz led */}
      <path d={tira} fill="none" stroke={led} strokeWidth={9} opacity={0.7} filter={`url(#glow-${y})`} style={{ transition: 'stroke 0.8s' }} />
      <path d={tira} fill="none" stroke={led} strokeWidth={2.4} style={{ transition: 'stroke 0.8s' }} />
      <path d={tira} fill="none" stroke="#fff" strokeWidth={0.8} opacity={0.7} />
      {letrero && (
        <text x={cx} y={y + ry + alto / 2 + 3} textAnchor="middle" fontFamily="var(--f-titulo)" fontWeight={700} fontSize={13} letterSpacing={4} fill={led} style={{ transition: 'fill 0.8s', filter: `drop-shadow(0 0 4px ${led})` }}>
          {letrero}
        </text>
      )}
    </svg>
  );
}

// ---------- Juego sacado: estuche que se abre, o el teléfono que se desbloquea ----------

interface PropsSacado {
  item: Item;
  radio: number;
  anchoVista: number;
  salir: MotionValue<number>;
  abrir: MotionValue<number>;
  flotar: MotionValue<number>;
  onClick: () => void;
}

function Sacado({ item, radio, anchoVista, salir, abrir, flotar, onClick }: PropsSacado) {
  const c = consola(item);
  const m = medidas(item.consolaId ?? 'ps5');
  const tel = c.medio === 'telefono';
  // Tamaño propio del estuche (o del teléfono) antes de escalar
  const ew = c.ow * 0.62;
  const eh = c.oh * 0.62;
  const sFrente = P / (P - radio);
  const inicio = (m.w / ew) * sFrente;
  const final = tel
    ? Math.min(1.5, 300 / eh)
    : Math.min(1.3, (anchoVista - 56) / (2 * ew), 300 / eh);
  const yInicio = PISO - (m.h / 2) * sFrente - H / 2;

  const esc = useTransform(() => inicio + (final - inicio) * salir.get());
  const y = useTransform(() => {
    const s = salir.get();
    const subida = Math.sin(Math.min(1, s * 1.5) * Math.PI) * -40; // primero sube para salir del carrusel
    return (1 - s) * yInicio + s * -18 + subida;
  });
  // Abierto, el estuche mide dos tapas: se recorre media tapa para quedar centrado
  const x = useTransform(() => (tel ? 0 : abrir.get() * (ew / 2) * esc.get()));
  const tapaGiro = useTransform(() => -abrir.get() * 168);
  const velo = useTransform(() => salir.get());
  const sombraCaja = useTransform(() => `0 24px 44px rgba(0,0,0,${(0.25 + salir.get() * 0.45).toFixed(2)})`);
  const chipY = useTransform(() => (1 - flotar.get()) * 8);
  const pct = Math.round(item.progreso * 100);
  const progreso = `${item.cap || item.estado} · ${pct}%`;

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 20, perspective: 1200, perspectiveOrigin: `${CX}px ${H / 2}px` }}>
      <motion.div aria-hidden style={{ position: 'absolute', inset: 0, background: 'rgba(4,5,9,0.6)', opacity: velo }} />
      <motion.button
        type="button"
        onClick={onClick}
        aria-label={`Guardar ${item.titulo} en la vitrina`}
        style={{
          all: 'unset', cursor: 'pointer', position: 'absolute', left: CX - ew / 2, top: H / 2 - eh / 2, width: ew, height: eh,
          transformStyle: 'preserve-3d', x, y, scale: esc,
        }}
      >
        {tel ? (
          <TelefonoAbierto item={item} ancho={ew} alto={eh} abrir={abrir} flotar={flotar} sombra={sombraCaja} progreso={progreso} />
        ) : (
          <>
            {/* Interior del estuche: disco o cartucho */}
            <motion.div style={{ position: 'absolute', inset: 0, borderRadius: 4, backgroundColor: matiz(c.plastic, c.plastic === '#F4F4F2' || c.plastic === '#F2F2F2' ? -0.08 : 0.08), boxShadow: sombraCaja }}>
              <div style={{ position: 'absolute', inset: 5, borderRadius: 3, boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.45)' }} />
              {c.medio === 'disco'
                ? <Disco item={item} ancho={ew} alto={eh} flotar={flotar} />
                : <Cartucho item={item} ancho={ew} alto={eh} flotar={flotar} chico={item.consolaId === 'n3ds'} />}
            </motion.div>
            {/* Tapa: gira sobre el lomo */}
            <motion.div style={{ position: 'absolute', inset: 0, transformOrigin: '0 50%', rotateY: tapaGiro, transformStyle: 'preserve-3d' }}>
              <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden' }}>
                <PortadaEstuche item={item} />
              </div>
              <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderRadius: 4, backgroundColor: matiz(c.plastic, 0.05), padding: 8, boxSizing: 'border-box' }}>
                <Inserto item={item} />
              </div>
            </motion.div>
          </>
        )}
      </motion.button>

      {/* Mi progreso flotando debajo */}
      {!tel && (
        <motion.div
          aria-hidden
          style={{
            position: 'absolute', left: 0, right: 0, top: H / 2 - 18 + (eh * final) / 2 + 14, display: 'flex', justifyContent: 'center',
            opacity: flotar, y: chipY, pointerEvents: 'none',
          }}
        >
          <span style={{ padding: '6px 12px', borderRadius: 999, background: 'rgba(12,12,16,0.82)', border: `1px solid ${colorLed(item)}`, color: '#F3EADB', fontFamily: 'var(--f-mono)', fontSize: 11, letterSpacing: 0.5, boxShadow: `0 0 18px ${colorLed(item)}55` }}>
            {progreso}
          </span>
        </motion.div>
      )}
    </div>
  );
}

function PortadaEstuche({ item }: { item: Item }) {
  const c = consola(item);
  return (
    <div style={{ position: 'absolute', inset: 0, borderRadius: 4, backgroundColor: c.plastic, padding: 5, boxSizing: 'border-box', boxShadow: '0 6px 16px rgba(0,0,0,0.4)' }}>
      <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: 2 }}>
        <div style={{ flex: '0 0 22px', backgroundColor: c.bb, color: c.bi, fontFamily: 'var(--f-mono)', fontWeight: 700, fontSize: 11, letterSpacing: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{c.band}</div>
        <div style={{ flex: 1, position: 'relative', background: `linear-gradient(160deg, ${matiz(item.color, 0.18)}, ${item.color} 55%, ${matiz(item.color, -0.35)})`, color: item.tinta }}>
          <Arte item={item} />
          <div style={{ position: 'absolute', left: 12, right: 12, bottom: 12, display: item.portada ? 'none' : 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 22, lineHeight: 0.95, textTransform: 'uppercase' }}>{item.titulo}</span>
            <span style={{ fontFamily: 'var(--f-mono)', fontSize: 8, opacity: 0.85, textTransform: 'uppercase' }}>{item.autor}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Lado de adentro de la tapa: una hojita con mi nota */
function Inserto({ item }: { item: Item }) {
  return (
    <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', background: '#f4efe4', borderRadius: 2, padding: '12px 12px', display: 'flex', flexDirection: 'column', gap: 6, color: '#231c14', overflow: 'hidden' }}>
      <span style={{ fontFamily: 'var(--f-mono)', fontSize: 7, letterSpacing: 1, color: '#7a6a52' }}>MI NOTA</span>
      <span aria-label={`${item.estrellas} de 5 estrellas`} style={{ color: '#d18a00', fontSize: 12, letterSpacing: 2 }}>{'★'.repeat(item.estrellas) + '☆'.repeat(5 - item.estrellas)}</span>
      <p style={{ margin: 0, fontFamily: 'var(--f-texto)', fontSize: 9, lineHeight: 1.4 }}>{item.opinion || 'Sin opinión todavía.'}</p>
      {item.nota && <p style={{ margin: 0, fontFamily: 'var(--f-mano)', fontSize: 13, lineHeight: 1.1, color: '#1f3f8f' }}>{item.nota}</p>}
    </div>
  );
}

/** Disco con brillo iridiscente que flota un poco hacia la cámara */
function Disco({ item, ancho, alto, flotar }: { item: Item; ancho: number; alto: number; flotar: MotionValue<number> }) {
  const dd = Math.min(ancho * 0.88, alto * 0.7);
  const escala = useTransform(() => 1 + flotar.get() * 0.1);
  const y = useTransform(() => -flotar.get() * 10);
  const giroBrillo = useTransform(() => flotar.get() * 70);
  const sombra = useTransform(() => `0 ${4 + flotar.get() * 14}px ${8 + flotar.get() * 18}px rgba(0,0,0,${(0.35 + flotar.get() * 0.2).toFixed(2)})`);
  return (
    <motion.div
      style={{
        position: 'absolute', left: (ancho - dd) / 2, top: (alto - dd) / 2, width: dd, height: dd, borderRadius: '50%',
        scale: escala, y, boxShadow: sombra, overflow: 'hidden',
        background: 'radial-gradient(circle, transparent 0 9%, rgba(255,255,255,0.55) 9% 10%, #cfd4da 10% 17%, transparent 17%), #c9ced6',
        WebkitMaskImage: 'radial-gradient(circle, transparent 0 7%, #000 7.5%)', maskImage: 'radial-gradient(circle, transparent 0 7%, #000 7.5%)',
      }}
    >
      {/* Arte impreso en la parte de arriba del disco */}
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, ${item.color} 0 46%, transparent 46%)`, WebkitMaskImage: 'radial-gradient(circle, transparent 0 18%, #000 18.5%)', maskImage: 'radial-gradient(circle, transparent 0 18%, #000 18.5%)' }} />
      <span style={{ position: 'absolute', left: '18%', right: '18%', top: '18%', textAlign: 'center', fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: dd * 0.09, lineHeight: 1, textTransform: 'uppercase', color: item.tinta }}>
        {item.titulo}
      </span>
      {/* Brillo iridiscente */}
      <motion.div
        style={{
          position: 'absolute', inset: 0, rotate: giroBrillo, mixBlendMode: 'overlay', opacity: 0.9,
          background: 'conic-gradient(from 20deg, #ff9ad5, #9ad0ff, #b8ffb0, #fff59a, #ff9ad5, #9ad0ff, #b8ffb0, #fff59a, #ff9ad5)',
        }}
      />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(130deg, transparent 35%, rgba(255,255,255,0.45) 48%, transparent 60%)' }} />
    </motion.div>
  );
}

/** Cartucho pequeño en su hueco (Switch); el de 3DS es todavía más chico */
function Cartucho({ item, ancho, alto, flotar, chico }: { item: Item; ancho: number; alto: number; flotar: MotionValue<number>; chico: boolean }) {
  const cw = chico ? 30 : 36;
  const ch = chico ? 34 : 42;
  const left = (ancho - cw) / 2;
  const top = alto * 0.42 - ch / 2;
  const escala = useTransform(() => 1 + flotar.get() * 0.18);
  const y = useTransform(() => -flotar.get() * 12);
  const sombra = useTransform(() => `0 ${2 + flotar.get() * 10}px ${4 + flotar.get() * 12}px rgba(0,0,0,0.5)`);
  return (
    <>
      {/* Hueco */}
      <div style={{ position: 'absolute', left: left - 4, top: top - 4, width: cw + 8, height: ch + 8, borderRadius: 4, background: 'rgba(0,0,0,0.35)', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.6)' }} />
      <motion.div style={{ position: 'absolute', left, top, width: cw, height: ch, borderRadius: chico ? '3px 3px 2px 2px' : '4px 4px 2px 2px', background: '#2b2d31', scale: escala, y, boxShadow: sombra }}>
        <div style={{ position: 'absolute', left: 3, right: 3, top: 3, bottom: chico ? 9 : 10, borderRadius: 2, background: `linear-gradient(160deg, ${matiz(item.color, 0.2)}, ${item.color})`, overflow: 'hidden' }}>
          <Arte item={item} />
          <span hidden={Boolean(item.portada)} style={{ position: 'absolute', left: 2, right: 2, bottom: 2, fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 5.5, lineHeight: 1, textTransform: 'uppercase', color: item.tinta }}>{item.titulo}</span>
        </div>
        {/* Contactos */}
        <div style={{ position: 'absolute', left: 5, right: 5, bottom: 2, height: 4, background: 'repeating-linear-gradient(90deg, #c8a84a 0 2px, transparent 2px 3.5px)' }} />
      </motion.div>
      <span style={{ position: 'absolute', left: 0, right: 0, top: top + ch + 14, textAlign: 'center', fontFamily: 'var(--f-mono)', fontSize: 6, letterSpacing: 1, color: 'rgba(255,255,255,0.55)' }}>
        {chico ? 'NINTENDO 3DS' : 'NINTENDO SWITCH'}
      </span>
    </>
  );
}

/** Teléfono: la pantalla se desbloquea y el ícono se abre en grande como si iniciara la app */
function TelefonoAbierto({ item, ancho, alto, abrir, flotar, sombra, progreso }: {
  item: Item; ancho: number; alto: number; abrir: MotionValue<number>; flotar: MotionValue<number>; sombra: MotionValue<string>; progreso: string;
}) {
  const sw = ancho - 12;
  const sh = alto - 16;
  const icono = 30;
  const bloqueoY = useTransform(() => -abrir.get() * sh);
  const bloqueoOp = useTransform(() => 1 - abrir.get() * 0.6);
  const appX = useTransform(() => icono / sw + (1 - icono / sw) * flotar.get());
  const appY = useTransform(() => icono / sh + (1 - icono / sh) * flotar.get());
  const appOp = useTransform(() => Math.min(1, flotar.get() * 4));
  const contenido = useTransform(() => Math.max(0, (flotar.get() - 0.55) / 0.45));
  const pct = Math.round(item.progreso * 100);
  return (
    <motion.div style={{ position: 'absolute', inset: 0, borderRadius: 18, background: '#0d0d0f', boxShadow: sombra, border: '1px solid #2c2c30' }}>
      <div style={{ position: 'absolute', left: 6, top: 8, width: sw, height: sh, borderRadius: 13, overflow: 'hidden', background: `linear-gradient(170deg, ${matiz(item.color, -0.2)}, ${matiz(item.color, -0.75)})` }}>
        {/* Pantalla de inicio con el ícono */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: sh / 2 - icono / 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <Icono item={item} tam={icono} />
          <span style={{ fontFamily: 'var(--f-texto)', fontSize: 6.5, color: '#fff' }}>{item.titulo}</span>
        </div>
        {/* La app que se abre desde el ícono */}
        <motion.div
          style={{
            position: 'absolute', inset: 0, scaleX: appX, scaleY: appY, opacity: appOp, transformOrigin: `50% ${sh / 2}px`,
            borderRadius: 12, background: `linear-gradient(160deg, ${matiz(item.color, 0.15)}, ${item.color} 50%, ${matiz(item.color, -0.45)})`,
          }}
        />
        <motion.div style={{ position: 'absolute', inset: 0, padding: '16px 11px 12px', display: 'flex', flexDirection: 'column', gap: 5, color: item.tinta, opacity: contenido }}>
          <Icono item={item} tam={32} style={{ alignSelf: 'center' }} />
          <span style={{ textAlign: 'center', fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 15, lineHeight: 1, textTransform: 'uppercase' }}>{item.titulo}</span>
          <span aria-label={`${item.estrellas} de 5 estrellas`} style={{ textAlign: 'center', color: '#ffd166', fontSize: 11, letterSpacing: 2 }}>{'★'.repeat(item.estrellas) + '☆'.repeat(5 - item.estrellas)}</span>
          <span style={{ marginTop: 4, fontFamily: 'var(--f-mono)', fontSize: 6.5, lineHeight: 1.3 }}>{progreso}</span>
          <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.25)', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pct}%`, background: '#fff' }} />
          </div>
          {item.nota && <p style={{ margin: '2px 0 0', fontFamily: 'var(--f-texto)', fontSize: 7.5, lineHeight: 1.35, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }}>{item.nota}</p>}
        </motion.div>
        {/* Pantalla de bloqueo: se desliza hacia arriba */}
        <motion.div style={{ position: 'absolute', inset: 0, y: bloqueoY, opacity: bloqueoOp, background: `linear-gradient(175deg, ${matiz(item.color, -0.35)}, #07070a)`, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 26, color: '#fff' }}>
          <span style={{ fontFamily: 'var(--f-texto)', fontSize: 30, fontWeight: 300, lineHeight: 1 }}>9:41</span>
          <span style={{ fontFamily: 'var(--f-texto)', fontSize: 7, opacity: 0.75, marginTop: 4 }}>{item.titulo}</span>
          <span style={{ marginTop: 'auto', marginBottom: 12, fontFamily: 'var(--f-texto)', fontSize: 7, opacity: 0.7 }}>desliza para abrir</span>
          <span style={{ marginBottom: 6, width: 46, height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.8)' }} />
        </motion.div>
        {/* Brillo de vidrio */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(125deg, transparent 30%, rgba(255,255,255,0.14) 42%, transparent 52%)', pointerEvents: 'none' }} />
      </div>
      {/* Cámara frontal */}
      <span style={{ position: 'absolute', left: ancho / 2 - 12, top: 12, width: 24, height: 6, borderRadius: 3, background: '#000' }} />
    </motion.div>
  );
}
