'use client';

import type { CSSProperties } from 'react';
import type { Item } from '@/lib/items';
import { srcPortada } from '@/lib/imagen';

/**
 * La portada real de un elemento, encima del bloque de color.
 * Si no tiene portada no dibuja nada y se queda el bloque de color con el título.
 */
export function Arte({ item, ajuste = 'cover', style }: { item: Item; ajuste?: 'cover' | 'contain'; style?: CSSProperties }) {
  const src = srcPortada(item.portada);
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      aria-hidden
      draggable={false}
      decoding="async"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: ajuste, pointerEvents: 'none', ...style }}
    />
  );
}

/**
 * Para pantallas anchas (proyector, tele): el póster completo al centro
 * y la misma imagen desenfocada llenando los lados.
 */
export function ArteAncho({ item }: { item: Item }) {
  const src = srcPortada(item.portada);
  if (!src) return null;
  return (
    <div aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      <img src={src} alt="" draggable={false} decoding="async" style={{ position: 'absolute', inset: '-10%', width: '120%', height: '120%', objectFit: 'cover', filter: 'blur(22px) brightness(0.6) saturate(1.2)' }} />
      <img src={src} alt="" draggable={false} decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} />
    </div>
  );
}

export const tienePortada = (item: Item) => Boolean(item.portada);
