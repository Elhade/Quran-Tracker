// Mastery of a page in percent (spec V4 § 3.8, decision Q9): only the share of marked words counts.
import { LAYOUT } from '@/data/quran/layout';
import { versesOnPage } from '@/data/quran/quran-structure';

export type MasteryLevel = 'tres-bien' | 'bien' | 'renforcer' | 'difficile';

/** Lower bounds, in %, of each level. One constant, to be re-tuned after a few weeks of use. */
export const MASTERY_STEPS = { 'tres-bien': 90, bien: 80, renforcer: 70 } as const;

export const masteryLevel = (percent: number): MasteryLevel =>
  percent >= MASTERY_STEPS['tres-bien'] ? 'tres-bien' : percent >= MASTERY_STEPS.bien ? 'bien' : percent >= MASTERY_STEPS.renforcer ? 'renforcer' : 'difficile';

export const MASTERY_LABEL: Record<MasteryLevel, string> = { 'tres-bien': 'très bien', bien: 'bien', renforcer: 'à renforcer', difficile: 'difficile' };

/** Words of a page without the verse-end medals (the pages of the Madina mushaf end on a verse end: one medal per verse starting on the page). */
export function wordsOnPage(page: number): number {
  const rows = LAYOUT[page]?.[0];
  if (!rows) return 0;
  return rows.reduce((n, r) => n + (r > 0 ? r : 0), 0) - versesOnPage(page);
}

export interface PageMastery { percent: number; faults: number; words: number; level: MasteryLevel }

/** Mastery from the distinct marked words: 100 − faults / words × 100. */
export function masteryOfPage(faultWords: number, words: number): PageMastery {
  const faults = Math.min(faultWords, words);
  const percent = words > 0 ? Math.round(100 - (faults / words) * 100) : 100;
  return { percent, faults, words, level: masteryLevel(percent) };
}
