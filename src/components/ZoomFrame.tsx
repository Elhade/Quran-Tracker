'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { clampZoom, doubleTapZoom, pinchZoom, swipeDirection } from '@/lib/coran/zoom';

type Pt = { x: number; y: number };
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Frame of a mushaf page. The page is `zoom` times as wide as the column; beyond 1 it scrolls inside the frame, in
 * both directions. Touch gestures (only when `gestures` is on, i.e. not in stylus mode):
 * pinch (scale() during the gesture, the real width is set at release, so the text never drifts), double tap
 * (1 ↔ 1.6) and, on a fitted page, a horizontal swipe that turns the page (spec V4 § 4.2, 4.4).
 */
export default function ZoomFrame({
  zoom, minZoom, setZoom, gestures, onSwipe, children,
}: {
  zoom: number; minZoom: number; setZoom: (z: number) => void; gestures: boolean; onSwipe: (dir: 'next' | 'prev') => void; children: React.ReactNode;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const pts = useRef(new Map<number, Pt>());
  const pinch = useRef<{ d0: number; z0: number; cx: number; cy: number; z: number } | null>(null);
  const swipe = useRef<{ x0: number; y0: number; t0: number; id: number } | null>(null);
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);
  const pendingScroll = useRef<{ r: number; cx: number; cy: number } | null>(null);
  const [offset, setOffset] = useState(0);
  const zoomed = zoom > 1.01;

  // after a pinch commit, keep the point under the fingers where it was
  useLayoutEffect(() => {
    const p = pendingScroll.current, o = outer.current;
    if (!p || !o) return;
    pendingScroll.current = null;
    o.scrollLeft = (o.scrollLeft + p.cx) * p.r - p.cx;
    o.scrollTop = (o.scrollTop + p.cy) * p.r - p.cy;
  }, [zoom]);

  const reset = () => { pinch.current = null; swipe.current = null; setOffset(0); if (inner.current) { inner.current.style.transform = ''; } };
  useEffect(() => { if (!gestures) reset(); }, [gestures]);

  const down = (e: React.PointerEvent) => {
    if (!gestures || e.pointerType !== 'touch') return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) {
      const [a, b] = Array.from(pts.current.values());
      const box = outer.current!.getBoundingClientRect();
      pinch.current = { d0: dist(a, b), z0: zoom, cx: (a.x + b.x) / 2 - box.left, cy: (a.y + b.y) / 2 - box.top, z: zoom };
      swipe.current = null;
      setOffset(0);
    } else if (pts.current.size === 1 && !zoomed) {
      swipe.current = { x0: e.clientX, y0: e.clientY, t0: e.timeStamp, id: e.pointerId };
    }
  };

  const move = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = pinch.current;
    if (p && pts.current.size >= 2) {
      const [a, b] = Array.from(pts.current.values());
      p.z = pinchZoom(p.z0, p.d0, dist(a, b), minZoom);
      const el = inner.current;
      if (el) {
        el.style.transformOrigin = `${p.cx + (outer.current?.scrollLeft ?? 0)}px ${p.cy + (outer.current?.scrollTop ?? 0)}px`;
        el.style.transform = `scale(${p.z / zoom})`;
      }
      return;
    }
    const s = swipe.current;
    if (s && s.id === e.pointerId) {
      const dx = e.clientX - s.x0, dy = e.clientY - s.y0;
      const w = outer.current?.clientWidth ?? 1;
      // the page follows the finger over 30 % of its width, only for a clearly horizontal move
      setOffset(Math.abs(dx) > 12 && Math.abs(dx) > 1.5 * Math.abs(dy) ? Math.max(-0.3 * w, Math.min(0.3 * w, dx)) : 0);
    }
  };

  const up = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    const p = pinch.current;
    const s = swipe.current;
    pts.current.delete(e.pointerId);
    if (p) {
      if (pts.current.size < 2) {
        const z = clampZoom(p.z, minZoom);
        pinch.current = null;
        if (inner.current) inner.current.style.transform = '';
        if (Math.abs(z - zoom) > 0.005) { pendingScroll.current = { r: z / zoom, cx: p.cx, cy: p.cy }; setZoom(z); }
        pts.current.clear();
      }
      return;
    }
    if (s && s.id === e.pointerId) {
      swipe.current = null;
      const dx = e.clientX - s.x0, dy = e.clientY - s.y0, dt = e.timeStamp - s.t0;
      setOffset(0);
      // a word selection being dragged (or just made) is not a page turn
      const dir = document.body.dataset.selecting ? null : swipeDirection({ dx, dy, dt, startX: s.x0, viewportWidth: window.innerWidth, zoom, pen: !gestures });
      if (dir) { onSwipe(dir); lastTap.current = null; return; }
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && dt < 300) {
        const prev = lastTap.current;
        if (prev && e.timeStamp - prev.t < 300 && Math.hypot(prev.x - e.clientX, prev.y - e.clientY) < 30) {
          lastTap.current = null;
          setZoom(clampZoom(doubleTapZoom(zoom), minZoom));
        } else lastTap.current = { t: e.timeStamp, x: e.clientX, y: e.clientY };
      }
    } else if (zoomed && pts.current.size === 0) {
      // zoomed: a tap still counts for the double-tap back to the fitted page
      const prev = lastTap.current;
      if (prev && e.timeStamp - prev.t < 300 && Math.hypot(prev.x - e.clientX, prev.y - e.clientY) < 30) { lastTap.current = null; setZoom(clampZoom(doubleTapZoom(zoom), minZoom)); }
      else lastTap.current = { t: e.timeStamp, x: e.clientX, y: e.clientY };
    }
  };

  const cancel = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); if (pts.current.size === 0) reset(); };

  return (
    <div
      ref={outer}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
      className={zoomed ? 'overflow-auto overscroll-contain' : undefined}
      style={{
        touchAction: !gestures ? undefined : zoomed ? 'pan-x pan-y' : 'pan-y',
        maxHeight: zoomed ? 'calc(100dvh - 9rem)' : undefined,
        borderRadius: 'inherit',
      }}
    >
      <div
        ref={inner}
        className="motion-reduce:!transition-none"
        style={{
          width: `${zoom * 100}%`, margin: zoom < 1 ? '0 auto' : undefined,
          transform: offset ? `translateX(${offset}px)` : undefined,
          transition: offset ? undefined : 'transform 150ms ease-out',
        }}
      >
        {children}
      </div>
    </div>
  );
}
