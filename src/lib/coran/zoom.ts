/** Zoom and page-swipe rules of the reader (spec V4 § 4). Pure functions, no DOM. */

/** Zoom factor `z` multiplies the width of the available column: 1 = page fitted to the screen. */
export const Z_MIN = 1;
export const Z_MAX = 2.5;
export const Z_DOUBLE_TAP = 1.6;
export const ZOOM_STEPS = [1, 1.25, 1.5, 2, 2.5] as const;
/** Height / width of a page: 15 lines × 1.9 em × 5.6 % of the width, plus the margin. */
export const PAGE_RATIO = 1.62;

export const clampZoom = (z: number, min = Z_MIN): number => (Number.isFinite(z) ? Math.min(Z_MAX, Math.max(min, z)) : 1);

/** Index of the step closest to `z` (the « Ajusté » step, when present, is passed as `fit` and sits below 1). */
export function nearestStep(z: number, steps: readonly number[]): number {
  let best = 0;
  steps.forEach((s, i) => { if (Math.abs(s - z) < Math.abs(steps[best] - z)) best = i; });
  return best;
}

/**
 * « Ajusté » (web): the page whose height fits the window, never wider than the column. Returns its zoom factor
 * (≤ 1) or null when the column already fits (phones: « Ajusté » = 100 %).
 */
export function fitZoom(columnWidth: number, windowHeight: number, chrome: number): number | null {
  if (columnWidth <= 0) return null;
  const width = Math.min(columnWidth, (windowHeight - chrome) / PAGE_RATIO);
  const z = width / columnWidth;
  return z < 0.98 && z >= 0.4 ? z : null;
}

/** The zoom steps of the Aa panel: [Ajusté,] 100 %, 125 %, 150 %, 200 %, 250 %. */
export function stepsFor(fit: number | null): number[] {
  return fit == null ? [...ZOOM_STEPS] : [fit, ...ZOOM_STEPS];
}

export const stepLabel = (z: number): string => `${Math.round(z * 100)} %`;

/** Pinch: new zoom from the start zoom and the ratio of the finger distances. */
export const pinchZoom = (start: number, startDistance: number, distance: number, min = Z_MIN): number =>
  startDistance > 0 ? clampZoom(start * (distance / startDistance), min) : start;

/** Double tap: back to the fitted page when zoomed, otherwise 1.6. */
export const doubleTapZoom = (z: number): number => (z > 1.05 ? 1 : Z_DOUBLE_TAP);

export type Swipe = { dx: number; dy: number; dt: number; startX: number; viewportWidth: number; zoom: number; pen: boolean };

/**
 * Page swipe in the direction of the mushaf (right → left): a swipe to the RIGHT opens the NEXT page, to the left the
 * previous one. Needs |dx| > 64 px, |dx| > 1.5 |dy|, a speed above 0.3 px/ms, a fitted page (z = 1), no stylus mode
 * and a start outside the 24 px system-back edges.
 */
export function swipeDirection(s: Swipe): 'next' | 'prev' | null {
  if (s.pen || s.zoom > 1.01) return null;
  if (s.startX < 24 || s.startX > s.viewportWidth - 24) return null;
  const ax = Math.abs(s.dx);
  if (ax <= 64 || ax <= 1.5 * Math.abs(s.dy)) return null;
  if (s.dt <= 0 || ax / s.dt <= 0.3) return null;
  return s.dx > 0 ? 'next' : 'prev';
}

/** Keyboard: ← next page, → previous page (mushaf order). */
export const keyDirection = (key: string): 'next' | 'prev' | null => (key === 'ArrowLeft' ? 'next' : key === 'ArrowRight' ? 'prev' : null);

/** Old key stored an index 0..3 into absolute widths; it is not a factor and is ignored. */
export const parseStoredZoom = (raw: string | null): number | null => {
  if (raw == null) return null;
  const z = Number(raw);
  return Number.isFinite(z) && z >= 0.4 && z <= Z_MAX ? z : null;
};
