import { describe, it, expect } from 'vitest';
import { ZOOM_STEPS, clampZoom, doubleTapZoom, fitZoom, keyDirection, nearestStep, parseStoredZoom, pinchZoom, swipeDirection, type Swipe } from '../zoom';

const base: Swipe = { dx: 120, dy: 10, dt: 150, startX: 200, viewportWidth: 390, zoom: 1, pen: false };

describe('zoom', () => {
  it('clamps between 0.5 and 2.5 and rejects NaN', () => {
    expect(clampZoom(0.2)).toBe(0.5);
    expect(clampZoom(9)).toBe(2.5);
    expect(clampZoom(NaN)).toBe(1);
    expect(clampZoom(0.7, 0.7)).toBe(0.7);
  });
  it('pinch scales the start zoom by the finger distance ratio, without jump', () => {
    expect(pinchZoom(1, 100, 150)).toBeCloseTo(1.5);
    expect(pinchZoom(2, 100, 200)).toBe(2.5);
    expect(pinchZoom(1.5, 100, 10)).toBe(0.5);
    expect(pinchZoom(1.5, 0, 50)).toBe(1.5);
  });
  it('double tap toggles 1 and 1.6', () => {
    expect(doubleTapZoom(1)).toBe(1.6);
    expect(doubleTapZoom(1.6)).toBe(1);
    expect(doubleTapZoom(2.5)).toBe(1);
  });
  it('finds the nearest step', () => {
    expect(nearestStep(1.4, ZOOM_STEPS)).toBe(4);
    expect(nearestStep(0.6, ZOOM_STEPS)).toBe(0);
    expect(ZOOM_STEPS[0]).toBe(0.5);
  });
  it('the default fit only exists when the window is shorter than the column page', () => {
    // 1440 × 900: column 800, chrome 260 → (900 - 260) / 1.62 ≈ 395 px
    const z = fitZoom(800, 900, 260);
    expect(z).not.toBeNull();
    expect(z!).toBeCloseTo(395 / 800, 2);
    // phone: a tall window, the column already fits
    expect(fitZoom(390, 844, 200)).toBeNull();
    expect(fitZoom(0, 900, 260)).toBeNull();
  });
  it('restores only a valid stored factor', () => {
    expect(parseStoredZoom('1.5')).toBe(1.5);
    expect(parseStoredZoom(null)).toBeNull();
    expect(parseStoredZoom('9')).toBeNull();
    expect(parseStoredZoom('abc')).toBeNull();
  });
});

describe('swipe', () => {
  it('a swipe to the right opens the next page, to the left the previous', () => {
    expect(swipeDirection(base)).toBe('next');
    expect(swipeDirection({ ...base, dx: -120 })).toBe('prev');
  });
  it('rejects short, slow, diagonal, zoomed, stylus and edge swipes', () => {
    expect(swipeDirection({ ...base, dx: 60 })).toBeNull();
    expect(swipeDirection({ ...base, dt: 1000 })).toBeNull();
    expect(swipeDirection({ ...base, dy: 90 })).toBeNull();
    expect(swipeDirection({ ...base, zoom: 1.5 })).toBeNull();
    expect(swipeDirection({ ...base, pen: true })).toBeNull();
    expect(swipeDirection({ ...base, startX: 10 })).toBeNull();
    expect(swipeDirection({ ...base, startX: 380 })).toBeNull();
  });
  it('keyboard follows the mushaf order', () => {
    expect(keyDirection('ArrowLeft')).toBe('next');
    expect(keyDirection('ArrowRight')).toBe('prev');
    expect(keyDirection('a')).toBeNull();
  });
});
