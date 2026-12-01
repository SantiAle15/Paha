import type { Metadata } from 'next';
import Cuenta from '@/components/Cuenta';

export const metadata: Metadata = { title: 'Cuenta · Paha' };

export default function PaginaCuenta() {
  return <Cuenta />;
}
