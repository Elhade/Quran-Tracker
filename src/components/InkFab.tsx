'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { GREEN } from './AppShell';

const POS_KEY = 'qt:ink-fab-pos';
/** Button size, gap kept to the screen edges, and height of the mobile bottom bar (AppShell) the button stays above. */
const SIZE = 56;
const MARGIN = 12;
const MOBILE_NAV = 72;
const SIDEBAR = 244;
/** Pointer travel (px) from which a press becomes a drag instead of a tap. */
const DRAG_THRESHOLD = 6;

/** Distances (px) from the right and bottom edges of the viewport: they survive a resize or a rotation better than x / y. */
interface Pos { r: number; b: number }

/** Keep the button on screen, clear of the sidebar (desktop) and of the bottom bar (mobile). */
function clamp(p: Pos): Pos {
  const desktop = window.matchMedia('(min-width: 1024px)').matches;
  const minR = MARGIN;
  const maxR = Math.max(minR, window.innerWidth - SIZE - MARGIN - (desktop ? SIDEBAR : 0));
  const minB = MARGIN + (desktop ? 0 : MOBILE_NAV);
  const maxB = Math.max(minB, window.innerHeight - SIZE - MARGIN);
  return { r: Math.min(maxR, Math.max(minR, p.r)), b: Math.min(maxB, Math.max(minB, p.b)) };
}

function readPos(): Pos | null {
  try {
    const p = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
    return p && Number.isFinite(p.r) && Number.isFinite(p.b) ? { r: p.r, b: p.b } : null;
  } catch { return null; }
}

interface Props {
  /** strokes drawn on the page being read */
  count: number;
  /** true while the toolbar is open: the button gives way to it */
  hidden: boolean;
  /** extra height (px) above the bottom edge for the first position only (e.g. a sticky action bar) */
  lift?: number;
  onOpen: () => void;
}

/**
 * Round pen button floating over the reader. A tap opens the toolbar; pressing and moving drags it anywhere on screen.
 * The position is kept on this device only (it depends on the screen size).
 */
export default function InkFab({ count, hidden, lift = 0, onOpen }: Props) {
  const [pos, setPos] = useState<Pos | null>(null);
  const drag = useRef<{ id: number; x: number; y: number; from: Pos; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const posRef = useRef<Pos | null>(null);

  useEffect(() => {
    const first = () => { const base = clamp({ r: MARGIN + 4, b: 0 }); return clamp({ ...base, b: base.b + lift }); };
    const start = clamp(readPos() ?? first());
    posRef.current = start;
    setPos(start);
    // the default position is computed once; later changes of `lift` must not move a button the user placed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const onResize = () => { if (posRef.current) { posRef.current = clamp(posRef.current); setPos(posRef.current); } };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const down = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pos || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: pos, moved: false };
    dragged.current = false;
  }, [pos]);
  const move = useCallback((e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    d.moved = dragged.current = true;
    posRef.current = clamp({ r: d.from.r - dx, b: d.from.b - dy });
    setPos(posRef.current);
  }, []);
  const up = useCallback((e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.moved && posRef.current) localStorage.setItem(POS_KEY, JSON.stringify(posRef.current));
  }, []);

  if (hidden || !pos) return null;
  return (
    <button
      type="button"
      aria-label="Annoter la page"
      title={count > 0 ? `${count} trait${count > 1 ? 's' : ''} sur cette page` : undefined}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      // after a drag the click that follows the release must not open the toolbar; keyboard clicks never set `dragged`
      onClick={() => { if (dragged.current) { dragged.current = false; return; } onOpen(); }}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-40 flex items-center justify-center rounded-full text-white shadow-lg select-none cursor-grab active:cursor-grabbing outline-none focus-visible:ring-4 ring-[#d9b45f]"
      style={{
        width: SIZE, height: SIZE, right: pos.r, bottom: `calc(${pos.b}px + env(safe-area-inset-bottom))`,
        background: GREEN, touchAction: 'none', WebkitTouchCallout: 'none',
      }}
    >
      <Pencil size={24} aria-hidden />
      {count > 0 && (
        <span
          aria-hidden
          className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full bg-white border-2 flex items-center justify-center text-[11px] font-bold"
          style={{ borderColor: GREEN, color: GREEN }}
        >
          {count}
        </span>
      )}
    </button>
  );
}
