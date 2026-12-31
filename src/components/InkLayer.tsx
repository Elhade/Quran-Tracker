'use client';
import { useEffect, useRef, useState } from 'react';
import { useMarksStore, markColor, type MarkColor } from '@/store/useMarksStore';
import { todayISO } from '@/lib/revision/schedule';
import { strokeWords, type WordRect } from '@/lib/coran/stroke-words';

export type Tool = MarkColor | 'gomme';

const ERASE_RADIUS = 14; // screen px
const path = (p: number[]) => p.reduce((d, v, i) => d + (i % 2 ? ` ${v}` : `${i ? ' L' : 'M'}${v}`), '') + (p.length === 2 ? ' l0.1 0' : '');

/** Distance from (x, y) to the polyline. */
function distance(p: number[], x: number, y: number): number {
  let best = Math.hypot(p[0] - x, p[1] - y);
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, ay, dx, dy] = [p[i], p[i + 1], p[i + 2] - p[i], p[i + 3] - p[i + 1]];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
  }
  return best;
}

/** Surah under the middle of a stroke: that of the closest word or title of the page. */
function surahAt(page: HTMLElement, points: number[]): number | undefined {
  const box = page.getBoundingClientRect();
  const middle = (odd: number) => {
    const v = points.filter((_, i) => i % 2 === odd);
    return ((Math.min(...v) + Math.max(...v)) / 2) * (box.width / 1000);
  };
  const x = box.left + middle(0), y = box.top + middle(1);
  let best: { dy: number; dx: number; surah: number } | undefined;
  page.querySelectorAll<HTMLElement>('[data-surah]').forEach((el) => {
    const r = el.getBoundingClientRect();
    const dy = Math.max(r.top - y, 0, y - r.bottom), dx = Math.max(r.left - x, 0, x - r.right);
    // the line first, then the position along it
    if (!best || dy < best.dy || (dy === best.dy && dx < best.dx)) best = { dy, dx, surah: Number(el.dataset.surah) };
  });
  return best?.surah;
}

/** Rectangles of the words of the page, in thousandths of the page width. */
function wordRects(page: HTMLElement): WordRect[] {
  const box = page.getBoundingClientRect();
  if (!box.width) return [];
  const k = 1000 / box.width;
  return Array.from(page.querySelectorAll<HTMLElement>('[data-w]')).map((el) => {
    const r = el.getBoundingClientRect();
    return { id: el.dataset.w!, left: (r.left - box.left) * k, top: (r.top - box.top) * k, width: r.width * k, height: r.height * k };
  });
}

/** Drawing surface laid over a mushaf page. Lets every touch through when `tool` is null. */
export default function InkLayer({ page, tool, hidden, children }: { page: number; tool: Tool | null; hidden: boolean; children: React.ReactNode }) {
  const strokes = useMarksStore((s) => s.marks[page]);
  const { add, remove } = useMarksStore.getState();
  const wrap = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(1000);
  const [live, setLive] = useState<number[] | null>(null);
  const points = useRef<number[] | null>(null);
  const pointer = useRef<number | null>(null);
  const penSeen = useRef(false); // once a stylus is used, a resting palm must not draw

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { if (el.clientWidth) setHeight((el.clientHeight / el.clientWidth) * 1000); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // one-off anchoring of strokes to words, once the page text is laid out (idempotent, the points are kept)
  useEffect(() => {
    const el = wrap.current;
    if (!el || !strokes?.some((m) => !m.words)) return;
    const t = window.setTimeout(() => {
      const rects = wordRects(el);
      if (!rects.length) return;
      const found: Record<string, string[]> = {};
      strokes.filter((m) => !m.words).forEach((m) => { found[m.id] = strokeWords(m.points, rects); });
      useMarksStore.getState().setWords(page, found);
    }, 600);
    return () => window.clearTimeout(t);
  }, [page, strokes]);
  useEffect(() => { points.current = null; pointer.current = null; setLive(null); }, [page, tool]);

  const at = (e: React.PointerEvent): [number, number] => {
    const box = wrap.current!.getBoundingClientRect();
    const k = 1000 / box.width;
    return [Math.round((e.clientX - box.left) * k * 10) / 10, Math.round((e.clientY - box.top) * k * 10) / 10];
  };
  const erase = (x: number, y: number) => {
    const radius = (ERASE_RADIUS * 1000) / wrap.current!.clientWidth;
    const hit = (useMarksStore.getState().marks[page] ?? []).filter((s) => distance(s.points, x, y) <= radius).map((s) => s.id);
    if (hit.length) remove(page, hit);
  };

  const down = (e: React.PointerEvent) => {
    if (!tool) return;
    if (e.pointerType === 'pen') penSeen.current = true;
    else if (e.pointerType === 'touch' && penSeen.current) return;
    if (pointer.current !== null) return;
    pointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = at(e);
    points.current = [x, y];
    if (tool === 'gomme') erase(x, y); else setLive([x, y]);
  };
  const move = (e: React.PointerEvent) => {
    if (!tool || e.pointerId !== pointer.current || !points.current) return;
    const [x, y] = at(e);
    if (tool === 'gomme') return erase(x, y);
    points.current.push(x, y);
    setLive([...points.current]);
  };
  const up = (e: React.PointerEvent) => {
    if (e.pointerId !== pointer.current) return;
    const p = points.current;
    pointer.current = null;
    points.current = null;
    setLive(null);
    if (!p || !tool || tool === 'gomme' || e.type === 'pointercancel') return;
    add(page, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, color: tool, points: p, date: todayISO(), surah: surahAt(wrap.current!, p) });
  };

  const line = (p: number[], color: string, key: string) => (
    <path key={key} d={path(p)} fill="none" style={{ stroke: color }} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" opacity={0.8} />
  );

  return (
    <div ref={wrap} className="relative">
      {children}
      <svg
        viewBox={`0 0 1000 ${height}`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute inset-0 w-full h-full"
        // without a tool the page scrolls and verses can be tapped as usual
        style={tool ? { touchAction: 'none', cursor: 'crosshair' } : { pointerEvents: 'none' }}
        aria-hidden
      >
        {!hidden && strokes?.map((s) => line(s.points, markColor(s.color), s.id))}
        {live && tool && tool !== 'gomme' && line(live, markColor(tool), 'live')}
      </svg>
    </div>
  );
}
