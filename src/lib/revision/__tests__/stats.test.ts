import { describe, expect, it } from 'vitest';
import { recoveredPages, coverage, dailySeries, entryStats, latestRatings, masteryOf, pagesByDay, ratingSummary, surahStats } from '@/lib/revision/stats';
import type { RevisionItem } from '@/lib/revision/schedule';

const item = (over: Partial<RevisionItem>): RevisionItem => ({
  id: 'a', surahNumber: 1, level: 'nouveau', split: 'sourate', history: [], due: '2026-01-10', createdAt: '2026-01-01', ...over,
});

describe('stats', () => {
  it('counts the pages revised each day without double counting shared pages', () => {
    const a = item({ id: 'a', split: 'page', from: 10, to: 12, history: ['2026-01-05'] });
    const b = item({ id: 'b', split: 'page', from: 12, to: 13, history: ['2026-01-05', '2026-01-06'] });
    const m = pagesByDay([a, b]);
    expect(m.get('2026-01-05')!.size).toBe(4);
    expect(m.get('2026-01-06')!.size).toBe(2);
  });

  it('builds a daily series ending today', () => {
    const a = item({ split: 'page', from: 1, to: 5, history: ['2026-01-10'] });
    const s = dailySeries([a], '2026-01-10', 3);
    expect(s.map((p) => p.date)).toEqual(['2026-01-08', '2026-01-09', '2026-01-10']);
    expect(s.map((p) => p.pages)).toEqual([0, 0, 5]);
  });

  it('keeps the latest rating of a page', () => {
    const r = latestRatings({ '2026-01-01': { 5: 'difficile' }, '2026-01-03': { 5: 'facile', 6: 'ok' } });
    expect(r.get(5)?.rating).toBe('facile');
    expect(r.get(6)?.rating).toBe('ok');
  });

  it('measures coverage', () => {
    const c = coverage([item({ split: 'page', from: 1, to: 60 }), item({ id: 'b', surahNumber: 2, split: 'page', from: 30, to: 70 })]);
    expect(c.pages).toBe(70);
    expect(c.surahs).toBe(2);
  });

  it('ranks surahs with difficult pages and lateness higher', () => {
    const hard = item({ id: 'h', surahNumber: 2, split: 'page', from: 10, to: 12, history: ['2026-01-01'], due: '2026-01-05' });
    const easy = item({ id: 'e', surahNumber: 3, split: 'page', from: 50, to: 52, history: ['2026-01-09'], due: '2026-01-20' });
    const stats = surahStats([hard, easy], { '2026-01-01': { 10: 'difficile', 11: 'difficile', 50: 'facile' } }, '2026-01-10');
    const h = stats.find((s) => s.surahNumber === 2)!;
    const e = stats.find((s) => s.surahNumber === 3)!;
    expect(h.difficile).toEqual([10, 11]);
    expect(h.late).toBe(5);
    expect(h.unrated).toBe(1);
    expect(h.score).toBeGreaterThan(e.score);
    expect(e.facile).toBe(1);
  });

  it('classes surahs by mastery', () => {
    const mk = (id: string, n: number, from: number, to: number, due: string) =>
      item({ id, surahNumber: n, split: 'page', from, to, history: ['2026-01-09'], due });
    const items = [mk('a', 2, 10, 11, '2026-01-20'), mk('b', 3, 50, 51, '2026-01-20'), mk('c', 4, 80, 81, '2026-01-20'), mk('d', 5, 90, 91, '2026-01-05')];
    const log = {
      '2026-01-05': { 50: 'facile', 51: 'facile', 90: 'facile', 91: 'facile' },
      '2026-01-09': { 10: 'difficile', 11: 'facile', 50: 'facile', 51: 'facile', 80: 'ok', 81: 'facile', 90: 'facile', 91: 'facile' },
    } as const;
    const by = Object.fromEntries(surahStats(items, log, '2026-01-10').map((s) => [s.surahNumber, masteryOf(s)]));
    expect(by).toEqual({ 2: 'retravailler', 3: 'solide', 4: 'consolider', 5: 'retravailler' });
  });

  it('keeps two halves of the same surah as two entries, classed on their own', () => {
    const h1 = item({ id: 'h1', surahNumber: 2, split: 'moitie', part: 1, level: 'ancien', history: ['2026-01-09'], due: '2026-01-20' });
    const h2 = item({ id: 'h2', surahNumber: 2, split: 'moitie', part: 2, level: 'nouveau', history: ['2026-01-09'], due: '2026-01-20' });
    const log = { '2026-01-09': { 5: 'difficile' } as const };
    expect(surahStats([h1, h2], log, '2026-01-10')).toHaveLength(1);
    const entries = entryStats([h1, h2], log, '2026-01-10');
    expect(entries).toHaveLength(2);
    const first = entries.find((e) => e.items[0].id === 'h1')!;
    const second = entries.find((e) => e.items[0].id === 'h2')!;
    expect(masteryOf(first)).toBe('retravailler');
    expect(masteryOf(second)).toBe('consolider');
  });

  it('summarises the latest rating of every tracked page only', () => {
    const a = item({ split: 'page', from: 10, to: 14 });
    const log = { '2026-01-01': { 10: 'difficile', 11: 'difficile', 12: 'ok', 300: 'difficile' }, '2026-01-05': { 11: 'facile' } } as const;
    const r = ratingSummary([a], log);
    expect(r).toEqual({ total: 5, difficile: [10], ok: 1, facile: 1, unrated: 2 });
  });

  it('needs two easy readings to be solid, and goes back to consolider when stale', () => {
    const it1 = item({ id: 'x', surahNumber: 3, split: 'page', from: 50, to: 51, level: 'nouveau', history: ['2026-01-02'], due: '2026-01-03' });
    const once = { '2026-01-02': { 50: 'facile', 51: 'facile' } } as const;
    const twice = { ...once, '2026-01-01': { 50: 'facile', 51: 'facile' } } as const;
    const levels = { nouveau: 2, intermediaire: 3, ancien: 7 };
    expect(masteryOf(surahStats([it1], once, '2026-01-03', levels)[0])).toBe('consolider');
    expect(masteryOf(surahStats([it1], twice, '2026-01-03', levels)[0])).toBe('solide');
    const old = surahStats([it1], twice, '2026-01-20', levels)[0]; // 18 days > 2 cycles of 2 days
    expect(old.stale).toBe(true);
    expect(masteryOf(old)).toBe('retravailler'); // late as well
    const notLate = { ...it1, due: '2026-02-01' };
    expect(masteryOf(surahStats([notLate], twice, '2026-01-20', levels)[0])).toBe('consolider');
  });

  it('flags chronic pages and the trend since the previous session', () => {
    const it1 = item({ id: 'y', surahNumber: 3, split: 'page', from: 50, to: 53, history: ['2026-01-09'], due: '2026-01-20' });
    const log = {
      '2026-01-01': { 50: 'difficile', 51: 'difficile', 52: 'difficile' },
      '2026-01-05': { 50: 'difficile', 51: 'ok' },
      '2026-01-09': { 50: 'difficile', 52: 'facile' },
    } as const;
    const e = entryStats([it1], log, '2026-01-10')[0];
    expect(e.difficile).toEqual([50]);
    expect(e.chronic).toEqual([50]);
    // before the last session (01-09): 50 diff, 51 ok, 52 diff -> 2 difficult; now 1
    expect(e.trend).toEqual({ before: 2, now: 1 });
    expect(recoveredPages([it1], log, '2026-01-10')).toBe(2); // pages 51 (ok) and 52 (facile)
  });
});
