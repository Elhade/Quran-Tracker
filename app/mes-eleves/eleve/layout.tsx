import type { Metadata } from 'next';
import { noIndexMetadata } from '@/lib/seo';

export const metadata: Metadata = noIndexMetadata('Fiche élève', '/mes-eleves/eleve/');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
