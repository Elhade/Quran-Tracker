import { describe, it, expect } from 'vitest';
import { unitSurahs } from '../quran-structure';
import { itemPages, PAGES_PER_JUZ, type RevisionItem } from '@/lib/revision/schedule';

describe('unitSurahs', () => {
  it('juz 4 = Al-Imran 93–200 + An-Nisa 1–23', () => {
    expect(unitSurahs('juz', 4)).toEqual([
      { surahNumber: 3, fromAyah: 93, toAyah: 200 },
      { surahNumber: 4, fromAyah: 1, toAyah: 23 },
    ]);
  });
  it('juz 30 spans surahs 78 to 114', () => {
    const s = unitSurahs('juz', 30);
    expect(s[0].surahNumber).toBe(78);
    expect(s[s.length - 1].surahNumber).toBe(114);
    expect(s.length).toBe(37);
  });
  it('a hizb inside one surah gives one segment', () => {
    expect(unitSurahs('hizb', 3).map((u) => u.surahNumber)).toEqual([2]);
  });
  it('bundle segments weigh one juz in total', () => {
    const mk = (n: number): RevisionItem => ({ id: String(n), surahNumber: n, level: 'nouveau', split: 'juz', from: 4, to: 4, bundleId: 'b', history: [], due: '', createdAt: '' });
    expect(itemPages(mk(3)) + itemPages(mk(4))).toBeCloseTo(PAGES_PER_JUZ, 5);
  });
});

import { placementConflict } from '@/lib/revision/schedule';

describe('placementConflict with juz bundles', () => {
  const seg = (id: string, surah: number, juz: number, bundleId: string, level: RevisionItem['level'] = 'nouveau'): RevisionItem =>
    ({ id, surahNumber: surah, level, split: 'juz', from: juz, to: juz, bundleId, history: [], due: '', createdAt: '' });
  const juz3 = [seg('a', 2, 3, 'b3'), seg('b', 3, 3, 'b3')];

  it('allows juz 4 next to juz 3 in the same level (shared Al-Imran)', () => {
    expect(placementConflict(juz3, { surahNumber: 3, level: 'nouveau', split: 'juz', from: 4, to: 4, bundleId: 'new' })).toBeNull();
    expect(placementConflict(juz3, { surahNumber: 4, level: 'nouveau', split: 'juz', from: 4, to: 4, bundleId: 'new' })).toBeNull();
  });
  it('refuses the same juz twice', () => {
    expect(placementConflict(juz3, { surahNumber: 3, level: 'nouveau', split: 'juz', from: 3, to: 3, bundleId: 'new' })).toMatch(/chevauche/);
  });
  it('refuses a hizb inside an existing juz, but not in another juz', () => {
    expect(placementConflict(juz3, { surahNumber: 3, level: 'nouveau', split: 'hizb', from: 6, to: 6, bundleId: 'new' })).toMatch(/chevauche/);
    expect(placementConflict(juz3, { surahNumber: 3, level: 'nouveau', split: 'hizb', from: 7, to: 7, bundleId: 'new' })).toBeNull();
  });
  it('still blocks a plain surah block next to a bundle in the same level', () => {
    expect(placementConflict(juz3, { surahNumber: 3, level: 'nouveau', split: 'page', from: 70, to: 72 })).toMatch(/déjà dans/);
  });
});

import { compactUnits } from '@/lib/revision/schedule';

describe('compactUnits', () => {
  it('juz with more than 5 surahs → 2 hizb gauges', () => {
    expect(compactUnits({ split: 'juz', from: 30, to: 30 })?.map((u) => u.label)).toEqual(['Hizb 59', 'Hizb 60']);
    expect(compactUnits({ split: 'juz', from: 26, to: 26 })?.length).toBe(2);
  });
  it('hizb with more than 5 surahs → 4 rub gauges', () => {
    expect(compactUnits({ split: 'hizb', from: 60, to: 60 })?.length).toBe(4);
    expect(compactUnits({ split: 'hizb', from: 58, to: 58 })?.length).toBe(4);
  });
  it('small bundles stay listed by surah', () => {
    expect(compactUnits({ split: 'juz', from: 4, to: 4 })).toBeNull();
    expect(compactUnits({ split: 'juz', from: 25, to: 25 })).toBeNull();
    expect(compactUnits({ split: 'hizb', from: 57, to: 57 })).toBeNull();
  });
});
