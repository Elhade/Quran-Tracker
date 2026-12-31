import { describe, it, expect } from 'vitest';
import { strokeWords, type WordRect } from '../stroke-words';

const row = (y: number): WordRect[] => [0, 1, 2].map((i) => ({ id: `1:1:${i + 1}`.replace('1:1', y === 0 ? '1:1' : '1:2'), left: 100 + i * 120, top: y, width: 100, height: 50 }));
const rects = [...row(0), ...row(100)];

describe('strokeWords', () => {
  it('a stroke under a word touches that word only', () => {
    expect(strokeWords([110, 62, 190, 62], rects)).toEqual(['1:1:1']);
  });
  it('a stroke too far away touches nothing', () => {
    expect(strokeWords([110, 75, 190, 75], rects)).toEqual([]);
  });
  it('a long stroke touches the words along it, in order', () => {
    expect(strokeWords([110, 25, 450, 25], rects)).toEqual(['1:1:1', '1:1:2', '1:1:3']);
  });
  it('a gap between two sampled points is crossed', () => {
    expect(strokeWords([0, 25, 600, 25], rects)).toHaveLength(3);
  });
  it('no words, no result', () => {
    expect(strokeWords([1, 1, 2, 2], [])).toEqual([]);
  });
});
