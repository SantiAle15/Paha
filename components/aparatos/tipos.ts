import type { Item } from '@/lib/items';

/** Lo que reciben todos los aparatos (Tocadiscos, Proyector, Tele, Fichero, Exhibidor, Vitrina) */
export interface PropsAparato {
  /** Elementos de la sección, en el mismo orden que el estante */
  items: Item[];
  /** Índice del elemento al frente */
  index: number;
  onChange: (i: number) => void;
  /** Se hizo la acción especial sobre el elemento activo */
  onOpen?: (i: number) => void;
  /** Deslizar arriba/abajo en el cel */
  onSeccion?: (dir: 1 | -1) => void;
  /** Golpe fuerte de graves (para el flash del fondo), 0 a 1 */
  onGolpe?: (fuerza: number) => void;
  /** false mientras hay un modal abierto: el aparato no escucha el teclado */
  activo?: boolean;
}
