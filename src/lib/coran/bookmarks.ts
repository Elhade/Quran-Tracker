// Bookmarks (automatic, one per surah, the 10 most recent) and favourite surahs — spec V4 § 5. Pure rules.
import { DEFAULT_RIWAYA, type Riwaya } from '@/lib/quran/riwaya';

export const RIBBONS = ['sarcelle', 'rouge', 'ardoise', 'vert', 'or', 'prune'] as const;
export type Ribbon = (typeof RIBBONS)[number];
export const MAX_BOOKMARKS = 10;
export const MAX_LABEL = 30;

export interface Bookmark { id: string; riwaya: Riwaya; surah: number; page: number; label?: string; ribbon: Ribbon; updatedAt: string }
export interface FavoriteSurah { id: string; riwaya: Riwaya; surah: number; label?: string; createdAt: string }

/** Where the reader stopped in a surah: replaces the previous stop of the same surah (keeping its label and ribbon), newest first, 10 at most. */
export function upsertBookmark(list: Bookmark[], at: { riwaya?: Riwaya; surah: number; page: number; now: string }): Bookmark[] {
  const riwaya = at.riwaya ?? DEFAULT_RIWAYA;
  const old = list.find((b) => b.riwaya === riwaya && b.surah === at.surah);
  const next: Bookmark = {
    id: old?.id ?? `${riwaya}-${at.surah}`,
    riwaya, surah: at.surah, page: at.page,
    label: old?.label,
    ribbon: old?.ribbon ?? RIBBONS[at.surah % RIBBONS.length],
    updatedAt: at.now,
  };
  return [next, ...list.filter((b) => b !== old)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, MAX_BOOKMARKS);
}

export const cleanLabel = (s: string): string | undefined => s.trim().slice(0, MAX_LABEL) || undefined;

export const isFavorite = (list: FavoriteSurah[], riwaya: Riwaya | undefined, surah: number) =>
  list.some((f) => f.riwaya === (riwaya ?? DEFAULT_RIWAYA) && f.surah === surah);

/** Add the surah to the favourites, or remove it if it is already there. */
export function toggleFavoriteIn(list: FavoriteSurah[], at: { riwaya?: Riwaya; surah: number; now: string }): FavoriteSurah[] {
  const riwaya = at.riwaya ?? DEFAULT_RIWAYA;
  if (isFavorite(list, riwaya, at.surah)) return list.filter((f) => !(f.riwaya === riwaya && f.surah === at.surah));
  return [...list, { id: `${riwaya}-${at.surah}`, riwaya, surah: at.surah, createdAt: at.now }];
}

/** « Arrêté aujourd'hui · 15:47 » / « Arrêté hier » / « Arrêté le 12/03 ». */
export function stoppedLabel(iso: string, now: Date): string {
  const d = new Date(iso);
  const day = (x: Date) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (day(d) === day(now)) return `Arrêté aujourd’hui · ${hm}`;
  const y = new Date(now); y.setDate(y.getDate() - 1);
  if (day(d) === day(y)) return `Arrêté hier · ${hm}`;
  return `Arrêté le ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}
