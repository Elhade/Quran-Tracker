import type { Level } from './schedule';

/**
 * Couleurs de niveau, en variables CSS : elles suivent le thème clair ou sombre (docs/design/v3/spec.md § 2.2).
 * `colBg` et `colBorder` sont les teintes des colonnes de niveau (fond à 45 %, bordure à 30 %).
 */
export const LEVEL_STYLE: Record<Level, { badgeBg: string; badgeText: string; dot: string; colBg: string; colBorder: string }> = {
  nouveau:       { badgeBg: 'rgb(var(--qt-lvl-new-bg))', badgeText: 'rgb(var(--qt-lvl-new-ink))', dot: 'rgb(var(--qt-lvl-new-dot))', colBg: 'rgb(var(--qt-lvl-new-bg) / 0.45)', colBorder: 'rgb(var(--qt-lvl-new-dot) / 0.3)' },
  intermediaire: { badgeBg: 'rgb(var(--qt-lvl-mid-bg))', badgeText: 'rgb(var(--qt-lvl-mid-ink))', dot: 'rgb(var(--qt-lvl-mid-dot))', colBg: 'rgb(var(--qt-lvl-mid-bg) / 0.45)', colBorder: 'rgb(var(--qt-lvl-mid-dot) / 0.3)' },
  ancien:        { badgeBg: 'rgb(var(--qt-lvl-old-bg))', badgeText: 'rgb(var(--qt-lvl-old-ink))', dot: 'rgb(var(--qt-lvl-old-dot))', colBg: 'rgb(var(--qt-lvl-old-bg) / 0.45)', colBorder: 'rgb(var(--qt-lvl-old-dot) / 0.3)' },
};
