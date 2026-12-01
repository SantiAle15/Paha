'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { animate, useMotionValue, useReducedMotion, type AnimationPlaybackControls, type MotionValue } from 'motion/react';
import { tic } from './sonido';

/** Spring de todos los giros: frena solo y se acomoda exacto en un elemento */
export const SPRING_GIRO = { type: 'spring', stiffness: 150, damping: 23, mass: 1 } as const;

interface Opciones {
  count: number;
  /** Índice activo (lo controla el padre) */
  index: number;
  onChange: (i: number) => void;
  /** Clic / Enter sobre el elemento activo */
  onOpen?: () => void;
  /** Sin uso por ahora: en el cel se cambia de sección con las pestañas de arriba (deslizar en vertical mueve la página) */
  onSeccion?: (dir: 1 | -1) => void;
  /** true si el aparato da la vuelta completa (del último se pasa al primero sin regresar) */
  loop?: boolean;
  /** false mientras hay un modal abierto */
  enabled?: boolean;
}

export interface Carrusel {
  /** Posición continua: 2.4 = entre el elemento 2 y el 3. Úsala con useTransform. */
  pos: MotionValue<number>;
  /** true en pantallas táctiles: se usa scroll nativo con snap */
  tactil: boolean;
  /** Ir a un elemento (por ejemplo, al hacer clic en uno lateral) */
  irA: (i: number) => void;
  /** Props para la capa de scroll táctil */
  scroll: {
    ref: (el: HTMLDivElement | null) => void;
    onScroll: () => void;
  };
}

const esCampo = (t: EventTarget | null) => {
  const tag = (t as HTMLElement | null)?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
};

export function useCarrusel({ count, index, onChange, onOpen, onSeccion, loop = false, enabled = true }: Opciones): Carrusel {
  const reducir = useReducedMotion();
  const pos = useMotionValue(index);
  const objetivo = useRef(index);
  const reportado = useRef(index);
  const control = useRef<AnimationPlaybackControls | null>(null);
  const scrollEl = useRef<HTMLDivElement | null>(null);
  const [tactil, setTactil] = useState(false);

  // Siempre las versiones más nuevas, sin volver a registrar listeners
  const cb = useRef({ onChange, onOpen, onSeccion, count, loop, reducir, tactil });
  cb.current = { onChange, onOpen, onSeccion, count, loop, reducir, tactil };

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const actualizar = () => setTactil(mq.matches);
    actualizar();
    mq.addEventListener('change', actualizar);
    return () => mq.removeEventListener('change', actualizar);
  }, []);

  const envolver = (v: number) => {
    const n = cb.current.count;
    return ((v % n) + n) % n;
  };

  const reportar = (i: number) => {
    if (i === reportado.current) return;
    reportado.current = i;
    cb.current.onChange(i);
  };

  /** Mueve la posición al objetivo con spring (o de golpe si se pidió menos movimiento) */
  const mover = useCallback((t: number) => {
    objetivo.current = t;
    control.current?.stop();
    const el = scrollEl.current;
    if (cb.current.tactil && el) {
      el.scrollTo({ left: t * el.clientWidth, behavior: cb.current.reducir ? 'auto' : 'smooth' });
      return;
    }
    if (cb.current.reducir) pos.jump(t);
    else control.current = animate(pos, t, SPRING_GIRO);
  }, [pos]);

  /** Objetivo más cercano para llegar al índice i (en loop, por el camino corto) */
  const destino = (i: number) => {
    if (!cb.current.loop) return i;
    const n = cb.current.count;
    const actual = objetivo.current;
    let d = (((i - envolver(actual)) % n) + n) % n;
    if (d > n / 2) d -= n;
    return actual + d;
  };

  const paso = (dir: 1 | -1) => {
    const n = cb.current.count;
    if (n < 2) return;
    let t = objetivo.current + dir;
    if (!cb.current.loop) {
      if (t < 0) t = n - 1;
      else if (t > n - 1) t = 0;
    }
    mover(t);
    reportar(envolver(t));
  };

  const irA = (i: number) => {
    mover(destino(i));
    reportar(i);
  };

  // El padre cambió el índice (clic en el estante, cambio de sección…)
  useEffect(() => {
    if (index === reportado.current) return;
    reportado.current = index;
    mover(destino(index));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, mover]);

  // Si cambia el número de elementos, no quedarse fuera de rango
  useEffect(() => {
    if (!loop && objetivo.current > count - 1) mover(Math.max(0, count - 1));
  }, [count, loop, mover]);

  // Un clic mecánico por cada elemento que pasa
  useEffect(() => {
    let ultimo = Math.round(pos.get());
    return pos.on('change', (v) => {
      const k = Math.round(v);
      if (k !== ultimo) {
        ultimo = k;
        tic();
      }
    });
  }, [pos]);

  // Teclado: ← → giran; dejarla presionada acelera; Enter abre
  useEffect(() => {
    if (!enabled) return;
    let dir: 0 | 1 | -1 = 0;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    let intervalo = 0;

    const repetir = () => {
      if (!dir) return;
      paso(dir);
      intervalo = Math.max(55, intervalo * 0.8);
      reloj = setTimeout(repetir, intervalo);
    };

    const bajar = (e: KeyboardEvent) => {
      if (esCampo(e.target)) return;
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' || tag === 'A') return; // ese botón ya hace lo suyo
        e.preventDefault();
        if (!e.repeat) cb.current.onOpen?.();
        return;
      }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      if (e.repeat) return; // la repetición la controlamos nosotros, con aceleración
      const d = e.key === 'ArrowRight' ? 1 : -1;
      clearTimeout(reloj);
      dir = d;
      paso(d);
      intervalo = 240;
      reloj = setTimeout(repetir, 360);
    };

    const soltar = (e: KeyboardEvent) => {
      if ((e.key === 'ArrowRight' && dir === 1) || (e.key === 'ArrowLeft' && dir === -1)) {
        clearTimeout(reloj);
        dir = 0; // el spring frena y se acomoda en el último objetivo
      }
    };
    const parar = () => { clearTimeout(reloj); dir = 0; };

    window.addEventListener('keydown', bajar);
    window.addEventListener('keyup', soltar);
    window.addEventListener('blur', parar);
    return () => {
      parar();
      window.removeEventListener('keydown', bajar);
      window.removeEventListener('keyup', soltar);
      window.removeEventListener('blur', parar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  // ---------- Táctil: scroll nativo con snap ----------
  const ref = useCallback((el: HTMLDivElement | null) => {
    scrollEl.current = el;
    if (el) {
      // Al montar, colocar el scroll en el elemento activo sin animación
      const i = envolver(Math.round(objetivo.current));
      objetivo.current = i;
      pos.jump(i);
      el.scrollLeft = i * el.clientWidth;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos]);

  const onScroll = () => {
    const el = scrollEl.current;
    if (!el || !el.clientWidth) return;
    const v = el.scrollLeft / el.clientWidth;
    pos.set(v);
    const i = Math.max(0, Math.min(cb.current.count - 1, Math.round(v)));
    objetivo.current = i;
    reportar(i);
  };

  return { pos, tactil, irA, scroll: { ref, onScroll } };
}

/**
 * Lugares de un aro con tamaño fijo. Si hay más elementos que lugares, solo se pintan los
 * `lugares` más cercanos a la posición actual (los de atrás se van cambiando al girar), así el
 * aro no crece con cada reseña nueva. `j` es la posición en el aro (sin envolver, va con `pos`)
 * e `i` el elemento que va ahí (puede ser >= n si sobran lugares).
 */
export function useLugares(pos: MotionValue<number>, n: number, lugares: number): { j: number; i: number }[] {
  const ventana = n > lugares;
  const [centro, setCentro] = useState(() => Math.round(pos.get()));
  useEffect(() => {
    if (!ventana) return;
    setCentro(Math.round(pos.get()));
    return pos.on('change', (v) => setCentro(Math.round(v)));
  }, [pos, ventana]);
  if (!ventana) return Array.from({ length: lugares }, (_, k) => ({ j: k, i: k }));
  const desde = centro - Math.floor((lugares - 1) / 2);
  return Array.from({ length: lugares }, (_, k) => {
    const j = desde + k;
    return { j, i: ((j % n) + n) % n };
  });
}
