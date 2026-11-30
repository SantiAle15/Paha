'use client';

/** Las portadas externas pasan por nuestro servidor (colores legibles en canvas y sin hotlinking) */
export function srcPortada(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) return url;
  return `/api/portada?url=${encodeURIComponent(url)}`;
}

function cargar(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => ok(img);
    img.onerror = () => mal(new Error('No se pudo cargar la imagen'));
    img.src = src;
  });
}

const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

/**
 * Color dominante de una portada (para el fondo, las luces y el lomo) y si el texto encima va claro u oscuro.
 * Agrupa los píxeles por tono y prefiere los colores con más saturación, para que no gane siempre el gris.
 */
export async function colorDePortada(src: string): Promise<{ color: string; tinta: string } | null> {
  try {
    const img = await cargar(src);
    const t = 32;
    const c = document.createElement('canvas');
    c.width = t; c.height = t;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, t, t);
    const { data } = ctx.getImageData(0, 0, t, t);
    const cubetas = new Map<number, { r: number; g: number; b: number; peso: number }>();
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      const luz = max / 255;
      // Ni casi negro ni casi blanco
      if (luz < 0.12 || (sat < 0.08 && luz > 0.92)) continue;
      const clave = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
      const peso = 0.25 + sat * 1.5;
      const cub = cubetas.get(clave) ?? { r: 0, g: 0, b: 0, peso: 0 };
      cub.r += r * peso; cub.g += g * peso; cub.b += b * peso; cub.peso += peso;
      cubetas.set(clave, cub);
    }
    let mejor: { r: number; g: number; b: number; peso: number } | null = null;
    for (const cub of cubetas.values()) if (!mejor || cub.peso > mejor.peso) mejor = cub;
    if (!mejor) return { color: '#3A3A3A', tinta: '#FFFFFF' };
    const r = mejor.r / mejor.peso, g = mejor.g / mejor.peso, b = mejor.b / mejor.peso;
    const luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return { color: hex(r, g, b), tinta: luminancia > 0.62 ? '#1A1410' : '#FFFFFF' };
  } catch {
    return null;
  }
}

/** Reduce una foto subida (máx. 900 px, JPEG) para que pese poco */
export async function reducirFoto(archivo: File, max = 900): Promise<Blob> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await cargar(url);
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo leer la foto'))), 'image/jpeg', 0.86));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function blobADataUrl(b: Blob): Promise<string> {
  return new Promise((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(String(lector.result));
    lector.onerror = () => mal(lector.error);
    lector.readAsDataURL(b);
  });
}
