// Recognition of a hand-drawn stroke (spec V4 § 3.4) and geometry of word annotations (§ 3.5). Pure, in thousandths of the page width.
import type { WordRect } from './stroke-words';
import { rectDistance, strokeWords } from './stroke-words';

export type Shape = 'rond' | 'carre' | 'souligne' | 'surligne' | 'trait';
export const SHAPES: Shape[] = ['rond', 'carre', 'souligne', 'surligne'];
export const DEFAULT_SHAPE: Shape = 'souligne';

export type Gesture = 'appui' | 'boucle' | 'trait' | 'gribouillis' | 'inconnu';

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
const length = (p: number[]) => { let n = 0; for (let i = 0; i + 3 < p.length; i += 2) n += dist(p[i], p[i + 1], p[i + 2], p[i + 3]); return n; };
export function bbox(p: number[]) {
  const xs = p.filter((_, i) => i % 2 === 0), ys = p.filter((_, i) => i % 2 === 1);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, diag: Math.hypot(x1 - x0, y1 - y0) };
}

/** Largest gap between the stroke and its chord (first → last point), as a share of the chord length. */
function straightness(p: number[]): number {
  const [ax, ay, bx, by] = [p[0], p[1], p[p.length - 2], p[p.length - 1]];
  const chord = dist(ax, ay, bx, by) || 1;
  let worst = 0;
  for (let i = 0; i < p.length; i += 2) {
    worst = Math.max(worst, Math.abs((bx - ax) * (ay - p[i + 1]) - (ax - p[i]) * (by - ay)) / chord);
  }
  return worst / chord;
}

/** Tap (< 8 px) / closed loop (ends within 30 % of the diagonal) / straight line (gap to chord < 15 %, slope < 0.35) / scribble (length > 2 × chord) / unknown. `px` = thousandths per screen pixel. */
export function classify(points: number[], px = 1): Gesture {
  if (points.length < 2) return 'inconnu';
  const b = bbox(points);
  if (b.diag < 8 * px && length(points) < 8 * px) return 'appui';
  const chord = dist(points[0], points[1], points[points.length - 2], points[points.length - 1]);
  if (b.w > 30 * px && b.h > 20 * px && chord < 0.3 * b.diag && length(points) > 1.5 * b.diag) return 'boucle';
  const slope = Math.abs(points[points.length - 1] - points[1]) / (Math.abs(points[points.length - 2] - points[0]) || 1);
  if (points.length >= 4 && straightness(points) < 0.15 && slope < 0.35) return 'trait';
  if (length(points) > 2 * chord) return 'gribouillis';
  return 'inconnu';
}

/** Even-odd test of a point against the stroke closed on itself. */
export function inside(points: number[], x: number, y: number): boolean {
  let c = false;
  const n = points.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [xi, yi, xj, yj] = [points[i * 2], points[i * 2 + 1], points[j * 2], points[j * 2 + 1]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Round or square? Square if enough of the (resampled) loop sits in the corners of its bounding box. */
export function loopShape(points: number[]): 'rond' | 'carre' {
  const b = bbox(points);
  if (!b.w || !b.h) return 'rond';
  const n = 72, total = length(points);
  let hit = 0, k = 0, acc = 0, i = 0;
  for (; k < n; k++) {
    const target = (total * k) / n;
    while (i + 3 < points.length && acc + dist(points[i], points[i + 1], points[i + 2], points[i + 3]) < target) { acc += dist(points[i], points[i + 1], points[i + 2], points[i + 3]); i += 2; }
    const [x, y] = [points[i], points[i + 1]];
    const cx = Math.min(x - b.x0, b.x1 - x) < 0.22 * b.w, cy = Math.min(y - b.y0, b.y1 - y) < 0.22 * b.h;
    if (cx && cy) hit++;
  }
  return hit / n >= 0.28 ? 'carre' : 'rond';
}

/** Share of a word's width a straight stroke must cover to mark it. */
export const LINE_COVER = 0.4;
/** A tap outside every word still marks the nearest one if it is within this share of the line height. */
export const TAP_RATIO = 0.3;

/**
 * Words under a straight stroke: first the ONE text line it belongs to (the line whose boxes are vertically closest to the stroke,
 * so an underline drawn between two lines never marks both), then the words of that line whose width it covers by at least `LINE_COVER`.
 */
export function lineWords(points: number[], rects: WordRect[]): string[] {
  if (!rects.length || points.length < 4) return [];
  const rows: WordRect[][] = [];
  [...rects].sort((a, b) => a.top - b.top).forEach((r) => {
    const row = rows.find((x) => Math.abs(x[0].top - r.top) < r.height * 0.5);
    if (row) row.push(r); else rows.push([r]);
  });
  const top = (row: WordRect[]) => Math.min(...row.map((r) => r.top));
  const bottom = (row: WordRect[]) => Math.max(...row.map((r) => r.top + r.height));
  const ys = points.filter((_, i) => i % 2 === 1);
  const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
  const gap = (row: WordRect[]) => Math.max(top(row) - meanY, 0, meanY - bottom(row));
  const row = rows.reduce((best, r) => (gap(r) < gap(best) ? r : best));
  const h = row[0].height;
  if (gap(row) > h * 0.6) return [];
  const xs = points.filter((_, i) => i % 2 === 0);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  return row.filter((r) => Math.min(x1, r.left + r.width) - Math.max(x0, r.left) >= r.width * LINE_COVER).sort((a, b) => rects.indexOf(a) - rects.indexOf(b)).map((r) => r.id);
}

export interface Recognized { shape: Shape; words: string[]; gesture: Gesture }

/** What a finished stroke means. null = not recognised: it stays a free stroke. */
export function recognize(points: number[], rects: WordRect[], chosen: Shape = DEFAULT_SHAPE, px = 1): Recognized | null {
  const g = classify(points, px);
  if (g === 'boucle') {
    const words = rects.filter((r) => inside(points, r.left + r.width / 2, r.top + r.height / 2)).map((r) => r.id);
    return words.length ? { shape: loopShape(points), words, gesture: g } : null;
  }
  if (g === 'appui') {
    const [x, y] = [points[0], points[1]];
    // the word under the finger, else the nearest one within a short distance
    const near = rects.map((r) => ({ r, d: rectDistance(r, x, y) })).sort((a, b) => a.d - b.d)[0];
    const hit = near && near.d <= near.r.height * TAP_RATIO ? near.r : undefined;
    return hit ? { shape: 'rond', words: [hit.id], gesture: g } : null;
  }
  if (g === 'trait' || g === 'gribouillis') {
    // a line marks the words of one text line it runs along; a scribble marks the words it really crosses
    const words = g === 'trait' ? lineWords(points, rects) : strokeWords(points, rects, 0.08);
    return words.length ? { shape: chosen === 'rond' || chosen === 'carre' ? 'souligne' : chosen, words, gesture: g } : null;
  }
  return null;
}

export interface Piece { kind: Shape; x: number; y: number; w: number; h: number }

/** One continuous piece per line for the words of an annotation (rows are told apart by the vertical overlap of the boxes). */
export function pieces(shape: Shape, ids: string[], rects: Map<string, WordRect>): Piece[] {
  const boxes = ids.map((id) => rects.get(id)).filter((r): r is WordRect => !!r);
  const lines: WordRect[][] = [];
  boxes.sort((a, b) => a.top - b.top).forEach((r) => {
    const l = lines.find((x) => Math.abs(x[0].top - r.top) < r.height * 0.5);
    if (l) l.push(r); else lines.push([r]);
  });
  return lines.map((l) => {
    const x0 = Math.min(...l.map((r) => r.left)), x1 = Math.max(...l.map((r) => r.left + r.width));
    const y0 = Math.min(...l.map((r) => r.top)), y1 = Math.max(...l.map((r) => r.top + r.height));
    return { kind: shape, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  });
}
