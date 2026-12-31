// Anchoring of hand-drawn strokes to words (spec V4 § 3.2). Pure geometry, in thousandths of the page width.

export interface WordRect { id: string; left: number; top: number; width: number; height: number }

/** Share of the line height within which a stroke is taken to touch a word. */
export const TOUCH_RATIO = 0.25;

/** Distance from a point to a rectangle (0 inside). */
export function rectDistance(r: WordRect, x: number, y: number): number {
  const dx = Math.max(r.left - x, 0, x - (r.left + r.width));
  const dy = Math.max(r.top - y, 0, y - (r.top + r.height));
  return Math.hypot(dx, dy);
}

/** Points of the polyline, with extra points so that no gap exceeds `step`. */
function sample(p: number[], step: number): [number, number][] {
  const out: [number, number][] = [];
  if (p.length < 2) return out;
  out.push([p[0], p[1]]);
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, ay, bx, by] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  return out;
}

/** Ids of the words a stroke touches (distance from the path to the word box ≤ 25 % of its height), in the order of `rects`. A stroke touching none stays a free stroke. */
export function strokeWords(points: number[], rects: WordRect[], ratio = TOUCH_RATIO): string[] {
  if (!rects.length) return [];
  const minH = Math.min(...rects.map((r) => r.height));
  const pts = sample(points, Math.max(1, minH * 0.15));
  return rects
    .filter((r) => {
      const thr = r.height * ratio;
      return pts.some(([x, y]) => rectDistance(r, x, y) <= thr);
    })
    .map((r) => r.id);
}
