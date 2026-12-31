import { describe, it, expect } from 'vitest';
import { classify, recognize, loopShape, pieces } from '../recognize';
import type { WordRect } from '../stroke-words';

const rects: WordRect[] = [0, 1, 2].map((i) => ({ id: `2:1:${i + 1}`, left: 100 + i * 120, top: 100, width: 100, height: 50 }));
const circle = (cx: number, cy: number, rx: number, ry: number) => Array.from({ length: 40 }, (_, i) => { const a = (i / 39) * Math.PI * 2; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; }).flat();
const rectLoop = (x0: number, y0: number, x1: number, y1: number) => {
  const pts: number[] = [];
  const side = (ax: number, ay: number, bx: number, by: number) => { for (let k = 0; k < 10; k++) pts.push(ax + ((bx - ax) * k) / 10, ay + ((by - ay) * k) / 10); };
  side(x0, y0, x1, y0); side(x1, y0, x1, y1); side(x1, y1, x0, y1); side(x0, y1, x0, y0 + 5);
  return pts;
};

describe('classification', () => {
  it('tap, line, loop, scribble', () => {
    expect(classify([10, 10, 12, 11])).toBe('appui');
    expect(classify([0, 0, 50, 2, 100, 3, 200, 4])).toBe('trait');
    expect(classify(circle(200, 125, 120, 40))).toBe('boucle');
    expect(classify([0, 0, 100, 30, 0, 60, 100, 90, 0, 120, 100, 150])).toBe('gribouillis');
  });
  it('loops are round or square', () => {
    expect(loopShape(circle(200, 125, 120, 40))).toBe('rond');
    expect(loopShape(rectLoop(80, 90, 340, 160))).toBe('carre');
  });
});

describe('recognize', () => {
  it('a loop around two words marks them', () => {
    const r = recognize(circle(210, 125, 130, 45), rects)!;
    expect(r.words).toEqual(['2:1:1', '2:1:2']);
    expect(r.shape).toBe('rond');
  });
  it('a line under the text underlines (or highlights if chosen)', () => {
    const line = [110, 160, 300, 162];
    expect(recognize(line, rects)).toMatchObject({ shape: 'souligne', words: ['2:1:1', '2:1:2'] });
    expect(recognize(line, rects, 'surligne')?.shape).toBe('surligne');
    expect(recognize(line, rects, 'rond')?.shape).toBe('souligne');
  });
  it('a tap circles the word, nothing hit = free stroke', () => {
    expect(recognize([260, 120, 261, 121], rects)).toMatchObject({ shape: 'rond', words: ['2:1:2'] });
    expect(recognize([900, 900, 901, 901], rects)).toBeNull();
  });
});

describe('pieces', () => {
  it('one piece per line', () => {
    const map = new Map<string, WordRect>([...rects, { id: 'b', left: 100, top: 200, width: 100, height: 50 }].map((r) => [r.id, r]));
    const p = pieces('rond', ['2:1:1', '2:1:2', 'b'], map);
    expect(p).toHaveLength(2);
    expect(p[0]).toMatchObject({ x: 100, w: 220 });
  });

  it('a line drawn between two text lines marks only the line it is closest to', () => {
    const two: WordRect[] = [
      ...[0, 1].map((i) => ({ id: `1:1:${i + 1}`, left: 100 + i * 120, top: 100, width: 100, height: 50 })),
      ...[0, 1].map((i) => ({ id: `1:1:${i + 3}`, left: 100 + i * 120, top: 160, width: 100, height: 50 })),
    ];
    // y = 154 is 4 below the first line and 6 above the second
    expect(recognize([100, 154, 320, 154], two)!.words).toEqual(['1:1:1', '1:1:2']);
  });
  it('a line covering only a sliver of a word does not mark it', () => {
    expect(recognize([100, 160, 215, 160], rects)!.words).toEqual(['2:1:1']);
  });
  it('a tap just beside a word still marks the nearest one', () => {
    expect(recognize([208, 125, 209, 126], rects)).toMatchObject({ words: ['2:1:1'] });
    expect(recognize([208, 400, 209, 401], rects)).toBeNull();
  });
});
