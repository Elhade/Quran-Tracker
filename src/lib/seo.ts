import type { Metadata } from 'next';
import { SITE_NAME, SITE_OG_IMAGE } from '@/config/site';

// Pages de l'application (suivi, compte) : jamais indexées. Le canonical pointe sur la page
// elle-même pour ne pas hériter de celui de l'accueil posé dans le layout racine.
export function noIndexMetadata(title: string, path: string): Metadata {
  const fullTitle = `${title} | ${SITE_NAME}`;
  return {
    title: fullTitle,
    robots: { index: false, follow: false },
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      locale: 'fr_FR',
      siteName: SITE_NAME,
      title: fullTitle,
      url: path,
      images: [{ url: SITE_OG_IMAGE }],
    },
  };
}
