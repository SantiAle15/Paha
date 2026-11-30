import type { Metadata } from 'next';
import { Archivo_Narrow, Caveat, Courier_Prime, Inter, Space_Mono } from 'next/font/google';
import './globals.css';

const archivo = Archivo_Narrow({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-archivo' });
const mono = Space_Mono({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-mono' });
const inter = Inter({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-inter' });
/** Fichero de libros: máquina de escribir y tinta a mano */
const maquina = Courier_Prime({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-maquina' });
const mano = Caveat({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-mano' });

export const metadata: Metadata = {
  title: 'Estante de reseñas',
  description: 'Mi archivo personal de películas, series, libros, juegos, manga y música.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${archivo.variable} ${mono.variable} ${inter.variable} ${maquina.variable} ${mano.variable}`}>
      <body>{children}</body>
    </html>
  );
}
