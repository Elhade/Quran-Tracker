import { describe, it, expect } from 'vitest';
import { masteryLevel, masteryOfPage, wordsOnPage } from '../mastery';

describe('mastery in percent', () => {
  it('levels at 90 / 80 / 70', () => {
    expect([100, 90, 89, 80, 79, 70, 69, 0].map(masteryLevel)).toEqual(['tres-bien', 'tres-bien', 'bien', 'bien', 'renforcer', 'renforcer', 'difficile', 'difficile']);
  });
  it('13 words out of 128 is just 90 %', () => {
    const m = masteryOfPage(13, 128);
    expect(m.percent).toBe(90);
    expect(m.level).toBe('tres-bien');
  });
  it('no mark = 100 %, faults never exceed the words', () => {
    expect(masteryOfPage(0, 120).percent).toBe(100);
    expect(masteryOfPage(500, 100).percent).toBe(0);
  });
  it('word counts come from the layout, without verse-end medals', () => {
    expect(wordsOnPage(30)).toBeGreaterThan(100);
    expect(wordsOnPage(30)).toBeLessThan(180);
    expect(wordsOnPage(999)).toBe(0);
  });
});
