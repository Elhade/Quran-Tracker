import type { Metadata } from 'next';
import { noIndexMetadata } from '@/lib/seo';

export const metadata: Metadata = noIndexMetadata('Mes sourates', '/sourates/');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
