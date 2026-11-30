import type { Metadata, Viewport } from 'next';
import { Archivo_Narrow, Caveat, Courier_Prime, Inter, Space_Mono } from 'next/font/google';
import './globals.css';
import RegistrarApp from '@/components/RegistrarApp';

const archivo = Archivo_Narrow({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-archivo' });
const mono = Space_Mono({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-mono' });
const inter = Inter({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-inter' });
/** Fichero de libros: máquina de escribir y tinta a mano */
const maquina = Courier_Prime({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-maquina' });
const mano = Caveat({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-mano' });

export const metadata: Metadata = {
  title: 'Archivo·Sag0',
  description: 'Archivo de reseñas de películas, series, libros, juegos, manga y música.',
  applicationName: 'Archivo·Sag0',
  icons: {
    icon: [{ url: '/icono.svg', type: 'image/svg+xml' }, { url: '/favicon-48.png', sizes: '48x48', type: 'image/png' }],
    apple: '/apple-touch-icon.png',
  },
  // iPhone: al agregarla a la pantalla de inicio abre a pantalla completa
  appleWebApp: { capable: true, title: 'Archivo', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  themeColor: '#1E1A16',
  colorScheme: 'dark',
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${archivo.variable} ${mono.variable} ${inter.variable} ${maquina.variable} ${mano.variable}`}>
      <body>
        {children}
        <RegistrarApp />
      </body>
    </html>
  );
}
