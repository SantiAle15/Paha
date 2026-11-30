'use client';

/**
 * Clics mecánicos al girar los aparatos. Apagado por defecto;
 * la preferencia se recuerda en este navegador.
 */

const CLAVE = 'archivo-sonido';
let activo = false;
let ctx: AudioContext | null = null;
let ruido: AudioBuffer | null = null;
let ultimo = 0;

export function leerPreferenciaSonido(): boolean {
  try {
    activo = localStorage.getItem(CLAVE) === '1';
  } catch {
    activo = false;
  }
  return activo;
}

export function guardarPreferenciaSonido(v: boolean) {
  activo = v;
  try {
    localStorage.setItem(CLAVE, v ? '1' : '0');
  } catch {
    /* sin almacenamiento: solo dura esta visita */
  }
  if (v) asegurarContexto();
}

function asegurarContexto() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    ctx = new AudioContext();
    // 20 ms de ruido que se apaga rápido: suena a "tic" de plástico
    const largo = Math.floor(ctx.sampleRate * 0.02);
    ruido = ctx.createBuffer(1, largo, ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < largo; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / largo, 6);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Un clic por cada elemento que pasa. Se limita para que un giro rápido no sature. */
export function tic() {
  if (!activo) return;
  const c = asegurarContexto();
  if (!c || !ruido) return;
  const ahora = performance.now();
  if (ahora - ultimo < 28) return;
  ultimo = ahora;
  const src = c.createBufferSource();
  src.buffer = ruido;
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const filtro = c.createBiquadFilter();
  filtro.type = 'bandpass';
  filtro.frequency.value = 2400;
  filtro.Q.value = 1.4;
  const vol = c.createGain();
  vol.gain.value = 0.09;
  src.connect(filtro).connect(vol).connect(c.destination);
  src.start();
}
