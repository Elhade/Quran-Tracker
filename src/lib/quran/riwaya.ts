// Riwaya (reading tradition) and word identifiers — spec V4 § 3.2, § 9.2. Pure helpers, no React.

export type Riwaya = 'hafs' | 'warsh';
export const DEFAULT_RIWAYA: Riwaya = 'hafs';
export const RIWAYA_KEY = 'qt:riwaya';

/** An absent or unknown value is Hafs (old records predate the riwaya field). */
export const parseRiwaya = (raw: unknown): Riwaya => (raw === 'warsh' ? 'warsh' : DEFAULT_RIWAYA);

/** « riwaya:page »: marks, notes and bookmarks are indexed per riwaya, never mixed (page numbers differ). */
export const pageKey = (riwaya: Riwaya | undefined, page: number) => `${parseRiwaya(riwaya)}:${page}`;

/** Word identifier « surah:verse:position » (e.g. 2:255:7), specific to each riwaya. */
export const wordId = (surah: number, verse: number, position: number) => `${surah}:${verse}:${position}`;

export interface WordRef { surah: number; verse: number; position: number }

export function parseWordId(id: string): WordRef | null {
  const m = /^(\d{1,3}):(\d{1,3}):(\d{1,3})$/.exec(id);
  if (!m) return null;
  const [surah, verse, position] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (surah < 1 || surah > 114 || verse < 1 || position < 1) return null;
  return { surah, verse, position };
}
