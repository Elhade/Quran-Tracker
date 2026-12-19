import { describe, it, expect } from 'vitest';
import { RUBS, SURAHS, hizbOfRub, juzOfRub, unitPageRange } from '../quran-structure';

describe('Quran structure', () => {
  it('has 240 rubs, 114 surahs', () => {
    expect(RUBS.length).toBe(240);
    expect(SURAHS.length).toBe(114);
  });

  it('rub starts are strictly increasing (page, then surah/ayah)', () => {
    for (let i = 1; i < RUBS.length; i++) {
      const a = RUBS[i - 1], b = RUBS[i];
      expect(b.pageStart).toBeGreaterThanOrEqual(a.pageStart);
      expect(b.startSurah * 1000 + b.startAyah).toBeGreaterThan(a.startSurah * 1000 + a.startAyah);
    }
  });

  it('derives hizb (60) and juz (30) from the rub number', () => {
    expect(RUBS[239].hizbNumber).toBe(60);
    expect(RUBS[239].juzNumber).toBe(30);
    expect(RUBS.filter((r) => r.hizbNumber === 7).length).toBe(4);
    expect(RUBS.filter((r) => r.juzNumber === 7).length).toBe(8);
  });

  it('juz starts match the traditional 30 juz (surah:ayah)', () => {
    const JUZ_STARTS = ['1:1','2:142','2:253','3:93','4:24','4:148','5:82','6:111','7:88','8:41','9:93','11:6','12:53','15:1','17:1','18:75','21:1','23:1','25:21','27:56','29:46','33:31','36:28','39:32','41:47','46:1','51:31','58:1','67:1','78:1'];
    JUZ_STARTS.forEach((ref, k) => {
      const r = RUBS[k * 8];
      expect(`${r.startSurah}:${r.startAyah}`).toBe(ref);
      expect(juzOfRub(r.number)).toBe(k + 1);
    });
  });

  it('hizb starts are every 4th rub and hizb 60 ends the Quran', () => {
    expect(hizbOfRub(1)).toBe(1);
    expect(hizbOfRub(4)).toBe(1);
    expect(hizbOfRub(5)).toBe(2);
    expect(hizbOfRub(240)).toBe(60);
    expect(RUBS[239].startSurah).toBe(100);
  });

  it('every rub starts inside its surah page range', () => {
    RUBS.forEach((r) => {
      const s = SURAHS[r.startSurah - 1];
      expect(r.pageStart).toBeGreaterThanOrEqual(s.pageStart);
      expect(r.pageStart).toBeLessThanOrEqual(s.pageEnd);
      expect(r.startAyah).toBeLessThanOrEqual(s.verseCount);
    });
  });

  it('juz page ranges match the Madani mushaf', () => {
    expect(unitPageRange('juz', 1)).toEqual([1, 21]);
    expect(unitPageRange('juz', 2)).toEqual([22, 41]);
    expect(unitPageRange('juz', 3)).toEqual([42, 62]); // juz 4 commence en milieu de page 62
    expect(unitPageRange('juz', 4)).toEqual([62, 81]);
    expect(unitPageRange('juz', 30)).toEqual([582, 604]);
    expect(unitPageRange('juz', 1, 30)).toEqual([1, 604]);
  });

  it('flags rubs that start mid-page', () => {
    expect(RUBS[0].startsPageTop).toBe(true);   // juz 1
    expect(RUBS[8].startsPageTop).toBe(true);   // juz 2, top of page 22
    expect(RUBS[24].startsPageTop).toBe(false); // juz 4 starts mid-page 62
  });

  it('consecutive units tile the mushaf (each starts on or right after the previous end)', () => {
    for (const [unit, n] of [['juz', 30], ['hizb', 60], ['rub', 240]] as const) {
      expect(unitPageRange(unit, 1)[0]).toBe(1);
      expect(unitPageRange(unit, n)[1]).toBe(604);
      for (let i = 2; i <= n; i++) {
        const gap = unitPageRange(unit, i)[0] - unitPageRange(unit, i - 1)[1];
        expect(gap === 0 || gap === 1, `${unit} ${i}`).toBe(true);
      }
    }
  });

  it('ranges are ordered, in bounds, and clamp bad input', () => {
    for (let h = 1; h <= 60; h++) {
      const [a, b] = unitPageRange('hizb', h);
      expect(a).toBeGreaterThanOrEqual(1);
      expect(b).toBeLessThanOrEqual(604);
      expect(b).toBeGreaterThanOrEqual(a);
    }
    expect(unitPageRange('hizb', 0, 99)).toEqual([1, 604]);
    expect(unitPageRange('rub', 5, 3)).toEqual(unitPageRange('rub', 5, 5));
  });
});
