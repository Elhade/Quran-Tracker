import { describe, it, expect } from 'vitest';
import { MARK_COLORS, MARK_KEYS } from '@/store/useMarksStore';
import { DEFAULT_USAGE, usageOf, countsAsFault, duplicateUses, paletteFor, parseMode } from '../ink-usage';

describe('ink usage', () => {
  it('maps colours to uses, others have none', () => {
    expect(usageOf('rouge', DEFAULT_USAGE)).toBe('oublie');
    expect(usageOf('jaune', DEFAULT_USAGE)).toBe('harakat');
    expect(usageOf('bleu', DEFAULT_USAGE)).toBeUndefined();
  });
  it('free mode counts every mark', () => {
    expect(countsAsFault('violet', 'libre', DEFAULT_USAGE)).toBe(true);
    expect(countsAsFault('bleu', 'libre', DEFAULT_USAGE)).toBe(true);
  });
  it('usage mode: tajwid depends on the setting, no category never counts', () => {
    expect(countsAsFault('rouge', 'usage', DEFAULT_USAGE)).toBe(true);
    expect(countsAsFault('violet', 'usage', DEFAULT_USAGE)).toBe(false);
    expect(countsAsFault('violet', 'usage', DEFAULT_USAGE, true)).toBe(true);
    expect(countsAsFault('vert', 'usage', DEFAULT_USAGE)).toBe(false);
  });
  it('detects two uses with the same colour', () => {
    expect(duplicateUses(DEFAULT_USAGE)).toEqual([]);
    expect(duplicateUses({ ...DEFAULT_USAGE, harakat: 'rouge' }).sort()).toEqual(['harakat', 'oublie']);
  });
  it('palette: four labelled uses, or every ink', () => {
    expect(paletteFor('usage', DEFAULT_USAGE, ['rouge', 'vert']).map((p) => p.label)).toEqual(['Oublié', 'Prononc.', 'Harakat', 'Tajwid']);
    expect(paletteFor('libre', DEFAULT_USAGE, ['rouge', 'vert'])).toHaveLength(2);
    expect(parseMode('x')).toBe('libre');
  });

  it('offers a palette of 32 distinct colours, old keys included', () => {
    expect(MARK_COLORS).toHaveLength(32);
    expect(new Set(MARK_KEYS).size).toBe(32);
    for (const k of ['rouge', 'orange', 'vert', 'bleu', 'violet', 'noir', 'jaune']) expect(MARK_KEYS).toContain(k);
  });
});
