import { describe, it, expect } from 'vitest';
import { LAYOUT, SURAH_HEADER_CODES, surahHeaderGlyph } from '../layout';
import { SURAHS } from '../surahs';

const pages = Array.from({ length: 604 }, (_, i) => i + 1);

describe('layout 1405 H', () => {
  it('covers the 604 pages, 15 rows each (8 on pages 1 and 2)', () => {
    pages.forEach((p) => {
      expect(LAYOUT[p], `page ${p}`).toBeDefined();
      expect(LAYOUT[p][0].length, `page ${p}`).toBe(p <= 2 ? 8 : 15);
    });
  });
  it('has one banner per surah, in order, on the page where the surah starts or the page before (banner at the foot of a page)', () => {
    const seen: [number, number][] = [];
    pages.forEach((p) => LAYOUT[p][0].forEach((r) => { if (r < 0) seen.push([-r, p]); }));
    expect(seen.map((s) => s[0])).toEqual(SURAHS.map((s) => s.number));
    seen.forEach(([surah, page]) => {
      const start = SURAHS.find((s) => s.number === surah)!.pageStart;
      expect([start - 1, start], `surah ${surah}`).toContain(page);
    });
  });
  it('has a separate basmala row for every surah but Al-Fatiha (verse 1) and At-Tawba', () => {
    const n = pages.reduce((a, p) => a + LAYOUT[p][0].filter((r) => r === 0).length, 0);
    expect(n).toBe(112);
    // the basmala row follows its banner, or opens the next page when the banner is the last row of the previous one
    pages.forEach((p) => LAYOUT[p][0].forEach((r, i, arr) => {
      if (r !== 0) return;
      const before = i > 0 ? arr[i - 1] : LAYOUT[p - 1][0][LAYOUT[p - 1][0].length - 1];
      expect(before < 0, `page ${p}`).toBe(true);
    }));
  });
  it('page 1 and 2 follow the printed mushaf', () => {
    expect(LAYOUT[1][0]).toEqual([-1, 5, 5, 7, 6, 6, 4, 3]);
    expect(LAYOUT[2][0]).toEqual([-2, 0, 8, 7, 8, 9, 6, 3]);
  });
  it('keeps the 1405 H pause signs apart: page 30 changes two words around verse 194', () => {
    const ov = LAYOUT[30][1].filter((o) => o[2]);
    expect(ov.length).toBe(2);
    LAYOUT[30][1].forEach((o) => expect(o[0]).toBeLessThan(LAYOUT[30][0].reduce((a, r) => a + Math.max(r, 0), 0)));
  });
  it('maps every surah to a distinct glyph of the « Surah Header » font', () => {
    expect(SURAH_HEADER_CODES.length).toBe(114);
    expect(new Set(SURAHS.map((s) => surahHeaderGlyph(s.number))).size).toBe(114);
    expect(surahHeaderGlyph(22).codePointAt(0)).toBe(0xfb51);
    expect(surahHeaderGlyph(114).codePointAt(0)).toBe(SURAH_HEADER_CODES[92]);
    expect(surahHeaderGlyph(1).codePointAt(0)).toBe(SURAH_HEADER_CODES[93]);
    expect(surahHeaderGlyph(21).codePointAt(0)).toBe(SURAH_HEADER_CODES[113]);
  });
});
