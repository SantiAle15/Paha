'use client';

import { useSesion } from '@/lib/sesion';
import { hayBaseDeDatos } from '@/lib/supabase';

type Pestana = 'estante' | 'buscar' | 'cuenta';

interface Props {
  actual: Pestana;
  /** En mi archivo: abre el formulario ahí mismo */
  onAgregar?: () => void;
  /** Abre la cuenta en una ventana en vez de ir a /cuenta */
  onCuenta?: () => void;
}

const trazo = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const ICONOS: Record<Pestana | 'agregar', React.ReactNode> = {
  estante: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...trazo}>
      <path d="M3 20 H21 M5 20 V6 H8 V20 M9.5 20 V4 H12.5 V20 M14 20 L16.6 7.5 L19.5 8.1 L17 20" />
    </svg>
  ),
  buscar: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...trazo}>
      <circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 L20.5 20.5" />
    </svg>
  ),
  agregar: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...trazo} strokeWidth={2.4}>
      <path d="M12 5 V19 M5 12 H19" />
    </svg>
  ),
  cuenta: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...trazo}>
      <circle cx="12" cy="8.5" r="4" /><path d="M4.5 20.5 C5.5 16.5 8.5 14.5 12 14.5 C15.5 14.5 18.5 16.5 19.5 20.5" />
    </svg>
  ),
};

/** Pestañas fijas abajo, solo en el cel: estante, buscar archivos, agregar y cuenta */
export default function BarraMovil({ actual, onAgregar, onCuenta }: Props) {
  const sesion = useSesion();
  if (!hayBaseDeDatos) return null;
  const yo = sesion.perfil?.usuario;

  const pestana = (id: Pestana, etiqueta: string, href: string, onClick?: () => void) => {
    const contenido = <>{ICONOS[id]}<span className="solo-lector">{etiqueta}</span></>;
    const props = {
      className: 'barra-movil-boton',
      'aria-label': etiqueta,
      'aria-current': actual === id ? ('page' as const) : undefined,
    };
    return onClick
      ? <button type="button" onClick={onClick} {...props}>{contenido}</button>
      : <a href={href} {...props}>{contenido}</a>;
  };

  // Agregar: en mi archivo abre el formulario; si no, me lleva a mi archivo (o a entrar)
  const agregarHref = yo ? `/@${yo}?agregar=1` : '/cuenta';
  const agregar = onAgregar
    ? <button type="button" onClick={onAgregar} className="barra-movil-boton barra-movil-agregar" aria-label="Agregar reseña">{ICONOS.agregar}</button>
    : <a href={agregarHref} className="barra-movil-boton barra-movil-agregar" aria-label="Agregar reseña">{ICONOS.agregar}</a>;

  return (
    <>
      <div className="barra-movil-espacio" aria-hidden="true" />
      <nav aria-label="Secciones" className="barra-movil">
        {pestana('estante', yo ? 'Mi archivo' : 'Estante', yo ? `/@${yo}` : '/')}
        {pestana('buscar', 'Buscar archivos', '/archivos')}
        {agregar}
        {pestana('cuenta', yo ? `Cuenta @${yo}` : 'Entrar', '/cuenta', onCuenta)}
      </nav>
    </>
  );
}
