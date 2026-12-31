import { describe, expect, it } from 'vitest';
import { HARD_FROM_STROKES, WATCH_FROM_STROKES, coverage, dailySeries, difficultySummary, entryStats, masteryOf, pageDifficulty, pageLevel, pagesByDay, strokesOn, surahStats } from '@/lib/revision/stats';
import type { RevisionItem } from '@/lib/revision/schedule';

const item = (over: Partial<RevisionItem>): RevisionItem => ({
  id: 'a', surahNumber: 1, level: 'nouveau', split: 'sourate', history: [], due: '2026-01-10', createdAt: '2026-01-01', ...over,
});

/** n strokes with no surah attribution, as in the oldest saved marks */
const strokes = (n: number) => Array.from({ length: n }, () => ({}));

describe('pageDifficulty', () => {
  it('measures the difficulty of a page by its number of strokes', () => {
    expect(pageDifficulty(0)).toBe('aucune');
    expect(pageDifficulty(1)).toBe('surveiller');
    expect(pageDifficulty(2)).toBe('surveiller');
    expect(pageDifficulty(3)).toBe('difficile');
    expect(pageDifficulty(40)).toBe('difficile');
  });

  it('exposes the thresholds it uses', () => {
    expect(WATCH_FROM_STROKES).toBe(1);
    expect(HARD_FROM_STROKES).toBe(3);
    expect(pageDifficulty(HARD_FROM_STROKES - 1)).toBe('surveiller');
  });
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

  it('measures coverage', () => {
    const c = coverage([item({ split: 'page', from: 1, to: 60 }), item({ id: 'b', surahNumber: 2, split: 'page', from: 30, to: 70 })]);
    expect(c.pages).toBe(70);
    expect(c.surahs).toBe(2);
  });

  it('ranks surahs with difficult pages and lateness higher', () => {
    const hard = item({ id: 'h', surahNumber: 2, split: 'page', from: 10, to: 12, history: ['2026-01-01'], due: '2026-01-05' });
    const easy = item({ id: 'e', surahNumber: 3, split: 'page', from: 50, to: 52, history: ['2026-01-09'], due: '2026-01-20' });
    const marks = { 10: strokes(4), 11: strokes(3), 12: strokes(1), 50: strokes(1) };
    const stats = surahStats([hard, easy], marks, '2026-01-10');
    const h = stats.find((s) => s.surahNumber === 2)!;
    const e = stats.find((s) => s.surahNumber === 3)!;
    expect(h.hard).toEqual([10, 11]);
    expect(h.watch).toEqual([12]);
    expect(h.clean).toBe(0);
    expect(h.strokes).toBe(8);
    expect(h.late).toBe(5);
    expect(h.score).toBeGreaterThan(e.score);
    expect(e.hard).toEqual([]);
    expect(e.watch).toEqual([50]);
    expect(e.clean).toBe(2);
  });

  it('classes surahs by mastery from their strokes and lateness', () => {
    const mk = (id: string, n: number, from: number, to: number, due: string, history = ['2026-01-09']) =>
      item({ id, surahNumber: n, split: 'page', from, to, history, due });
    const items = [
      mk('a', 2, 10, 11, '2026-01-20'), // 3 strokes on a page: difficult
      mk('b', 3, 50, 51, '2026-01-20'), // no stroke, read: solid
      mk('c', 4, 80, 81, '2026-01-20'), // 1 stroke: to watch
      mk('d', 5, 90, 91, '2026-01-05'), // no stroke but late
      mk('e', 6, 100, 101, '2026-01-20', []), // never read
    ];
    const marks = { 10: strokes(3), 80: strokes(1) };
    const by = Object.fromEntries(surahStats(items, marks, '2026-01-10').map((s) => [s.surahNumber, masteryOf(s)]));
    expect(by).toEqual({ 2: 'retravailler', 3: 'solide', 4: 'consolider', 5: 'retravailler', 6: 'consolider' });
  });

  it('keeps two halves of the same surah as two entries, classed on their own', () => {
    const h1 = item({ id: 'h1', surahNumber: 2, split: 'moitie', part: 1, level: 'ancien', history: ['2026-01-09'], due: '2026-01-20' });
    const h2 = item({ id: 'h2', surahNumber: 2, split: 'moitie', part: 2, level: 'nouveau', history: ['2026-01-09'], due: '2026-01-20' });
    const marks = { 5: strokes(3) };
    expect(surahStats([h1, h2], marks, '2026-01-10')).toHaveLength(1);
    const entries = entryStats([h1, h2], marks, '2026-01-10');
    expect(entries).toHaveLength(2);
    const first = entries.find((e) => e.items[0].id === 'h1')!;
    const second = entries.find((e) => e.items[0].id === 'h2')!;
    expect(masteryOf(first)).toBe('retravailler');
    expect(masteryOf(second)).toBe('solide');
  });

  it('counts the strokes of the surah drawn on a shared page, and the old strokes (no surah) for each', () => {
    // page 106: end of An-Nisa (4), start of Al-Maida (5)
    const marks = { 106: [{ surah: 4 }, { surah: 4 }, { surah: 5 }, {}] };
    expect(strokesOn(marks, 106, 4)).toBe(3);
    expect(strokesOn(marks, 106, 5)).toBe(2);
    expect(strokesOn(marks, 107, 4)).toBe(0);
    const nisa = item({ id: 'n', surahNumber: 4, split: 'page', from: 106, to: 106, history: ['2026-01-09'], due: '2026-01-20' });
    const maida = item({ id: 'm', surahNumber: 5, split: 'page', from: 106, to: 106, history: ['2026-01-09'], due: '2026-01-20' });
    const by = Object.fromEntries(surahStats([nisa, maida], marks, '2026-01-10').map((s) => [s.surahNumber, [s.hard, s.watch]]));
    expect(by).toEqual({ 4: [[106], []], 5: [[], [106]] });
  });

  it('summarises the difficulty of every tracked page only', () => {
    const a = item({ split: 'page', from: 10, to: 14 });
    const marks = { 10: strokes(5), 11: strokes(3), 12: strokes(2), 13: strokes(1), 300: strokes(9) };
    expect(difficultySummary([a], marks)).toEqual({ total: 5, hard: [10, 11], watch: [12, 13], clean: 1 });
  });

  it('merges a hizb bundle of several surah segments into one entry', () => {
    const seg = (id: string, n: number, from: number, to: number) =>
      item({ id, surahNumber: n, split: 'page', from, to, bundleId: 'b1', history: ['2026-01-09'], due: '2026-01-20' });
    const marks = { 21: strokes(3) };
    const entries = entryStats([seg('s1', 2, 20, 21), seg('s2', 3, 22, 22)], marks, '2026-01-10');
    expect(entries).toHaveLength(1);
    expect(entries[0].hard).toEqual([21]);
    expect(entries[0].pages).toBe(3);
  });
});

describe('pageLevel (V4: anchored words, % of the page)', () => {
  const words = (n: number, surah = 2) => Array.from({ length: n }, (_, i) => `${surah}:1:${i + 1}`);
  it('few marked words: nothing to report', () => {
    expect(pageLevel({ 30: [{ surah: 2, words: words(10), color: 'rouge' }] }, 30, 2)).toBe('aucune');
  });
  it('many marked words: difficile (under 70 %)', () => {
    expect(pageLevel({ 30: [{ surah: 2, words: words(60), color: 'rouge' }] }, 30, 2)).toBe('difficile');
  });
  it('colours that do not count are ignored', () => {
    const no = (c: string | undefined) => c !== 'violet';
    expect(pageLevel({ 30: [{ surah: 2, words: words(60), color: 'violet' }] }, 30, 2, no)).toBe('aucune');
  });
  it('free strokes keep the old count', () => {
    expect(pageLevel({ 30: [{ surah: 2 }, { surah: 2 }, { surah: 2 }] }, 30, 2)).toBe('difficile');
  });
});
