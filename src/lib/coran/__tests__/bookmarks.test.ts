import { describe, it, expect } from 'vitest';
import { upsertBookmark, toggleFavoriteIn, isFavorite, cleanLabel, stoppedLabel, MAX_BOOKMARKS, type Bookmark } from '../bookmarks';

const at = (surah: number, page: number, n: number) => ({ surah, page, now: `2026-01-${String(n).padStart(2, '0')}T10:00:00.000Z` });

describe('bookmarks', () => {
  it('one per surah: the last stop replaces the previous one, label and ribbon are kept', () => {
    let l: Bookmark[] = upsertBookmark([], at(2, 10, 1));
    l = [{ ...l[0], label: 'Fin du juz', ribbon: 'or' }];
    l = upsertBookmark(l, at(2, 40, 2));
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ page: 40, label: 'Fin du juz', ribbon: 'or' });
  });
  it('keeps the 10 most recent, newest first', () => {
    let l: Bookmark[] = [];
    for (let s = 1; s <= 12; s++) l = upsertBookmark(l, at(s, s, s));
    expect(l).toHaveLength(MAX_BOOKMARKS);
    expect(l[0].surah).toBe(12);
    expect(l.some((b) => b.surah === 1)).toBe(false);
  });
  it('riwayas stay apart', () => {
    const l = upsertBookmark(upsertBookmark([], at(2, 5, 1)), { ...at(2, 7, 2), riwaya: 'warsh' });
    expect(l).toHaveLength(2);
  });
  it('favourites toggle', () => {
    const a = toggleFavoriteIn([], { surah: 18, now: 'x' });
    expect(isFavorite(a, undefined, 18)).toBe(true);
    expect(toggleFavoriteIn(a, { surah: 18, now: 'x' })).toEqual([]);
    expect(isFavorite(a, 'warsh', 18)).toBe(false);
  });
  it('labels are trimmed to 30 characters, empty = none', () => {
    expect(cleanLabel('   ')).toBeUndefined();
    expect(cleanLabel('x'.repeat(40))).toHaveLength(30);
  });
  it('stop label', () => {
    const now = new Date(2026, 0, 10, 18, 0);
    expect(stoppedLabel(new Date(2026, 0, 10, 15, 47).toISOString(), now)).toBe('Arrêté aujourd’hui · 15:47');
    expect(stoppedLabel(new Date(2026, 0, 9, 8, 5).toISOString(), now)).toBe('Arrêté hier · 08:05');
    expect(stoppedLabel(new Date(2026, 0, 2, 8, 5).toISOString(), now)).toBe('Arrêté le 02/01');
  });
});
