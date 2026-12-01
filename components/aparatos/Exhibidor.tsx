'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity, type MotionValue,
} from 'motion/react';
import { COLOR_ESTADO } from '@/lib/catalogo';
import { matiz, type Item } from '@/lib/items';
import { useCarrusel, useLugares } from '@/lib/useCarrusel';
import type { PropsAparato } from './tipos';
import { Arte } from './Arte';

// ---------- Geometría de la escena ----------
const W = 600;
const H = 480;
const CX = W / 2;
/** Tomo (proporción de un tankōbon) y casilla de alambre */
const TW = 98;
const TH = 142;
const CASILLA = 126;
/** Tres niveles: arriba, el principal (donde está cada serie) y abajo */
const NIVEL_Y = [84, 240, 396];
const PRINCIPAL = 1;
/** Cámara */
const P = 1000;
const CAM_X = -8;
/** Libro abierto al hacer clic */
const LW = 176;
const LH = 256;
/** Vista recortada para el cel: sin los lados vacíos y con la fila de abajo completa */
/** Caras del exhibidor: con más tomos, las de atrás se van cambiando (no crece) */
const MAX_CARAS = 29;
const COMPACTO_HASTA = 520;
const VW_COMPACTO = 384;
const H_COMPACTO = 556;

const SPRING_SACAR = { type: 'spring', stiffness: 150, damping: 21 } as const;
const SPRING_ABRIR = { type: 'spring', stiffness: 90, damping: 16 } as const;

const alDia = (it: Item) => /al d[ií]a/i.test(it.cap) || /al d[ií]a/i.test(it.nota);

export default function Exhibidor({ items, index, onChange, onOpen, onSeccion, activo = true }: PropsAparato) {
  const reducir = useReducedMotion() ?? false;
  const n = items.length;
  const caras = Math.min(Math.max(n, 6), MAX_CARAS);
  const paso = 360 / caras;
  const loop = n >= 6;
  // Radio para que las casillas cierren el polígono
  const radio = CASILLA / 2 / Math.tan(Math.PI / caras);
  const actual = items[index] ?? items[0];

  // ---------- Tomo sacado ----------
  const [fuera, setFuera] = useState(false);
  const salir = useMotionValue(0);
  const abrir = useMotionValue(0);
  const generacion = useRef(0);

  async function sacar() {
    const g = ++generacion.current;
    onOpen?.(index);
    setFuera(true);
    if (reducir) { salir.jump(1); abrir.jump(1); return; }
    await animate(salir, 1, SPRING_SACAR);
    if (g !== generacion.current) return;
    animate(abrir, 1, SPRING_ABRIR);
  }

  async function guardar(inmediato = false) {
    const g = ++generacion.current;
    if (reducir || inmediato) { abrir.jump(0); salir.jump(0); setFuera(false); return; }
    await animate(abrir, 0, SPRING_ABRIR);
    if (g !== generacion.current) return;
    await animate(salir, 0, SPRING_SACAR);
    if (g !== generacion.current) return;
    setFuera(false);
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

  // ---------- Física del exhibidor ----------
  const velocidad = useVelocity(pos);
  const giro = useTransform(() => -pos.get() * paso);
  const enAro = useLugares(pos, n, caras);
  // Los tomos colgados se mecen como péndulos: se quedan atrás al girar y luego se calman
  const empuje = useTransform(() => (reducir ? 0 : Math.max(-16, Math.min(16, velocidad.get() * 7))));
  const mecer = [
    useSpring(empuje, { stiffness: 95, damping: 5 }),
    useSpring(empuje, { stiffness: 120, damping: 6 }),
    useSpring(empuje, { stiffness: 80, damping: 4.5 }),
  ];
  // Rechinido visual: una vibración pequeña al arrancar y al frenar
  const temblor = useMotionValue(0);
  useEffect(() => {
    if (reducir) return;
    let moviendo = false;
    return velocidad.on('change', (v) => {
      const a = Math.abs(v);
      if (!moviendo && a > 0.35) {
        moviendo = true;
        animate(temblor, [0, 1.6, -1.2, 0.7, 0], { duration: 0.28 });
      } else if (moviendo && a < 0.04) {
        moviendo = false;
        animate(temblor, [0, -1.4, 1.1, -0.5, 0], { duration: 0.3 });
      }
    });
  }, [velocidad, temblor, reducir]);

  // ---------- Escala responsiva ----------
  // En pantallas angostas se recortan los lados vacíos y se deja ver la fila de abajo completa,
  // así el exhibidor sale más grande en vez de encogerse para que quepan 600 px.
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
  const altoVista = compacto ? H_COMPACTO : H;
  const corte = (W - anchoVista) / 2;

  // ---------- Libro: sale de la casilla, viene al frente y se abre ----------
  const sFrente = P / (P - radio);
  const yCasilla = NIVEL_Y[PRINCIPAL] + 8 + TH / 2;
  // Abierto, el libro mide dos páginas: en el cel se queda más chico para caber en el recorte
  const escFinal = useMotionValue(1.42);
  useEffect(() => { escFinal.set(compacto ? 1.04 : 1.42); }, [compacto, escFinal]);
  const libroEsc = useTransform(() => {
    const s = salir.get();
    const inicio = (TW / LW) * sFrente;
    return inicio + (escFinal.get() - inicio) * s;
  });
  // Al abrirse, el libro se recorre media página para que el par de páginas quede centrado
  const libroX = useTransform(() => abrir.get() * (LW / 2) * libroEsc.get());
  const libroY = useTransform(() => {
    const s = salir.get();
    // Primero sube para salir de la casilla, luego viaja al centro
    const subida = Math.sin(Math.min(1, s * 1.6) * Math.PI) * -46;
    return (1 - s) * (yCasilla - H / 2 + 12) + subida;
  });
  const tapaGiro = useTransform(() => -abrir.get() * 172);
  const velo = useTransform(() => salir.get());
  const sombraLibro = useTransform(() => `0 20px 40px rgba(0,0,0,${(0.2 + salir.get() * 0.5).toFixed(2)})`);

  const c = actual.color;

  return (
    <div
      role="group"
      aria-roledescription="exhibidor giratorio"
      aria-label={`Exhibidor de cómics. ${n} mangas. Flechas izquierda y derecha para girarlo, Enter para sacar el tomo.`}
      style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}
    >
      <div ref={marco} style={{ position: 'relative', width: '100%', maxWidth: W * 1.08, height: altoVista * escala, opacity: escala ? 1 : 0 }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: anchoVista, height: altoVista, transform: `scale(${escala})`, transformOrigin: '0 0', overflow: 'hidden', borderRadius: 18 }}>
        <div style={{ position: 'absolute', left: -corte, top: 0, width: W, height: altoVista }}>

          {/* Luz cenital de tienda, un poco fría */}
          <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 60% 70% at 50% -10%, rgba(214,232,255,0.32), transparent 70%), linear-gradient(transparent 70%, rgba(0,0,0,0.45))' }} />

          {/* Aros: la mitad de atrás va detrás de los tomos */}
          <Aros radio={radio} mitad="atras" />

          {/* ---------- Exhibidor en 3D ---------- */}
          <motion.div style={{ position: 'absolute', inset: 0, perspective: P, perspectiveOrigin: `${CX}px 150px`, x: temblor }}>
            <div style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateX(${CAM_X}deg)`, transformOrigin: `${CX}px 300px` }}>
              {/* Columna central */}
              <div aria-hidden style={{ position: 'absolute', left: CX - 9, top: 70, width: 18, height: 440, background: 'linear-gradient(90deg, #5d636a, #e3e7ea 40%, #8b9096 70%, #43484e)' }} />
              <motion.div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transformStyle: 'preserve-3d', rotateY: giro, transformOrigin: `${CX}px 0` }}>
                {enAro.map(({ j, i }) => (
                  <Cara
                    key={items[i]?.id ?? `vacia-${j}`}
                    item={items[i]}
                    k={j}
                    paso={paso}
                    radio={radio}
                    pos={pos}
                    mecer={mecer}
                    oculto={fuera && i === index}
                    activo={i === index}
                    onClick={() => {
                      if (!items[i]) return;
                      if (i === index) alternar();
                      else irA(i);
                    }}
                  />
                ))}
              </motion.div>
            </div>
          </motion.div>

          {/* Aros: la mitad de enfrente va encima */}
          <Aros radio={radio} mitad="frente" />

          {/* Letrero de lámina */}
          <Letrero />

          {/* ---------- Tomo sacado y abierto ---------- */}
          {fuera && (
            <div style={{ position: 'absolute', inset: 0, zIndex: 20, perspective: 1200, perspectiveOrigin: `${CX}px ${H / 2}px` }}>
              <motion.div aria-hidden style={{ position: 'absolute', inset: 0, background: 'rgba(5,6,10,0.55)', opacity: velo }} />
              <motion.button
                type="button"
                onClick={alternar}
                aria-label={`Cerrar ${actual.titulo} y regresarlo al exhibidor`}
                style={{
                  all: 'unset', cursor: 'pointer', position: 'absolute', left: CX - LW / 2, top: H / 2 - LH / 2, width: LW, height: LH,
                  transformStyle: 'preserve-3d', x: libroX, y: libroY, scale: libroEsc,
                }}
              >
                {/* Página derecha: mi reseña, con el marcador de tela */}
                <motion.div style={{ position: 'absolute', inset: 0, boxShadow: sombraLibro }}>
                  <Pagina item={actual} />
                </motion.div>
                {/* Tapa: gira sobre el lomo */}
                <motion.div style={{ position: 'absolute', inset: 0, transformOrigin: '0 50%', rotateY: tapaGiro, transformStyle: 'preserve-3d' }}>
                  <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden' }}>
                    <Portada item={actual} grande />
                  </div>
                  <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', background: `linear-gradient(90deg, #efe7d6, #f7f1e4)`, borderRadius: '2px 4px 4px 2px', boxShadow: 'inset -8px 0 14px rgba(0,0,0,0.12)' }}>
                    <div style={{ position: 'absolute', inset: 14, border: `2px solid ${c}`, opacity: 0.5 }} />
                    <span style={{ position: 'absolute', left: 0, right: 0, top: '44%', textAlign: 'center', fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 20, color: matiz(c, -0.3), textTransform: 'uppercase' }}>{actual.titulo}</span>
                  </div>
                </motion.div>
              </motion.button>
            </div>
          )}
        </div>

          {/* ---------- Capa táctil (sobre la vista recortada, no sobre la escena completa) ---------- */}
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
        {fuera ? `${tactil ? 'TOCA' : 'CLIC'} PARA CERRARLO Y REGRESARLO` : `${tactil ? 'TOCA' : 'CLIC EN'} EL TOMO DE ENFRENTE PARA SACARLO`}
      </div>
    </div>
  );
}

// ---------- Una cara del exhibidor: tres casillas con tomos de la misma serie ----------

interface PropsCara {
  item?: Item;
  k: number;
  paso: number;
  radio: number;
  pos: MotionValue<number>;
  mecer: MotionValue<number>[];
  oculto: boolean;
  activo: boolean;
  onClick: () => void;
}

function Cara({ item, k, paso, radio, pos, mecer, oculto, activo, onClick }: PropsCara) {
  const conf = useRef({ k, paso });
  conf.current = { k, paso };
  // Qué tan de frente está esta cara (1 de frente, −1 atrás)
  const frente = () => Math.cos(((conf.current.k - pos.get()) * conf.current.paso * Math.PI) / 180);
  const sombra = useTransform(() => ((1 - frente()) / 2) * 0.82);
  const brillo = useTransform(() => Math.max(0, (frente() - 0.92) / 0.08) * 0.18);
  const etiqueta = useTransform(() => Math.max(0, (frente() - 0.9) / 0.1));

  return (
    <div
      style={{
        position: 'absolute', left: CX - CASILLA / 2, top: 0, width: CASILLA, height: H,
        transformStyle: 'preserve-3d', transform: `rotateY(${k * paso}deg) translateZ(${radio}px)`,
      }}
    >
      {NIVEL_Y.map((y, nivel) => {
        const principal = nivel === PRINCIPAL;
        return (
          <div key={nivel} style={{ position: 'absolute', left: 0, top: y, width: CASILLA, height: TH + 12 }}>
            {item && !(principal && oculto) && (
              <motion.button
                type="button"
                tabIndex={-1}
                onClick={onClick}
                aria-label={principal ? (activo ? `Sacar ${item.titulo}` : `Girar a ${item.titulo}`) : undefined}
                aria-hidden={!principal}
                style={{
                  all: 'unset', cursor: 'pointer', position: 'absolute', left: (CASILLA - TW) / 2, top: 6, width: TW, height: TH,
                  transformOrigin: '50% 0', rotate: mecer[nivel], backfaceVisibility: 'hidden',
                }}
              >
                <Portada item={item} variante={nivel - PRINCIPAL} />
                {/* Sombras finas de los alambres */}
                <div style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(90deg, transparent 0 27px, rgba(0,0,0,0.22) 27px 29px), linear-gradient(transparent 62%, rgba(0,0,0,0.25) 64%, transparent 68%)', pointerEvents: 'none' }} />
                <motion.div style={{ position: 'absolute', inset: 0, background: '#05060a', opacity: sombra }} />
                <motion.div style={{ position: 'absolute', inset: 0, background: '#e8f2ff', opacity: brillo, mixBlendMode: 'soft-light' }} />
                {principal && (
                  <>
                    {/* Etiqueta de precio con el capítulo */}
                    <motion.span
                      style={{
                        position: 'absolute', right: -8, top: 10, padding: '3px 6px', background: '#fff7e0', color: '#c2410c', border: '1.5px solid #f97316',
                        borderRadius: 3, fontFamily: 'var(--f-mono)', fontSize: 9, fontWeight: 700, transform: 'rotate(6deg)', opacity: etiqueta, whiteSpace: 'nowrap',
                        boxShadow: '0 2px 3px rgba(0,0,0,0.3)',
                      }}
                    >
                      {item.cap ? item.cap.toUpperCase() : (item.band ?? 'VOL 1')}
                    </motion.span>
                    {alDia(item) && (
                      <span style={{ position: 'absolute', left: -12, top: -10, width: 46, height: 46, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffd400', color: '#d61f1f', fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 9, transform: 'rotate(-14deg)', clipPath: 'polygon(50% 0, 61% 18%, 82% 9%, 80% 31%, 100% 38%, 85% 54%, 97% 72%, 75% 74%, 72% 96%, 54% 84%, 38% 100%, 31% 79%, 9% 84%, 16% 63%, 0 50%, 16% 37%, 8% 16%, 29% 19%, 38% 0)' }}>
                        ¡NUEVO!
                      </span>
                    )}
                  </>
                )}
              </motion.button>
            )}
            {/* Reverso del tomo (se ve cuando la cara queda atrás) */}
            {item && (
              <div aria-hidden style={{ position: 'absolute', left: (CASILLA - TW) / 2, top: 6, width: TW, height: TH, transform: 'rotateY(180deg)', backfaceVisibility: 'hidden', background: matiz(item.color, -0.55) }} />
            )}
            {/* Casilla de alambre */}
            <div aria-hidden style={{ position: 'absolute', left: 4, right: 4, top: TH * 0.6, height: TH * 0.42, transform: 'translateZ(7px)', borderLeft: '2px solid #b7bec6', borderRight: '2px solid #b7bec6', borderBottom: '2px solid #b7bec6', borderRadius: '0 0 4px 4px' }} />
            <div aria-hidden style={{ position: 'absolute', left: 4, right: 4, top: TH * 0.62, height: 2, transform: 'translateZ(7px)', background: '#cfd5db' }} />
            <div aria-hidden style={{ position: 'absolute', left: CASILLA / 2 - 1, top: -2, width: 2, height: 10, background: '#cfd5db' }} />
          </div>
        );
      })}
    </div>
  );
}

// ---------- Portada de un tomo ----------

function Portada({ item, variante = 0, grande = false }: { item: Item; variante?: number; grande?: boolean }) {
  // Los tomos de arriba y abajo son otros volúmenes de la misma serie: tono un poco distinto
  const base = variante === 0 ? item.color : matiz(item.color, variante * 0.18);
  const g = grande ? LW / TW : 1;
  const estilo: CSSProperties = {
    position: 'absolute', inset: 0, borderRadius: '2px 4px 4px 2px', overflow: 'hidden', color: item.tinta,
    background: `linear-gradient(160deg, ${matiz(base, 0.2)}, ${base} 55%, ${matiz(base, -0.3)})`,
    boxShadow: 'inset 4px 0 0 rgba(0,0,0,0.18), 0 4px 8px rgba(0,0,0,0.35)',
  };
  if (item.portada) {
    // Los tomos de arriba y abajo son "otros volúmenes": la misma portada con otro brillo
    return (
      <div style={estilo}>
        <Arte item={item} style={variante ? { filter: `brightness(${1 + variante * 0.12}) saturate(${1 - Math.abs(variante) * 0.1})` } : undefined} />
      </div>
    );
  }
  return (
    <div style={estilo}>
      <div style={{ height: 14 * g, background: '#fbf8f1', color: '#1a1410', fontFamily: 'var(--f-mono)', fontSize: 7 * g, fontWeight: 700, display: 'flex', alignItems: 'center', paddingLeft: 6 * g }}>
        {item.band ?? 'VOL'}
      </div>
      <div style={{ position: 'absolute', left: 7 * g, right: 7 * g, bottom: 8 * g, display: 'flex', flexDirection: 'column', gap: 3 * g }}>
        <span style={{ fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 14 * g, lineHeight: 0.95, textTransform: 'uppercase' }}>{item.titulo}</span>
        <span style={{ fontFamily: 'var(--f-mono)', fontSize: 6 * g, opacity: 0.85, textTransform: 'uppercase' }}>{item.autor}</span>
      </div>
    </div>
  );
}

/** Página interior con mi reseña y un marcador de tela donde me quedé */
function Pagina({ item }: { item: Item }) {
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, #ede4d2, #f8f3e8 8%, #f8f3e8)', borderRadius: '2px 4px 4px 2px', overflow: 'visible', color: '#231c14', boxSizing: 'border-box', padding: '16px 46px 16px 20px', display: 'flex', flexDirection: 'column', gap: 7 }}>
      <span style={{ fontFamily: 'var(--f-mono)', fontSize: 7, letterSpacing: 1, color: '#7a6a52' }}>MI RESEÑA</span>
      <span aria-label={`${item.estrellas} de 5 estrellas`} style={{ color: '#d18a00', fontSize: 12, letterSpacing: 2 }}>{'★'.repeat(item.estrellas) + '☆'.repeat(5 - item.estrellas)}</span>
      <p style={{ margin: 0, fontFamily: 'var(--f-texto)', fontSize: 9.5, lineHeight: 1.45 }}>{item.opinion || 'Sin opinión todavía.'}</p>
      {item.nota && <p style={{ margin: 0, fontFamily: 'var(--f-texto)', fontSize: 8.5, lineHeight: 1.4, color: '#6b5c45' }}>{item.nota}</p>}
      {item.cap && (
        <span style={{ marginTop: 'auto', fontFamily: 'var(--f-mano)', fontSize: 15, lineHeight: 1, color: '#8f1d24', transform: 'rotate(-3deg)' }}>
          me quedé en {item.cap.toLowerCase()} →
        </span>
      )}
      <span style={{ marginTop: item.cap ? 0 : 'auto', alignSelf: 'flex-start', fontFamily: 'var(--f-mono)', fontSize: 7, fontWeight: 700, padding: '2px 6px', borderRadius: 999, background: COLOR_ESTADO[item.estado], color: '#1a1410' }}>
        {item.estado.toUpperCase()}
      </span>
      {/* Marcador de tela: cuelga de arriba y sale por abajo */}
      <div aria-hidden style={{ position: 'absolute', right: 26, top: -6, width: 12, height: LH + 26, background: 'linear-gradient(90deg, #8f1d24, #c22c35 50%, #8f1d24)', clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 94%, 0 100%)', boxShadow: '1px 0 2px rgba(0,0,0,0.3)' }} />
    </div>
  );
}

/** Aros del exhibidor, en dos mitades para que la de enfrente quede encima de los tomos */
function Aros({ radio, mitad }: { radio: number; mitad: 'atras' | 'frente' }) {
  const rx = radio + 6;
  const ry = rx * 0.15;
  return (
    <svg aria-hidden width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: mitad === 'frente' ? 5 : 0 }}>
      {NIVEL_Y.map((y) => {
        const cy = y + 4;
        const d = mitad === 'atras'
          ? `M ${CX - rx} ${cy} A ${rx} ${ry} 0 0 1 ${CX + rx} ${cy}`
          : `M ${CX - rx} ${cy} A ${rx} ${ry} 0 0 0 ${CX + rx} ${cy}`;
        return <path key={y} d={d} fill="none" stroke={mitad === 'atras' ? '#6f767e' : '#d3d9df'} strokeWidth={mitad === 'atras' ? 2 : 3} />;
      })}
    </svg>
  );
}

/** Letrero de lámina de tienda de los 90 */
function Letrero() {
  return (
    <div aria-hidden style={{ position: 'absolute', left: CX - 92, top: 18, width: 184, height: 58, zIndex: 6 }}>
      <div style={{ position: 'absolute', left: 90, top: 50, width: 4, height: 28, background: '#9aa1a8' }} />
      <div
        style={{
          position: 'absolute', inset: 0, borderRadius: 8, background: 'linear-gradient(160deg, #1f7a8c, #0f4c5c)',
          boxShadow: 'inset 0 0 0 3px #f4d35e, inset 0 0 0 5px #0b3440, 0 8px 14px rgba(0,0,0,0.45)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
      >
        <span
          style={{
            fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 38, letterSpacing: 3, color: '#ffd23f', transform: 'skewX(-10deg)',
            WebkitTextStroke: '1.5px #1a1410', textShadow: '3px 3px 0 #e4572e',
          }}
        >
          MANGA
        </span>
        {[[8, 8], [168, 8], [8, 42], [168, 42]].map(([x, y]) => (
          <span key={`${x}${y}`} style={{ position: 'absolute', left: x, top: y, width: 6, height: 6, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #fff, #8a9096)' }} />
        ))}
      </div>
    </div>
  );
}
