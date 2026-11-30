import type { MetadataRoute } from 'next';

/** Para instalar la página como app (pantalla de inicio en el cel, botón Instalar en Chrome) */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Archivo·Sag0',
    short_name: 'Archivo',
    description: 'Archivo de reseñas de películas, series, libros, juegos, manga y música.',
    lang: 'es-MX',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#1E1A16',
    theme_color: '#1E1A16',
    categories: ['entertainment', 'books', 'music', 'social'],
    icons: [
      { src: '/icono-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Música', url: '/?seccion=vinyl' },
      { name: 'Películas', url: '/?seccion=movie' },
      { name: 'Libros', url: '/?seccion=book' },
      { name: 'Juegos', url: '/?seccion=game' },
    ],
  };
}
