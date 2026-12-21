import { describe, it, expect } from 'vitest';
import { marksOfSurah, type Stroke } from '@/store/useMarksStore';

const stroke = (id: string, surah?: number): Stroke => ({ id, color: 'rouge', points: [0, 0], date: '2026-01-01', surah });

describe('traits par sourate', () => {
  // page 106: end of An-Nisa (4), start of Al-Maida (5)
  const marks = { 106: [stroke('a', 4), stroke('b', 5), stroke('old')] };

  it('separates the two surahs of a shared page', () => {
    expect(marksOfSurah(marks, 4).pages).toEqual([{ page: 106, ids: ['a', 'old'] }]);
    expect(marksOfSurah(marks, 5).pages).toEqual([{ page: 106, ids: ['b', 'old'] }]);
    expect(marksOfSurah(marks, 6).count).toBe(0);
  });
});
