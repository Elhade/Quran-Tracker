import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/config/site';

export const dynamic = 'force-static';

// Seule l'accueil est indexable. Les pages de suivi et de compte portent un noindex ;
// elles ne sont pas bloquées ici pour que Google puisse le lire.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
