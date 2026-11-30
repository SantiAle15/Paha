'use client';

import { useEffect } from 'react';

/** Registra el service worker (solo en producción: en `npm run dev` estorbaría al recargar) */
export default function RegistrarApp() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  }, []);
  return null;
}
