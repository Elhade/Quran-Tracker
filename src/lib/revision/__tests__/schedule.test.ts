import { describe, it, expect } from 'vitest';
import { SURAHS, pageOfVerse } from '@/data/quran/quran-structure';
import { cutByHizb, cutVerses, normalizeSplits, mergeGroup, simulate, overload, sumPages, toHizb, DEFAULT_LEVEL_DAYS, itemPages, verseLabel, placementConflict, type RevisionItem } from '../schedule';

const item = (over: Partial<RevisionItem>): RevisionItem =>
  ({ id: 'a', surahNumber: 3, level: 'ancien', split: 'moitie', part: 1, history: [], due: '', createdAt: '', ...over });

describe('découpage sur les repères du Coran', () => {
  it('page table agrees with the surah page ranges', () => {
    SURAHS.forEach((s) => {
      expect(pageOfVerse(s.number, 1)).toBe(s.pageStart);
      expect(pageOfVerse(s.number, s.verseCount)).toBe(s.pageEnd);
    });
  });

  it('cuts Al-Baqarah hizb by hizb', () => {
    expect(cutByHizb(2, 1, 286)).toEqual([[1, 74], [75, 141], [142, 202], [203, 252], [253, 286]]);
  });

  it('joins a leftover of one rub\' to its neighbour', () => {
    // Al-Imran starts with the last rub' of a hizb (v. 1 – 14)
    expect(cutByHizb(3, 1, 200)[0][1]).toBeGreaterThan(14);
  });

  it('halves Al-Imran at the juz 4 start', () => {
    expect(cutVerses(3, 2)).toEqual([[1, 92], [93, 200]]);
  });

  it('keeps every surah cut contiguous', () => {
    SURAHS.filter((s) => s.verseCount >= 4).forEach((s) => [2, 3, 4].forEach((n) => {
      const spans = cutVerses(s.number, n);
      expect(spans[0][0]).toBe(1);
      expect(spans[n - 1][1]).toBe(s.verseCount);
      spans.forEach(([f, t], k) => { expect(t).toBeGreaterThanOrEqual(f); if (k) expect(f).toBe(spans[k - 1][1] + 1); });
    }));
  });

  it('parts add up to the surah and can be adjusted', () => {
    const total = itemPages(item({ part: 1 })) + itemPages(item({ part: 2 }));
    expect(total).toBeCloseTo(itemPages(item({ split: 'sourate' })));
    expect(verseLabel(item({ from: 1, to: 63 }))).toMatch(/^v\. 1 – 63 · /);
  });

  it('does not report a conflict for two halves sharing a page', () => {
    expect(placementConflict([item({})], item({ id: 'b', level: 'nouveau', part: 2 }))).toBeNull();
  });
});

describe('réglage de révision', () => {
  const baqarah = (over: Partial<RevisionItem> = {}) => item({ surahNumber: 2, split: 'sourate', part: undefined, due: '2026-01-01', ...over });
  const cut = (i: RevisionItem) => normalizeSplits([i], DEFAULT_LEVEL_DAYS, '2026-01-01', true, 2);
  const spans = (list: RevisionItem[]) => list.map((i) => [i.from, i.to]);

  it('cuts hizb by hizb by default and not at all with « tout »', () => {
    expect(cut(baqarah())).toHaveLength(5);
    expect(cut(baqarah({ revise: { mode: 'tout' } }))).toHaveLength(1);
  });

  it('follows the chosen mode and fine-tuned parts, even on a daily board', () => {
    expect(cut(baqarah({ level: 'nouveau', revise: { mode: 'tiers' } }))).toHaveLength(3);
    const own = cut(baqarah({ revise: { mode: 'moitie', spans: [[1, 4], [5, 286]] } }));
    expect(spans(own)).toEqual([[1, 4], [5, 286]]);
    expect(mergeGroup(own, own[0].groupId!)[0].revise?.mode).toBe('moitie');
  });

  it('drops fine-tuned parts that no longer cover the block', () => {
    const list = cut(baqarah({ split: 'verset', from: 1, to: 200, revise: { mode: 'moitie', spans: [[1, 4], [5, 286]] } }));
    expect(list[0].from).toBe(1);
    expect(list[list.length - 1].to).toBe(200);
  });
});

describe('jours légers', () => {
  const block = (id: string, level: RevisionItem['level'], from: number, to: number, due: string) =>
    item({ id, surahNumber: 2, level, split: 'page', from, to, part: undefined, due });
  const days = { nouveau: 1, intermediaire: 3, ancien: 2 };
  // one day out of two is heavy (ancien), the other empty
  const items = [block('old', 'ancien', 2, 21, '2026-01-02'), block('mid', 'intermediaire', 30, 39, '2026-01-02')];

  it('advances an intermediate block on a light day, within the maximum', () => {
    const [first] = simulate(items, days, '2026-01-01', 4, 1);
    expect(Array.from(first.advanced)).toEqual(['mid']);
    expect(toHizb(sumPages(first.items))).toBeLessThanOrEqual(4);
  });

  it('keeps the same list once the advanced block is validated', () => {
    const done = items.map((i) => (i.id === 'mid'
      ? { ...i, history: ['2026-01-01'], due: '2026-01-04', lastMark: { date: '2026-01-01', prevDue: '2026-01-02' } }
      : i));
    expect(simulate(done, days, '2026-01-01', 4, 1)[0].items.map((i) => i.id)).toEqual(['mid']);
  });

  it('accepts a small overrun twice a week, not a recurring one', () => {
    expect(overload([7.5, 5, 5, 5, 7, 5, 5], 6).ok).toBe(true);
    expect(overload([7, 7, 7, 5, 5, 5, 5], 6).ok).toBe(false);
    expect(overload([8, 5, 5, 5, 5, 5, 5], 6).ok).toBe(false);
  });
});
