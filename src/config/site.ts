// Source unique de l'URL publique du site (canonical, sitemap, Open Graph).
// NEXT_PUBLIC_SITE_URL peut la surcharger au build ; sans elle, l'hôte de production.
// Attention : qurantracker (sans tiret) est l'hôte réel, quran-tracker ne résout pas.
const DEFAULT_SITE_URL = 'https://qurantracker.ghost-service.fr';

const fromEnv = (process.env.NEXT_PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');

export const SITE_URL = /^https:\/\/(?!localhost|127\.0\.0\.1)[^/\s]+$/i.test(fromEnv)
  ? fromEnv
  : DEFAULT_SITE_URL;
export const SITE_NAME = 'Quran Tracker';
export const SITE_TITLE = 'Quran Tracker — Suivi de lecture et de mémorisation du Coran';
export const SITE_DESCRIPTION =
  'Suivez votre lecture et votre mémorisation du Coran : révisions planifiées par juz, hizb et sourate, statut des révisions du jour et statistiques de progression.';
export const SITE_OG_IMAGE = '/og-image.png';
