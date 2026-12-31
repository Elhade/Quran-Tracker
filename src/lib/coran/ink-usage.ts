// Ink modes (spec V4 § 3.1): free colours, or colours tied to a use. Pure rules, no React.
import type { MarkColor } from '@/store/useMarksStore';

export type InkMode = 'libre' | 'usage';
export type InkUsage = 'oublie' | 'prononciation' | 'harakat' | 'tajwid';
export type UsageMap = Record<InkUsage, MarkColor>;

export const INK_USAGES: { key: InkUsage; label: string; short: string; counts: boolean }[] = [
  { key: 'oublie', label: 'Mot oublié', short: 'Oublié', counts: true },
  { key: 'prononciation', label: 'Prononciation', short: 'Prononc.', counts: true },
  { key: 'harakat', label: 'Harakat', short: 'Harakat', counts: true },
  { key: 'tajwid', label: 'Tajwid', short: 'Tajwid', counts: false },
];

export const DEFAULT_USAGE: UsageMap = { oublie: 'rouge', prononciation: 'orange', harakat: 'jaune', tajwid: 'violet' };
export const DEFAULT_MODE: InkMode = 'libre';
/** Free mode: the five colours chosen by the user in the palette (spec V4 § 3.1). */
export const FREE_SLOTS = 5;
export const DEFAULT_FREE: MarkColor[] = ['rouge', 'orange', 'vert', 'bleu', 'violet'];

/** Use of a colour in usage mode; undefined = « sans catégorie » (green, blue, ink by default). */
export function usageOf(color: MarkColor, map: UsageMap): InkUsage | undefined {
  return INK_USAGES.find((u) => map[u.key] === color)?.key;
}

/** Colours offered by the pen: the four uses in usage mode, the five free colours in free mode. */
export function paletteFor(mode: InkMode, map: UsageMap, free: MarkColor[]): { color: MarkColor; label?: string }[] {
  return mode === 'usage' ? INK_USAGES.map((u) => ({ color: map[u.key], label: u.short })) : free.map((color) => ({ color }));
}

/**
 * Does a mark of this colour count as an error (spec § 3.8, H2)? Free mode: all of them. Usage mode: forgotten / pronunciation / harakat count,
 * tajwid counts only if `tajwidCounts`, colours with no use do not.
 */
export function countsAsFault(color: MarkColor, mode: InkMode, map: UsageMap, tajwidCounts = false): boolean {
  if (mode === 'libre') return true;
  const u = usageOf(color, map);
  if (!u) return false;
  return u === 'tajwid' ? tajwidCounts : true;
}

/** Uses sharing one colour (warning shown when choosing colours). */
export function duplicateUses(map: UsageMap): InkUsage[] {
  return INK_USAGES.map((u) => u.key).filter((k) => INK_USAGES.some((o) => o.key !== k && map[o.key] === map[k]));
}

export const parseMode = (raw: unknown): InkMode => (raw === 'usage' ? 'usage' : DEFAULT_MODE);
