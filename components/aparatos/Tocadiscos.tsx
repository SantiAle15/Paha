'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  animate, motion, useAnimationFrame, useMotionValue, useReducedMotion, useTransform, useVelocity, type MotionValue,
} from 'motion/react';
import { complementario, matiz, type Item } from '@/lib/items';
import { buscarPreview, type Preview } from '@/lib/preview';
import { useCarrusel } from '@/lib/useCarrusel';
import type { PropsAparato } from './tipos';
import { Arte } from './Arte';

// ---------- Geometría de la escena ----------
// Todo vive en una escena de W×H px que luego se escala al ancho disponible.
const W = 600;
const H = 480;
const CX = W / 2;
const CY = 262;
/** Cámara: distancia de perspectiva e inclinación de la base */
const P = 1100;
const INCL = 56;
const COS = Math.cos((INCL * Math.PI) / 180);
const SIN = Math.sin((INCL * Math.PI) / 180);
/** Base de madera (en coordenadas del plano, origen al centro) */
const DW = 560;
const DH = 420;
/** Plato */
const PX = -40;
const PY = 6;
const PR = 188;
/** Fundas: radio del carrusel y tamaño */
const R = 172;
const LADO = 124;
/** Vinilo */
const VR = 150;
/** Brazo: pivote, largo y ángulo sobre el disco */
const AX = 212;
const AY = -140;
const AL = 250;
const ANG_DISCO = 30;
/** 33⅓ RPM = 1.8 s por vuelta */
const VEL_33 = 360 / 1.8;
/** Barras de luz */
const BARRAS = 24;

const SPRING_FUNDA = { type: 'spring', stiffness: 210, damping: 26 } as const;
const CURVA = [0.45, 0, 0.2, 1] as const;

/** Punto del plano (x, y) → pantalla, con el mismo cálculo que hace CSS 3D */
function proyectar(x: number, y: number) {
  const z = y * SIN;
  const s = P / (P - z);
  return { sx: CX + x * s, sy: CY + y * COS * s, s };
}

/** Capa con la misma cámara que la base: todo lo plano (madera, plato, vinilo, brazo) */
function Plano({ children, z }: { children: React.ReactNode; z: number }) {
  return (
    <div style={{ position: 'absolute', inset: 0, perspective: P, perspectiveOrigin: `${CX}px ${CY}px`, zIndex: z, pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute', left: CX - DW / 2, top: CY - DH / 2, width: DW, height: DH,
          transform: `rotateX(${INCL}deg)`, transformStyle: 'preserve-3d',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** Posiciona un hijo en coordenadas del plano (origen al centro de la base) */
const en = (x: number, y: number, w: number, h: number): CSSProperties => ({
  position: 'absolute', left: DW / 2 + x - w / 2, top: DH / 2 + y - h / 2, width: w, height: h,
});

type Fase = 'quieto' | 'sacando' | 'sonando' | 'pausado';

/** WAV vacío para desbloquear el audio dentro del toque en celulares */
const SILENCIO = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

/** Dónde queda la funda: guardada a un lado del plato o al frente para ver la portada */
const FUNDA_LADO = { x: -170, y: 40, e: 0.78, r: -10 };
const FUNDA_FRENTE = { x: 0, y: -46, e: 1.38, r: 0 };

export default function Tocadiscos({ items, index, onChange, onOpen, onSeccion, onGolpe, activo = true }: PropsAparato) {
  const reducir = useReducedMotion() ?? false;
  const n = items.length;
  const loop = n >= 8;
  const paso = loop ? 360 / n : 40;
  const actual = items[index] ?? items[0];

  // ---------- Estado del disco ----------
  const [fase, setFase] = useState<Fase>('quieto');
  const [preview, setPreview] = useState<Preview | null | 'buscando'>(null);
  const faseRef = useRef<Fase>('quieto');
  faseRef.current = fase;
  const generacion = useRef(0);

  const fundaX = useMotionValue(0);
  const fundaY = useMotionValue(0);
  const fundaRot = useMotionValue(0);
  const fundaEsc = useMotionValue(1);
  const fuera = useMotionValue(-1); // índice de la funda que salió del plato
  const asomo = useMotionValue(0); // el vinilo saliendo de la funda
  const vinilo = useMotionValue(0); // 0 arriba e invisible, 1 sobre el plato
  const brazo = useMotionValue(0); // grados desde el reposo
  const aguja = useMotionValue(0); // 0 arriba, 1 abajo
  const atenuar = useMotionValue(0);
  const giro = useMotionValue(0);
  const vel = useRef(0);
  const velObjetivo = useRef(0);

  // ---------- Audio ----------
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analizador = useRef<AnalyserNode | null>(null);
  const datos = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const prepararAudio = () => {
    if (audioRef.current) return audioRef.current;
    const a = new Audio();
    a.crossOrigin = 'anonymous';
    a.preload = 'auto';
    a.volume = 0.85;
    // El silencio de desbloqueo también 'termina': solo cuenta el final de la canción de verdad
    a.addEventListener('ended', () => { if (!a.src.startsWith('data:')) terminar(); });
    audioRef.current = a;
    // En el cel el audio va directo (sin Web Audio): en iPhone, pasar el audio por Web Audio lo silencia
    // con el switch de silencio y a veces no arranca; las luces solo respiran.
    if (window.matchMedia('(pointer: coarse)').matches) return a;
    try {
      const ctx = new AudioContext();
      const src = ctx.createMediaElementSource(a);
      const an = ctx.createAnalyser();
      an.fftSize = 1024;
      an.smoothingTimeConstant = 0.72;
      src.connect(an).connect(ctx.destination);
      ctxRef.current = ctx;
      analizador.current = an;
      datos.current = new Uint8Array(new ArrayBuffer(an.frequencyBinCount));
    } catch {
      /* sin Web Audio: suena igual, pero las luces solo respiran */
    }
    return a;
  };

  useEffect(() => () => {
    audioRef.current?.pause();
    void ctxRef.current?.close();
  }, []);

  const vivo = (g: number) => g === generacion.current;

  /** Clic en el álbum activo: sacar el disco y ponerlo */
  async function poner() {
    const g = ++generacion.current;
    const it = actual;
    setFase('sacando');
    setPreview('buscando');
    const audio = prepararAudio();
    void ctxRef.current?.resume();
    // Los celulares solo dejan sonar audio que se "desbloqueó" dentro del toque: se toca un silencio ahora
    // y la canción entra en el mismo elemento cuando termine la animación
    if (!audio.src || audio.src.startsWith('data:')) {
      audio.src = SILENCIO;
      audio.play().then(() => { if (audio.src.startsWith('data:')) audio.pause(); }).catch(() => undefined);
    }
    const busqueda = buscarPreview(it.titulo, it.autor);
    // En cuanto se sabe la canción, empieza a cargarla (así suena al bajar la aguja)
    void busqueda.then((p) => { if (p && vivo(g) && audio.src !== p.url) { audio.src = p.url; audio.load(); } });
    fuera.set(index);

    if (reducir) {
      fundaX.jump(-170); fundaY.jump(40); fundaEsc.jump(0.78); fundaRot.jump(-10);
      atenuar.jump(1); vinilo.jump(1); brazo.jump(ANG_DISCO); aguja.jump(1);
    } else {
      // 1. la funda se levanta y el vinilo se asoma
      animate(atenuar, 1, { duration: 0.5, ease: 'easeOut' });
      animate(fundaY, -28, SPRING_FUNDA);
      await animate(asomo, 1, { duration: 0.5, ease: CURVA });
      if (!vivo(g)) return;
      // 2. el disco baja al plato; la funda se hace a un lado
      animate(fundaX, FUNDA_LADO.x, SPRING_FUNDA);
      animate(fundaY, FUNDA_LADO.y, SPRING_FUNDA);
      animate(fundaEsc, FUNDA_LADO.e, SPRING_FUNDA);
      animate(fundaRot, FUNDA_LADO.r, SPRING_FUNDA);
      await animate(vinilo, 1, { duration: 0.6, ease: [0.2, 0.8, 0.3, 1] });
      if (!vivo(g)) return;
      asomo.jump(0);
      velObjetivo.current = VEL_33;
      // 3. el brazo viaja con una curva suave y la aguja baja
      await animate(brazo, ANG_DISCO, { duration: 1.0, ease: CURVA });
      if (!vivo(g)) return;
      await animate(aguja, 1, { duration: 0.35, ease: 'easeInOut' });
      if (!vivo(g)) return;
    }
    velObjetivo.current = VEL_33;

    const p = await busqueda;
    if (!vivo(g)) return;
    setPreview(p);
    setFase('sonando');
    if (p) {
      if (audio.src !== p.url) audio.src = p.url;
      audio.currentTime = 0;
      audio.play().catch(() => setPreview(null));
    }
  }

  /** Pausa: el brazo regresa y el plato frena con desaceleración real */
  async function pausar() {
    const g = ++generacion.current;
    audioRef.current?.pause();
    velObjetivo.current = 0;
    setFase('pausado');
    if (reducir) { aguja.jump(0); brazo.jump(0); return; }
    await animate(aguja, 0, { duration: 0.25, ease: 'easeInOut' });
    if (!vivo(g)) return;
    animate(brazo, 0, { duration: 0.9, ease: CURVA });
  }

  async function reanudar() {
    const g = ++generacion.current;
    velObjetivo.current = VEL_33;
    setFase('sonando');
    if (!reducir) {
      await animate(brazo, ANG_DISCO, { duration: 0.8, ease: CURVA });
      if (!vivo(g)) return;
      await animate(aguja, 1, { duration: 0.3, ease: 'easeInOut' });
      if (!vivo(g)) return;
    } else {
      brazo.jump(ANG_DISCO); aguja.jump(1);
    }
    const a = audioRef.current;
    if (a && a.src) a.play().catch(() => undefined);
  }

  /** Terminó el preview de 30 s */
  function terminar() {
    if (audioRef.current) audioRef.current.currentTime = 0;
    void pausar();
  }

  /** Con el disco girando, la funda va al frente para ver la portada (y regresa a un lado con otro toque) */
  const [verPortada, setVerPortada] = useState(false);
  function alternarPortada() {
    const a = verPortada ? FUNDA_LADO : FUNDA_FRENTE;
    setVerPortada(!verPortada);
    const s = reducir ? { duration: 0 } : SPRING_FUNDA;
    animate(fundaX, a.x, s);
    animate(fundaY, a.y, s);
    animate(fundaEsc, a.e, s);
    animate(fundaRot, a.r, s);
  }

  /** Guardar el disco y regresar la funda (al cambiar de álbum) */
  function guardar() {
    ++generacion.current;
    setVerPortada(false);
    audioRef.current?.pause();
    velObjetivo.current = 0;
    setFase('quieto');
    setPreview(null);
    const t = reducir ? { duration: 0 } : { duration: 0.35, ease: 'easeOut' as const };
    animate(vinilo, 0, t);
    animate(asomo, 0, t);
    animate(aguja, 0, t);
    animate(atenuar, 0, t);
    animate(brazo, 0, reducir ? { duration: 0 } : { duration: 0.7, ease: CURVA });
    const s = reducir ? { duration: 0 } : SPRING_FUNDA;
    animate(fundaX, 0, s);
    animate(fundaY, 0, s);
    animate(fundaEsc, 1, s);
    animate(fundaRot, 0, s).then(() => { if (faseRef.current === 'quieto') fuera.set(-1); });
  }

  function alternar() {
    onOpen?.(index);
    if (fase === 'quieto') void poner();
    else if (fase === 'sonando') void pausar();
    else if (fase === 'pausado') void reanudar();
  }

  // Al girar a otro álbum, el disco se guarda
  const indicePrevio = useRef(index);
  useEffect(() => {
    if (index !== indicePrevio.current) {
      indicePrevio.current = index;
      if (faseRef.current !== 'quieto') guardar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const { pos, tactil, irA, scroll } = useCarrusel({
    count: n, index, onChange, onOpen: alternar, onSeccion, loop, enabled: activo,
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

  // ---------- Plato: gira con el carrusel y con el disco ----------
  const velGiro = useVelocity(pos);
  const anguloPlato = useTransform(() => pos.get() * paso + giro.get());
  const blurEstrobo = useTransform(() => {
    if (reducir) return 'none';
    const v = Math.abs(velGiro.get() * paso) + vel.current * 0.4;
    const b = Math.min(3, v / 260);
    return b < 0.08 ? 'none' : `blur(${b.toFixed(2)}px)`;
  });

  // ---------- Luces y golpes (un solo requestAnimationFrame) ----------
  const barras = useRef<(HTMLDivElement | null)[]>([]);
  const resplandor = useRef<HTMLDivElement>(null);
  const niveles = useRef(new Float32Array(BARRAS));
  const graves = useRef({ media: 0, ultimo: 0 });

  useAnimationFrame((t, delta) => {
    const dt = Math.min(delta, 50) / 1000;

    // Giro del disco: arranca rápido y frena despacio, como un plato real
    const v = vel.current;
    const obj = velObjetivo.current;
    if (v < obj) vel.current = Math.min(obj, v + 420 * dt);
    else if (v > obj) vel.current = Math.max(obj, v - 95 * dt);
    if (vel.current > 0) giro.set((giro.get() + vel.current * dt) % 360);

    // Ecualizador
    const an = analizador.current;
    const buf = datos.current;
    const sonando = faseRef.current === 'sonando' && audioRef.current && !audioRef.current.paused;
    let energia = 0;
    if (an && buf && sonando) {
      an.getByteFrequencyData(buf);
      const hzPorBin = (ctxRef.current?.sampleRate ?? 44100) / an.fftSize;
      for (let i = 0; i < BARRAS; i++) {
        const f0 = 45 * Math.pow(14000 / 45, i / BARRAS);
        const f1 = 45 * Math.pow(14000 / 45, (i + 1) / BARRAS);
        const b0 = Math.floor(f0 / hzPorBin);
        const b1 = Math.max(b0 + 1, Math.floor(f1 / hzPorBin));
        let suma = 0;
        for (let b = b0; b < b1; b++) suma += buf[b];
        const media = suma / (b1 - b0) / 255;
        const objetivo = Math.min(1, Math.pow(media, 1.5) * (1 + (i / BARRAS) * 0.9));
        const k = objetivo > niveles.current[i] ? 0.35 : 0.1;
        niveles.current[i] += (objetivo - niveles.current[i]) * k;
        energia += niveles.current[i];
      }
      // Golpes de graves → flash sutil del fondo
      let g = 0;
      const g0 = Math.floor(40 / hzPorBin), g1 = Math.max(g0 + 1, Math.floor(140 / hzPorBin));
      for (let b = g0; b < g1; b++) g += buf[b];
      g = g / (g1 - g0) / 255;
      const gr = graves.current;
      if (!reducir && g > 0.7 && g > gr.media * 1.22 && t - gr.ultimo > 260) {
        gr.ultimo = t;
        onGolpe?.(Math.min(1, (g - gr.media) * 4));
      }
      gr.media = gr.media * 0.96 + g * 0.04;
    } else {
      // Respiración tranquila cuando no suena nada
      for (let i = 0; i < BARRAS; i++) {
        const objetivo = reducir ? 0.34 : 0.32 + 0.12 * Math.sin((t / 1000) * 1.1 + i * 0.42) * (0.6 + 0.4 * Math.sin((t / 1000) * 0.37 + 1));
        niveles.current[i] += (objetivo - niveles.current[i]) * 0.06;
        energia += niveles.current[i];
      }
    }
    for (let i = 0; i < BARRAS; i++) {
      const el = barras.current[i];
      if (!el) continue;
      const nv = niveles.current[i];
      el.style.transform = `scaleY(${(0.06 + nv * 0.94).toFixed(3)})`;
      el.style.opacity = (0.3 + nv * 0.7).toFixed(3);
    }
    if (resplandor.current) resplandor.current.style.opacity = Math.min(1, 0.25 + (energia / BARRAS) * 1.4).toFixed(3);
  });

  const c1 = actual.color;
  const c2 = complementario(actual.color);
  const estadoTexto =
    fase === 'quieto' ? `${tactil ? 'TOCA' : 'CLIC EN'} LA PORTADA PARA PONER EL DISCO`
    : fase === 'sacando' ? 'SACANDO EL DISCO…'
    : fase === 'pausado' ? `EN PAUSA · ${tactil ? 'TOCA' : 'CLIC EN'} EL DISCO PARA SEGUIR`
    : verPortada ? `${tactil ? 'TOCA' : 'CLIC EN'} LA PORTADA PARA GUARDARLA · EL DISCO PARA PAUSAR`
    : preview && preview !== 'buscando' ? `♪ ${preview.cancion.toUpperCase()} · ${tactil ? 'TOCA' : 'CLIC EN'} LA PORTADA PARA VERLA`
    : preview === 'buscando' ? 'BUSCANDO LA VISTA PREVIA…'
    : 'SIN VISTA PREVIA DISPONIBLE';

  return (
    <div
      role="group"
      aria-roledescription="tocadiscos"
      aria-label={`Tocadiscos. ${n} álbumes. Flechas izquierda y derecha para girar, Enter para poner el disco.`}
      style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}
    >
      <div ref={marco} style={{ position: 'relative', width: '100%', maxWidth: W * 1.08, height: H * escala, opacity: escala ? 1 : 0 }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${escala})`, transformOrigin: '0 0' }}>

          {/* ---------- Luces de atrás ---------- */}
          <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
            <div
              ref={resplandor}
              style={{
                position: 'absolute', left: 10, right: 10, top: -40, height: 260, borderRadius: '50%',
                background: `radial-gradient(closest-side, ${c1}, transparent)`, filter: 'blur(30px)', opacity: 0.3,
                transition: 'background 0.8s ease',
              }}
            />
            <div style={{ position: 'absolute', left: 40, right: 40, top: 4, height: 162, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              {Array.from({ length: BARRAS }, (_, i) => {
                const mezcla = Math.round((i / (BARRAS - 1)) * 100);
                const color = `color-mix(in oklab, ${c1} ${100 - mezcla}%, ${c2})`;
                return (
                  <div
                    key={i}
                    ref={(el) => { barras.current[i] = el; }}
                    style={{
                      width: 11, height: '100%', borderRadius: 6, transformOrigin: '50% 100%', transform: 'scaleY(0.2)', opacity: 0.4,
                      background: `linear-gradient(to top, ${color}, color-mix(in oklab, ${color} 55%, white))`,
                      boxShadow: `0 0 18px 3px ${color}`, transition: 'background 0.8s ease, box-shadow 0.8s ease',
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* ---------- Base, placa y plato ---------- */}
          <Plano z={1}>
            {/* Madera */}
            <div
              style={{
                position: 'absolute', inset: 0, borderRadius: 22,
                background:
                  'repeating-linear-gradient(100deg, rgba(255,255,255,0.025) 0 2px, transparent 2px 9px), linear-gradient(160deg, #3d2819, #26170e 60%, #1a0f09)',
                boxShadow: '0 0 0 1px rgba(255,255,255,0.05) inset',
              }}
            />
            {/* Canto frontal de la base */}
            <div
              style={{
                position: 'absolute', left: 10, right: 10, top: DH - 1, height: 30, transformOrigin: '50% 0', transform: 'rotateX(-90deg)',
                background: 'linear-gradient(#22150c, #120a05)', borderRadius: '0 0 10px 10px',
              }}
            />
            {/* Placa de aluminio cepillado */}
            <div
              style={{
                position: 'absolute', inset: 16, borderRadius: 12,
                background:
                  'repeating-linear-gradient(90deg, rgba(255,255,255,0.05) 0 1px, rgba(0,0,0,0.05) 1px 3px), linear-gradient(135deg, #686c71, #a3a7ac 42%, #75797e 70%, #5d6166)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), inset 0 -1px 0 rgba(0,0,0,0.4)',
              }}
            />
            {/* Luz del color de la portada */}
            <div
              style={{
                position: 'absolute', inset: 16, borderRadius: 12, mixBlendMode: 'soft-light',
                background: `radial-gradient(circle at ${((DW / 2 + PX) / DW) * 100}% 50%, ${c1}, transparent 65%)`,
                transition: 'background 0.8s ease',
              }}
            />
            {/* Rótulos */}
            <span style={{ ...en(-210, 178, 120, 16), fontSize: 10, letterSpacing: 2, color: 'rgba(20,20,20,0.6)', fontWeight: 700 }}>33 ⅓ · 45</span>
            <div style={{ ...en(-238, 150, 26, 26), borderRadius: '50%', background: 'radial-gradient(circle at 40% 35%, #d9dcdf, #7b7f84)', boxShadow: '0 2px 3px rgba(0,0,0,0.4)' }} />
            {/* Plato: borde, puntos estroboscópicos y goma */}
            <div style={{ ...en(PX, PY, PR * 2 + 10, PR * 2 + 10), borderRadius: '50%', background: 'rgba(0,0,0,0.35)', filter: 'blur(6px)', transform: 'translateZ(0.5px)' }} />
            <div
              style={{
                ...en(PX, PY, PR * 2, PR * 2), borderRadius: '50%', transform: 'translateZ(2px)',
                background: 'radial-gradient(circle, #2a2b2d 0 70%, #c9ccd0 calc(100% - 9px), #8d9196 100%)',
              }}
            />
            <motion.div
              style={{
                ...en(PX, PY, PR * 2 - 6, PR * 2 - 6), borderRadius: '50%', rotate: anguloPlato, filter: blurEstrobo, z: 3,
                background: 'repeating-conic-gradient(#f3f3f3 0deg 1.3deg, #55585c 1.3deg 4deg)',
                WebkitMaskImage: `radial-gradient(circle, transparent ${PR - 12}px, #000 ${PR - 11}px, #000 ${PR - 5}px, transparent ${PR - 4}px)`,
                maskImage: `radial-gradient(circle, transparent ${PR - 12}px, #000 ${PR - 11}px, #000 ${PR - 5}px, transparent ${PR - 4}px)`,
              }}
            />
            <div
              style={{
                ...en(PX, PY, (PR - 16) * 2, (PR - 16) * 2), borderRadius: '50%', transform: 'translateZ(3px)',
                background: 'repeating-radial-gradient(circle, #1b1b1c 0 6px, #202022 6px 7px)',
              }}
            />
            {/* Base del brazo */}
            <div style={{ ...en(AX, AY, 58, 58), borderRadius: '50%', background: 'radial-gradient(circle at 40% 35%, #e4e6e8, #8a8e93 70%, #5c6065)', boxShadow: '0 4px 8px rgba(0,0,0,0.45)', transform: 'translateZ(2px)' }} />
            <div style={{ ...en(AX + 40, AY + 90, 14, 70), borderRadius: 7, background: 'linear-gradient(90deg, #8e9297, #d8dbde, #8e9297)', transform: 'translateZ(2px)' }} />
          </Plano>

          {/* ---------- Fundas alrededor del plato ---------- */}
          {items.map((it, i) => (
            <Funda
              key={it.id}
              item={it}
              i={i}
              n={n}
              paso={paso}
              loop={loop}
              pos={pos}
              fuera={fuera}
              asomo={asomo}
              vinilo={vinilo}
              atenuar={atenuar}
              funda={{ x: fundaX, y: fundaY, r: fundaRot, e: fundaEsc }}
              activa={i === index}
              onClick={() => (i !== index ? irA(i) : fase === 'sonando' || fase === 'pausado' ? alternarPortada() : alternar())}
              fase={fase}
            />
          ))}

          {/* ---------- Vinilo sobre el plato ---------- */}
          <Plano z={100}>
            <Vinilo item={actual} vinilo={vinilo} giro={giro} />
          </Plano>

          {/* ---------- Brazo ---------- */}
          <Plano z={120}>
            <Brazo brazo={brazo} aguja={aguja} />
          </Plano>

          {/* ---------- Tocar el disco: pausa / sigue (la funda queda para ver la portada) ---------- */}
          {(fase === 'sonando' || fase === 'pausado') && (
            <Plano z={130}>
              <button
                type="button"
                onClick={alternar}
                aria-label={fase === 'sonando' ? `Pausar ${actual.titulo}` : `Seguir escuchando ${actual.titulo}`}
                style={{ all: 'unset', ...en(PX, PY, PR * 2, PR * 2), borderRadius: '50%', cursor: 'pointer', pointerEvents: 'auto' }}
              />
            </Plano>
          )}

          {/* ---------- Capa táctil: scroll nativo con snap ---------- */}
          {tactil && (
            <div
              ref={scroll.ref}
              onScroll={scroll.onScroll}
              onClick={(e) => {
                // La capa táctil tapa todo: si el toque cae sobre la funda con el disco puesto, se ve la portada
                const sobreFunda = (fase === 'sonando' || fase === 'pausado')
                  && document.elementsFromPoint(e.clientX, e.clientY).some((el) => (el as HTMLElement).dataset?.fundaFuera === '1');
                if (sobreFunda) alternarPortada();
                else alternar();
              }}
              className="sin-barra"
              style={{
                position: 'absolute', inset: 0, zIndex: 300, overflowX: 'auto', overflowY: 'hidden', display: 'flex',
                scrollSnapType: 'x mandatory', touchAction: 'pan-x pan-y', overscrollBehaviorX: 'contain',
              }}
            >
              {items.map((it) => (
                <div key={it.id} style={{ flex: '0 0 100%', height: '100%', scrollSnapAlign: 'center', scrollSnapStop: 'normal' }} />
              ))}
            </div>
          )}
        </div>
      </div>

      <div aria-live="polite" style={{ fontSize: 11, letterSpacing: 1, color: '#CFC3B0', textAlign: 'center', minHeight: 16 }}>
        {estadoTexto}
      </div>
    </div>
  );
}

// ---------- Una funda parada en el borde del plato ----------

interface PropsFunda {
  item: Item;
  i: number;
  n: number;
  paso: number;
  loop: boolean;
  pos: MotionValue<number>;
  fuera: MotionValue<number>;
  asomo: MotionValue<number>;
  vinilo: MotionValue<number>;
  atenuar: MotionValue<number>;
  funda: { x: MotionValue<number>; y: MotionValue<number>; r: MotionValue<number>; e: MotionValue<number> };
  activa: boolean;
  fase: Fase;
  onClick: () => void;
}

function Funda({ item, i, n, paso, loop, pos, fuera, asomo, vinilo, atenuar, funda, activa, fase, onClick }: PropsFunda) {
  // Valores que pueden cambiar entre renders, leídos desde las transformaciones
  const conf = useRef({ i, n, paso, loop });
  conf.current = { i, n, paso, loop };

  const angulo = () => {
    const c = conf.current;
    let d = (c.i - pos.get()) * c.paso;
    if (c.loop) d = ((((d + 180) % 360) + 360) % 360) - 180;
    return d;
  };

  const transform = useTransform(() => {
    const d = angulo();
    const rad = (d * Math.PI) / 180;
    const { sx, sy, s } = proyectar(PX + R * Math.sin(rad), PY + R * Math.cos(rad));
    const sale = fuera.get() === conf.current.i;
    const fx = sale ? funda.x.get() : 0;
    // Mientras suena un disco, las demás fundas se hunden un poco para no tapar el plato
    const fy = sale ? funda.y.get() : atenuar.get() * 26;
    const fr = sale ? funda.r.get() : 0;
    const fe = sale ? funda.e.get() : 1;
    const dw = ((d + 540) % 360) - 180; // ángulo envuelto para la inclinación
    const giroY = sale ? dw * (1 - Math.min(1, Math.abs(fx) / 170)) : dw;
    return `translate3d(${(sx - LADO / 2 + fx).toFixed(2)}px, ${(sy - LADO + fy).toFixed(2)}px, 0) scale(${(s * fe).toFixed(4)}) rotate(${fr.toFixed(2)}deg) perspective(700px) rotateY(${giroY.toFixed(2)}deg)`;
  });

  const zIndex = useTransform(() => {
    if (fuera.get() === conf.current.i) return 210;
    const z = Math.round(100 + Math.cos((angulo() * Math.PI) / 180) * 90);
    // Con el disco puesto, quedan detrás del vinilo (capa 100) y del brazo
    return atenuar.get() > 0.3 ? Math.min(z, 60) : z;
  });

  const opacity = useTransform(() => {
    const d = angulo();
    // En abanico (pocos álbumes), los que dan la vuelta por atrás se desvanecen
    const vis = conf.current.loop ? 1 : Math.max(0, Math.min(1, (165 - Math.abs(d)) / 30));
    const sale = fuera.get() === conf.current.i;
    return vis * (sale ? 1 : 1 - atenuar.get() * 0.82);
  });

  const sombra = useTransform(() => ((1 - Math.cos((angulo() * Math.PI) / 180)) / 2) * 0.82);
  const asomoY = useTransform(() => `${-asomo.get() * 56}%`);
  const asomoOp = useTransform(() => (fuera.get() === conf.current.i ? 1 - Math.min(1, vinilo.get() * 2.5) : 0));

  const tinta = item.tinta;
  const etiqueta = !activa ? `Girar a ${item.titulo}`
    : fase === 'quieto' ? `Poner el disco ${item.titulo}`
    : fase === 'sonando' || fase === 'pausado' ? `Ver la portada de ${item.titulo}`
    : item.titulo;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      data-funda-fuera={activa && (fase === 'sonando' || fase === 'pausado') ? '1' : undefined}
      tabIndex={activa ? 0 : -1}
      style={{
        all: 'unset', cursor: 'pointer', position: 'absolute', left: 0, top: 0, width: LADO, height: LADO,
        transformOrigin: '50% 100%', transform, zIndex, opacity, transformStyle: 'preserve-3d',
      }}
    >
      {/* El vinilo asomándose por arriba de la funda */}
      <motion.div
        aria-hidden
        style={{
          position: 'absolute', left: '3%', top: '3%', width: '94%', height: '94%', borderRadius: '50%', y: asomoY, opacity: asomoOp,
          background: `radial-gradient(circle, ${item.color} 0 17%, #0d0d0d 17.5% 19%, transparent 19.5%), repeating-radial-gradient(circle, #121212 0 1.5px, #1d1d1d 1.5px 3px)`,
          boxShadow: '0 4px 10px rgba(0,0,0,0.5)',
        }}
      />
      {/* Frente de la funda */}
      <div
        style={{
          position: 'absolute', inset: 0, background: item.color, color: tinta, borderRadius: 3, overflow: 'hidden',
          backfaceVisibility: 'hidden', boxShadow: '0 16px 26px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.12)',
          display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: 11, boxSizing: 'border-box', gap: 4,
        }}
      >
        {item.portada ? <Arte item={item} /> : (
          <>
            <span style={{ position: 'relative', fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 17, lineHeight: 1, textTransform: 'uppercase' }}>{item.titulo}</span>
            <span style={{ position: 'relative', fontFamily: 'var(--f-mono)', fontSize: 8, opacity: 0.85, textTransform: 'uppercase' }}>{item.autor}</span>
          </>
        )}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(255,255,255,0.18), transparent 40%, rgba(0,0,0,0.18))' }} />
        <motion.div style={{ position: 'absolute', inset: 0, background: '#0b0806', opacity: sombra }} />
      </div>
      {/* Reverso */}
      <div
        style={{
          position: 'absolute', inset: 0, borderRadius: 3, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)',
          background: `linear-gradient(135deg, ${matiz(item.color, -0.55)}, ${matiz(item.color, -0.75)})`,
        }}
      />
    </motion.button>
  );
}

// ---------- El disco ----------

function Vinilo({ item, vinilo, giro }: { item: Item; vinilo: MotionValue<number>; giro: MotionValue<number> }) {
  const z = useTransform(() => 4 + (1 - vinilo.get()) * 80);
  const opacity = useTransform(() => Math.min(1, vinilo.get() * 2.2));
  const escala = useTransform(() => 0.94 + vinilo.get() * 0.06);
  const caja = en(PX, PY, VR * 2, VR * 2);

  return (
    <motion.div style={{ ...caja, z, opacity, scale: escala, transformStyle: 'preserve-3d' }}>
      {/* Sombra del disco sobre el plato */}
      <div style={{ position: 'absolute', inset: -4, borderRadius: '50%', background: 'rgba(0,0,0,0.5)', filter: 'blur(5px)', transform: 'translateZ(-1px)' }} />
      {/* Disco que gira: surcos, una veta para que se note el giro y la etiqueta */}
      <motion.div
        style={{
          position: 'absolute', inset: 0, borderRadius: '50%', rotate: giro,
          background: 'repeating-radial-gradient(circle, #101010 0 1.4px, #1c1c1d 1.4px 2.8px)',
          boxShadow: 'inset 0 0 0 2px #0a0a0a',
        }}
      >
        <div
          style={{
            position: 'absolute', inset: 0, borderRadius: '50%',
            background: 'conic-gradient(from 0deg, rgba(255,255,255,0.05), transparent 12%, rgba(255,255,255,0.03) 30%, transparent 48%, rgba(255,255,255,0.06) 62%, transparent 80%)',
          }}
        />
        <div
          style={{
            position: 'absolute', left: '50%', top: '50%', width: 104, height: 104, marginLeft: -52, marginTop: -52, borderRadius: '50%',
            background: `radial-gradient(circle, #111 0 4px, ${item.color} 4.5px)`, color: item.tinta,
            display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background 0.8s ease',
          }}
        >
          {item.portada ? (
            // La etiqueta del disco lleva la portada, con el hoyo al centro
            <Arte item={item} style={{ borderRadius: '50%', WebkitMaskImage: 'radial-gradient(circle, transparent 0 4.5px, #000 5px)', maskImage: 'radial-gradient(circle, transparent 0 4.5px, #000 5px)' }} />
          ) : (
            <>
              <span style={{ position: 'absolute', top: 18, fontFamily: 'var(--f-titulo)', fontWeight: 700, fontSize: 10, textTransform: 'uppercase', maxWidth: 80, textAlign: 'center', lineHeight: 1 }}>
                {item.titulo}
              </span>
              <span style={{ position: 'absolute', bottom: 20, fontSize: 7, letterSpacing: 1 }}>33⅓</span>
            </>
          )}
        </div>
      </motion.div>
      {/* Reflejo fijo: no gira con el disco */}
      <div
        style={{
          position: 'absolute', inset: 0, borderRadius: '50%', pointerEvents: 'none', mixBlendMode: 'screen',
          background:
            'conic-gradient(from 20deg, transparent 0deg, rgba(255,255,255,0.16) 18deg, transparent 46deg, transparent 180deg, rgba(255,255,255,0.12) 200deg, transparent 228deg)',
          WebkitMaskImage: 'radial-gradient(circle, transparent 54px, #000 56px)',
          maskImage: 'radial-gradient(circle, transparent 54px, #000 56px)',
        }}
      />
    </motion.div>
  );
}

// ---------- El brazo ----------

function Brazo({ brazo, aguja }: { brazo: MotionValue<number>; aguja: MotionValue<number> }) {
  const altura = useTransform(() => 26 - aguja.get() * 9);
  // La sombra se acerca al brazo cuando la aguja baja
  const sombraX = useTransform(() => 16 - aguja.get() * 7);
  const sombraY = useTransform(() => 12 - aguja.get() * 5);
  const sombraOp = useTransform(() => 0.38 + aguja.get() * 0.17);

  const pivote: CSSProperties = { position: 'absolute', left: DW / 2 + AX, top: DH / 2 + AY, width: 0, height: 0, transformStyle: 'preserve-3d' };

  const forma = (sombra: boolean) => (
    <>
      {/* Tubo */}
      <div style={{ position: 'absolute', left: -4, top: -6, width: 8, height: AL - 22, borderRadius: 4, background: sombra ? '#000' : 'linear-gradient(90deg, #7d8186, #f1f2f3 45%, #9a9ea3)' }} />
      {/* Cápsula en la punta */}
      <div style={{ position: 'absolute', left: -11, top: AL - 34, width: 24, height: 40, borderRadius: 4, transform: 'rotate(18deg)', background: sombra ? '#000' : 'linear-gradient(90deg, #2b2c2e, #4a4c50)', boxShadow: sombra ? undefined : 'inset 0 0 0 1px rgba(255,255,255,0.15)' }} />
      {/* Contrapeso atrás */}
      <div style={{ position: 'absolute', left: -15, top: -64, width: 30, height: 38, borderRadius: 6, background: sombra ? '#000' : 'linear-gradient(90deg, #5b5f64, #d5d8db 45%, #6c7075)' }} />
    </>
  );

  return (
    <>
      {/* Sombra proyectada sobre el plato */}
      <motion.div style={{ ...pivote, x: sombraX, y: sombraY, z: 3, rotate: brazo }}>
        <motion.div style={{ position: 'absolute', inset: 0, opacity: sombraOp, filter: 'blur(4px)' }}>{forma(true)}</motion.div>
      </motion.div>
      {/* Brazo */}
      <motion.div style={{ ...pivote, z: altura, rotate: brazo }}>{forma(false)}</motion.div>
      {/* Tapa del pivote */}
      <div style={{ ...en(AX, AY, 30, 30), borderRadius: '50%', background: 'radial-gradient(circle at 40% 35%, #fafafa, #9a9ea3)', transform: 'translateZ(30px)', boxShadow: '0 0 0 1px rgba(0,0,0,0.25)' }} />
    </>
  );
}
