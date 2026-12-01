'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  animate, motion, useMotionValue, useReducedMotion, useTransform, useVelocity, type MotionValue,
} from 'motion/react';
import { formatearFecha } from '@/lib/catalogo';
import { matiz, type Item } from '@/lib/items';
import { useCarrusel } from '@/lib/useCarrusel';
import type { PropsAparato } from './tipos';
import { Arte } from './Arte';

// ---------- Geometría de la escena ----------
const W = 600;
const H = 480;
/** Ficha de préstamo (proporción de tarjeta de 5 × 3 pulgadas) */
const FW = 320;
const FH = 196;
/** Eje del tarjetero */
const EJE_Y = 300;
const RUEDA_R = 112;
const ANCHO_EJE = 372;
/** Cámara: un poco desde arriba y desde la derecha, para ver la perilla */
const CAM_X = -13;
const CAM_Y = -22;

const TINTA_AZUL = '#2347a8';
const PAPEL = '#f2e8cf';
const LINEAS = 'repeating-linear-gradient(180deg, transparent 0 17px, rgba(70,110,200,0.28) 17px 18px)';
const RUIDO =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='1.1' numOctaves='2'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.55'/></svg>\")";

const SPRING_FICHA = { type: 'spring', stiffness: 170, damping: 22 } as const;
const SPRING_VOLTEO = { type: 'spring', stiffness: 110, damping: 15 } as const;

/**
 * Ángulo de una ficha según su distancia al frente (d = i − pos):
 * las de atrás se recargan juntas, la del frente queda derecha
 * y la que acaba de pasar cae hacia adelante.
 */
function anguloFicha(d: number) {
  if (d >= 0) return Math.min(80, d * 9);
  if (d >= -1) return d * 72;
  return -72 - Math.min(14, (-d - 1) * 3);
}

export default function Fichero({ items, index, onChange, onOpen, onSeccion, activo = true }: PropsAparato) {
  const reducir = useReducedMotion() ?? false;
  const n = items.length;
  const actual = items[index] ?? items[0];

  // ---------- Ficha sacada ----------
  const [fuera, setFuera] = useState(false);
  const [volteada, setVolteada] = useState(false);
  const salida = useMotionValue(0);
  const volteo = useMotionValue(0);
  const generacion = useRef(0);

  async function sacar() {
    const g = ++generacion.current;
    onOpen?.(index);
    setFuera(true);
    setVolteada(true);
    if (reducir) { salida.jump(1); volteo.jump(180); return; }
    await animate(salida, 1, SPRING_FICHA);
    if (g !== generacion.current) return;
    animate(volteo, 180, SPRING_VOLTEO);
  }

  async function guardar(inmediato = false) {
    const g = ++generacion.current;
    setVolteada(false);
    if (reducir || inmediato) { volteo.jump(0); salida.jump(0); setFuera(false); return; }
    await animate(volteo, 0, SPRING_VOLTEO);
    if (g !== generacion.current) return;
    await animate(salida, 0, SPRING_FICHA);
    if (g !== generacion.current) return;
    setFuera(false);
  }

  const alternar = () => (fuera ? void guardar() : void sacar());

  /** Con la ficha afuera: tocarla la voltea (frente con la portada / reverso con mi opinión) */
  function voltear() {
    const atras = !volteada;
    setVolteada(atras);
    if (reducir) volteo.jump(atras ? 180 : 0);
    else animate(volteo, atras ? 180 : 0, SPRING_VOLTEO);
  }
  const voltearRef = useRef(voltear);
  voltearRef.current = voltear;
  const guardarRef = useRef(guardar);
  guardarRef.current = guardar;

  // La ficha se queda afuera hasta que se toque fuera de ella (en cualquier parte de la página)
  useEffect(() => {
    if (!fuera) return;
    const fuera_ = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (t?.closest?.('[data-ficha-fuera],[data-capa-tactil]')) return;
      void guardarRef.current();
    };
    document.addEventListener('click', fuera_);
    return () => document.removeEventListener('click', fuera_);
  }, [fuera]);

  // Al girar a otra ficha, la que estaba fuera se guarda de inmediato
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
    count: n, index, onChange, onOpen: alternar, onSeccion, loop: false, enabled: activo,
  });
  const velocidad = useVelocity(pos);
  const giroRueda = useTransform(() => pos.get() * 30);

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

  // Transformación de la ficha sacada: sale del tarjetero, se acerca y se voltea
  const rotX = useTransform(() => (1 - salida.get()) * CAM_X);
  const rotY = useTransform(() => (1 - salida.get()) * CAM_Y + volteo.get());
  const esc = useTransform(() => 1 + salida.get() * 0.24);
  const subir = useTransform(() => -salida.get() * 58);
  const frenteOp = useTransform(() => (reducir ? (volteada ? 0 : 1) : 1));

  const estado = fuera
    ? `${tactil ? 'TOCA' : 'CLIC EN'} LA FICHA PARA VOLTEARLA · AFUERA PARA GUARDARLA`
    : `${tactil ? 'TOCA' : 'CLIC EN'} LA FICHA PARA SACARLA Y VOLTEARLA`;

  return (
    <div
      role="group"
      aria-roledescription="fichero"
      aria-label={`Fichero de biblioteca. ${n} libros. Flechas izquierda y derecha para pasar fichas, Enter para sacar la ficha.`}
      style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}
    >
      <div ref={marco} style={{ position: 'relative', width: '100%', maxWidth: W * 1.08, height: H * escala, opacity: escala ? 1 : 0 }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${escala})`, transformOrigin: '0 0', overflow: 'hidden', borderRadius: 18 }}>

          {/* ---------- Escritorio ---------- */}
          <div
            aria-hidden
            style={{
              position: 'absolute', inset: 0, clipPath: 'polygon(0 100%, 100% 100%, 94% 72%, 6% 72%)',
              background: 'repeating-linear-gradient(176deg, rgba(255,255,255,0.03) 0 3px, transparent 3px 14px), linear-gradient(#5a371f, #3a2212)',
            }}
          />

          {/* ---------- Lámpara de banquero ---------- */}
          <Lampara color={actual.color} />

          {/* Sombra de contacto del tarjetero sobre el escritorio */}
          <div aria-hidden style={{ position: 'absolute', left: W / 2 - 230, top: EJE_Y + RUEDA_R - 18, width: 460, height: 50, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(0,0,0,0.6), transparent)' }} />

          {/* ---------- Tarjetero ---------- */}
          <div style={{ position: 'absolute', inset: 0, perspective: 1100, perspectiveOrigin: `${W / 2}px 120px` }}>
            <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transformStyle: 'preserve-3d', transform: `rotateX(${CAM_X}deg) rotateY(${CAM_Y}deg)`, transformOrigin: `${W / 2}px ${EJE_Y}px` }}>
              <Base />
              <Rueda x={W / 2 - ANCHO_EJE / 2} giro={giroRueda} />
              {items.map((it, i) => (
                <Ficha
                  key={it.id}
                  item={it}
                  i={i}
                  pos={pos}
                  velocidad={velocidad}
                  reducir={reducir}
                  oculta={fuera && i === index}
                  activa={i === index}
                  onClick={() => { if (!fuera) { if (i === index) alternar(); else irA(i); } }}
                />
              ))}
              {/* Eje */}
              <div aria-hidden style={{ position: 'absolute', left: W / 2 - ANCHO_EJE / 2, top: EJE_Y - 5, width: ANCHO_EJE, height: 10, borderRadius: 5, background: 'linear-gradient(#9aa39a, #3c443c)' }} />
              <Rueda x={W / 2 + ANCHO_EJE / 2} giro={giroRueda} conPerilla />
            </div>
          </div>

          {/* ---------- Penumbra: la luz de la lámpara hace un círculo cálido ---------- */}
          <div
            aria-hidden
            style={{
              position: 'absolute', inset: 0, pointerEvents: 'none',
              background: 'radial-gradient(ellipse 46% 44% at 50% 46%, rgba(255,200,120,0.16), transparent 70%), radial-gradient(ellipse 70% 62% at 50% 48%, transparent 55%, rgba(8,5,2,0.62))',
            }}
          />

          {/* ---------- Ficha sacada ---------- */}
          {fuera && (
            <div style={{ position: 'absolute', inset: 0, perspective: 1000, perspectiveOrigin: `${W / 2}px 160px`, zIndex: 20 }}>
              <motion.button
                type="button"
                data-ficha-fuera="1"
                onClick={voltear}
                aria-label={`Voltear la ficha de ${actual.titulo}`}
                style={{
                  all: 'unset', cursor: 'pointer', position: 'absolute', left: W / 2 - FW / 2, top: EJE_Y - FH, width: FW, height: FH,
                  transformStyle: 'preserve-3d', transformOrigin: '50% 60%', rotateX: rotX, rotateY: rotY, scale: esc, y: subir,
                }}
              >
                <motion.div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', opacity: frenteOp }}>
                  <FichaFrente item={actual} />
                </motion.div>
                <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
                  <FichaReverso item={actual} />
                </div>
                {reducir && volteada && <div style={{ position: 'absolute', inset: 0 }}><FichaReverso item={actual} /></div>}
              </motion.button>
            </div>
          )}

          {/* ---------- Capa táctil: scroll nativo con snap ---------- */}
          {tactil && (
            <div
              ref={scroll.ref}
              onScroll={scroll.onScroll}
              data-capa-tactil="1"
              onClick={(e) => {
                if (!fuera) { alternar(); return; }
                // La capa táctil tapa todo: si el toque cae sobre la ficha, se voltea; si no, se guarda
                const sobreFicha = document.elementsFromPoint(e.clientX, e.clientY).some((el) => (el as HTMLElement).dataset?.fichaFuera === '1');
                if (sobreFicha) voltear();
                else void guardar();
              }}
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
        {estado}
      </div>
    </div>
  );
}

// ---------- Una ficha en el tarjetero ----------

interface PropsFicha {
  item: Item;
  i: number;
  pos: MotionValue<number>;
  velocidad: MotionValue<number>;
  reducir: boolean;
  oculta: boolean;
  activa: boolean;
  onClick: () => void;
}

function Ficha({ item, i, pos, velocidad, reducir, oculta, activa, onClick }: PropsFicha) {
  const idx = useRef(i);
  idx.current = i;
  const d = () => idx.current - pos.get();

  // La ficha que pasa se retrasa con la velocidad: parece que se dobla por la inercia
  const rotateX = useTransform(() => {
    const dd = d();
    const flap = reducir ? 0 : -velocidad.get() * 7 * Math.exp(-dd * dd * 2.2);
    return anguloFicha(dd) + flap;
  });
  const visible = useTransform(() => (Math.abs(d()) > 9 ? 0 : 1));
  const sombra = useTransform(() => {
    const dd = d();
    return dd >= 0 ? Math.min(0.7, dd * 0.11) : Math.min(0.75, 0.3 + -dd * 0.2);
  });
  // Desenfoque de movimiento solo cerca del frente y solo si se gira rápido
  const filtro = useTransform(() => {
    if (reducir) return 'none';
    const v = Math.abs(velocidad.get());
    const b = Math.abs(d()) < 1.6 ? Math.min(2.2, Math.max(0, v - 2.5) * 0.45) : 0;
    return b < 0.1 ? 'none' : `blur(${b.toFixed(2)}px)`;
  });

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={activa ? `Sacar la ficha de ${item.titulo}` : `Pasar a la ficha de ${item.titulo}`}
      tabIndex={-1}
      style={{
        all: 'unset', cursor: 'pointer', position: 'absolute', left: W / 2 - FW / 2, top: EJE_Y - FH - 6, width: FW, height: FH,
        transformOrigin: '50% 100%', rotateX, opacity: oculta ? 0 : visible, transformStyle: 'preserve-3d', filter: filtro,
      }}
    >
      <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden' }}>
        <FichaFrente item={item} />
        <motion.div style={{ position: 'absolute', inset: 0, background: '#140c05', opacity: sombra, borderRadius: 4 }} />
      </div>
      {/* Reverso: papel liso */}
      <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateX(180deg)', background: `${RUIDO}, linear-gradient(#ddd0ae, #c9b98f)`, borderRadius: '4px 6px 5px 7px', boxShadow: 'inset 0 0 0 1px rgba(120,90,40,0.3)' }} />
      {/* Muescas donde la ficha se engancha al eje */}
      <div style={{ position: 'absolute', left: FW / 2 - 70, bottom: -2, width: 22, height: 10, borderRadius: '11px 11px 0 0', background: '#1c120a' }} />
      <div style={{ position: 'absolute', left: FW / 2 + 48, bottom: -2, width: 22, height: 10, borderRadius: '11px 11px 0 0', background: '#1c120a' }} />
    </motion.button>
  );
}

// ---------- Caras de la ficha ----------

const papel: CSSProperties = {
  position: 'absolute', inset: 0, overflow: 'hidden', boxSizing: 'border-box',
  background: `${RUIDO}, ${LINEAS}, linear-gradient(170deg, #f6eed8, ${PAPEL} 60%, #e6d9b8)`,
  backgroundPosition: '0 0, 0 30px, 0 0',
  // Orillas un poco gastadas
  borderRadius: '4px 6px 5px 7px', boxShadow: 'inset 0 0 0 1px rgba(120,90,40,0.25), inset 0 0 14px rgba(140,100,40,0.25), 0 6px 14px rgba(0,0,0,0.35)',
  color: '#2a2218', fontFamily: 'var(--f-maquina)',
};

function FichaFrente({ item }: { item: Item }) {
  const signatura = `${item.anio ?? ''} ${item.autor.split(' ').pop()?.slice(0, 3).toUpperCase() ?? ''}`.trim();
  return (
    <div style={papel}>
      {/* Franja con el color de la portada */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 12, background: item.color, opacity: 0.9 }} />
      {/* Margen rojo */}
      <div style={{ position: 'absolute', left: 30, top: 12, bottom: 0, width: 1, background: 'rgba(200,60,60,0.45)' }} />

      <span style={{ position: 'absolute', left: 6, top: 20, fontSize: 8, color: '#6a5a40', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>{signatura}</span>

      <div style={{ position: 'absolute', left: 38, right: 112, top: 20, display: 'flex', flexDirection: 'column', gap: 1, fontSize: 10.5, lineHeight: '18px' }}>
        <span><b>TÍTULO:</b> {item.titulo}</span>
        <span><b>AUTOR:</b> {item.autor || '—'}</span>
        <span><b>AÑO:</b> {item.anio ?? '—'}</span>
      </div>

      {/* Portada pegada como foto, un poco torcida, con un clip */}
      <div style={{ position: 'absolute', right: 12, top: 16, width: 88, height: 124, transform: 'rotate(4deg)', background: '#fffaf0', padding: 4, boxSizing: 'border-box', boxShadow: '0 2px 4px rgba(0,0,0,0.3)' }}>
        <div style={{ position: 'relative', width: '100%', height: '100%', background: `linear-gradient(160deg, ${matiz(item.color, 0.2)}, ${item.color})`, color: item.tinta, fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 8, lineHeight: 1, padding: 4, boxSizing: 'border-box', textTransform: 'uppercase', display: 'flex', alignItems: 'flex-end', overflow: 'hidden' }}>
          {item.portada ? <Arte item={item} /> : item.titulo}
        </div>
        <svg width="16" height="34" viewBox="0 0 16 34" style={{ position: 'absolute', left: 14, top: -10 }} aria-hidden>
          <path d="M5 30 V6 a4 4 0 0 1 8 0 V26 a2.5 2.5 0 0 1 -5 0 V9" fill="none" stroke="#9aa0a6" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </div>

      {/* Tabla de préstamo */}
      <div style={{ position: 'absolute', left: 38, right: 112, top: 82, fontSize: 9 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', borderTop: '1px solid #5c4a30', borderBottom: '1px solid #5c4a30', fontWeight: 700 }}>
          <span>FECHA</span><span>ESTADO</span><span>CAP.</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', lineHeight: '17px' }}>
          <span>{formatearFecha(item.fecha) || '—'}</span>
          <span>{item.estado}</span>
          <span>{item.cap || '—'}</span>
        </div>
      </div>

      {/* Mi nota, a mano con tinta azul */}
      {item.nota && (
        <span style={{ position: 'absolute', left: 38, right: 18, bottom: 12, fontFamily: 'var(--f-mano)', fontSize: 17, lineHeight: 1, color: TINTA_AZUL, transform: 'rotate(-1.2deg)' }}>
          {item.nota}
        </span>
      )}
    </div>
  );
}

function FichaReverso({ item }: { item: Item }) {
  const leido = item.estado === 'Terminado';
  return (
    <div style={papel}>
      <div style={{ position: 'absolute', left: 20, top: 10, fontSize: 9, fontWeight: 700, letterSpacing: 1, color: '#6a5a40' }}>MI OPINIÓN</div>
      <p style={{ position: 'absolute', left: 20, right: item.portada ? 124 : 20, top: 22, margin: 0, fontFamily: 'var(--f-mano)', fontSize: 19, lineHeight: '18px', color: TINTA_AZUL }}>
        {item.opinion || 'Todavía no escribo nada.'}
      </p>
      {/* La portada también de este lado, grande, sujeta con cinta */}
      {item.portada && (
        <div style={{ position: 'absolute', right: 16, top: 12, width: 96, height: 136, transform: 'rotate(-3deg)', background: '#fffaf0', padding: 4, boxSizing: 'border-box', boxShadow: '0 3px 6px rgba(0,0,0,0.3)' }}>
          <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: item.color }}>
            <Arte item={item} />
          </div>
          <div style={{ position: 'absolute', left: '50%', top: -7, width: 40, height: 14, transform: 'translateX(-50%) rotate(2deg)', background: 'rgba(235,225,190,0.75)', boxShadow: '0 1px 1px rgba(0,0,0,0.12)' }} />
        </div>
      )}
      <span aria-label={`${item.estrellas} de 5 estrellas`} style={{ position: 'absolute', left: 20, bottom: 12, color: TINTA_AZUL, fontSize: 15, letterSpacing: 2 }}>
        {'★'.repeat(item.estrellas) + '☆'.repeat(5 - item.estrellas)}
      </span>
      {leido && (
        // Sello de tinta roja, un poco chueco y con la tinta dispareja
        <div
          style={{
            position: 'absolute', right: 16, bottom: 14, padding: '4px 10px', border: '3px solid #c0262d', borderRadius: 6, color: '#c0262d',
            transform: 'rotate(-9deg) translate(3px, 1px)', textAlign: 'center', fontFamily: 'var(--f-titulo)', fontWeight: 700, lineHeight: 1,
            opacity: 0.85, mixBlendMode: 'multiply',
          }}
        >
          {/* Tinta dispareja: motas claras encima */}
          <div style={{ position: 'absolute', inset: -3, backgroundImage: RUIDO, backgroundSize: '70px', mixBlendMode: 'screen', opacity: 0.7, borderRadius: 6 }} />
          <div style={{ fontSize: 26, letterSpacing: 3 }}>LEÍDO</div>
          <div style={{ fontSize: 10, letterSpacing: 1, fontFamily: 'var(--f-maquina)' }}>{formatearFecha(item.fecha) || ''}</div>
        </div>
      )}
    </div>
  );
}

// ---------- Piezas del tarjetero ----------

const VERDE = 'linear-gradient(160deg, #3f6b4a, #1f3d29 60%, #13261a)';

function Rueda({ x, giro, conPerilla = false }: { x: number; giro: MotionValue<number>; conPerilla?: boolean }) {
  const r = RUEDA_R;
  return (
    <div aria-hidden style={{ position: 'absolute', left: x, top: EJE_Y, width: 0, height: 0, transformStyle: 'preserve-3d', transform: 'rotateY(90deg)' }}>
      <motion.div
        style={{
          position: 'absolute', left: -r, top: -r, width: r * 2, height: r * 2, borderRadius: '50%', rotate: giro,
          background: `radial-gradient(circle, #9aa39a 0 9px, transparent 10px), repeating-conic-gradient(rgba(0,0,0,0.25) 0deg 3deg, transparent 3deg 30deg), ${VERDE}`,
          boxShadow: 'inset 0 0 0 4px #2c4d36, inset 0 0 0 6px rgba(255,255,255,0.08)',
        }}
      />
      {conPerilla && (
        <>
          <div style={{ position: 'absolute', left: -20, top: -20, width: 40, height: 40, borderRadius: '50%', transform: 'translateZ(-22px)', background: 'radial-gradient(circle at 40% 35%, #2a2a2a, #0b0b0b)', boxShadow: '0 0 0 3px #555' }} />
          <motion.div style={{ position: 'absolute', left: -20, top: -20, width: 40, height: 40, borderRadius: '50%', transform: 'translateZ(-30px)', rotate: giro, background: 'repeating-conic-gradient(#3a3a3a 0deg 10deg, #1a1a1a 10deg 20deg)', boxShadow: '0 0 0 2px #0a0a0a' }} />
        </>
      )}
    </div>
  );
}

function Base() {
  return (
    <>
      {/* Patas en forma de A bajo cada rueda */}
      {[W / 2 - ANCHO_EJE / 2 + 6, W / 2 + ANCHO_EJE / 2 - 18].map((x) => (
        <div key={x} aria-hidden style={{ position: 'absolute', left: x, top: EJE_Y, width: 12, height: RUEDA_R + 4, background: 'linear-gradient(90deg, #13261a, #2f5539, #13261a)' }} />
      ))}
    </>
  );
}

function Lampara({ color }: { color: string }) {
  return (
    <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {/* Base y brazo de latón */}
      <div style={{ position: 'absolute', left: 30, top: 372, width: 120, height: 22, borderRadius: '50%', background: 'radial-gradient(ellipse at 45% 35%, #e7c77a, #8a6a2a 70%)', boxShadow: '0 8px 14px rgba(0,0,0,0.5)' }} />
      <div style={{ position: 'absolute', left: 86, top: 120, width: 8, height: 258, background: 'linear-gradient(90deg, #8a6a2a, #f1d690, #8a6a2a)' }} />
      {/* Pantalla de vidrio verde */}
      <div
        style={{
          position: 'absolute', left: 14, top: 74, width: 186, height: 58, borderRadius: '90px 90px 12px 12px / 60px 60px 12px 12px',
          background: 'linear-gradient(180deg, #4fa26a 0%, #1d6a3a 45%, #0e3f22 100%)',
          boxShadow: 'inset 0 6px 10px rgba(255,255,255,0.25), inset 0 -4px 6px rgba(0,0,0,0.4), 0 10px 18px rgba(0,0,0,0.5)',
        }}
      />
      <div style={{ position: 'absolute', left: 22, top: 126, width: 170, height: 8, borderRadius: '0 0 50% 50%', background: '#fff3cf', boxShadow: '0 6px 30px 10px rgba(255,214,140,0.55)' }} />
      {/* Cono de luz cálida hacia el tarjetero, con un toque del color del libro */}
      <div
        style={{
          position: 'absolute', left: 40, top: 130, width: 520, height: 300, clipPath: 'polygon(0 0, 30% 0, 100% 100%, 20% 100%)',
          background: `linear-gradient(170deg, rgba(255,220,150,0.22), ${color}12 70%, transparent)`, filter: 'blur(6px)', transition: 'background 0.8s ease',
        }}
      />
    </div>
  );
}
