import { CONSOLAS, ORDEN, TIPOS } from './catalogo';
import type { ConsolaId, Resena, Tipo } from './tipos';

/** Una reseña con todo lo que hace falta para dibujarla (lomo, caja, portada) */
export interface Item extends Resena {
  consolaId: ConsolaId | null;
  w: number;
  h: number;
  band: string | null;
  bb?: string;
  bi?: string;
  plastic: string | null;
  ow: number;
  oh: number;
}

export function prepararItems(lista: Resena[], consolas: Record<string, ConsolaId>): Item[] {
  const contador: Partial<Record<Tipo, number>> = {};
  return lista.map((x) => {
    const indice = contador[x.tipo] ?? 0;
    contador[x.tipo] = indice + 1;
    if (x.tipo === 'game') {
      const cid = consolas[x.id] || x.consola || 'ps5';
      const cs = CONSOLAS[cid];
      return { ...x, consolaId: cid, w: cs.w, h: cs.h, band: cs.band || null, bb: cs.bb, bi: cs.bi, plastic: cs.plastic, ow: cs.ow, oh: cs.oh };
    }
    const k = TIPOS[x.tipo];
    return {
      ...x,
      consolaId: null,
      w: x.lomoAncho ?? k.w,
      h: x.lomoAlto ?? k.h,
      band: k.band ? (x.tipo === 'manga' ? `VOL ${indice + 1}` : k.band) : null,
      bb: k.bb,
      bi: k.bi,
      plastic: null,
      ow: k.ow,
      oh: k.oh,
    };
  });
}

const porAnio = (lista: Item[]) =>
  lista.slice().sort((a, b) => a.anioArchivo - b.anioArchivo || a.titulo.localeCompare(b.titulo, 'es'));

/** Un arreglo por estante, en el mismo orden que ORDEN */
export function agruparEstantes(items: Item[]): Item[][] {
  return ORDEN.map((t) => porAnio(t === 'all' ? items : items.filter((x) => x.tipo === t)));
}

/** Texto para lectores de pantalla: "Manga: Chainsaw Man, en progreso, cap. 97" */
export function anunciar(x: Item): string {
  const kind = x.consolaId ? `Juego de ${CONSOLAS[x.consolaId].name}` : TIPOS[x.tipo].kind;
  return [`${kind}: ${x.titulo}`, x.estado.toLowerCase(), x.cap].filter(Boolean).join(', ');
}

/** Aclara (amt > 0) u oscurece (amt < 0) un color hex */
export function matiz(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

/** Color complementario (gira el tono 180°, conserva saturación y luz) */
export function complementario(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  h = (h * 60 + 180 + 360) % 360;
  // Que las luces siempre se vean: mínimo de saturación y luz
  return `hsl(${Math.round(h)} ${Math.round(Math.max(s, 0.45) * 100)}% ${Math.round(Math.min(Math.max(l, 0.5), 0.68) * 100)}%)`;
}
