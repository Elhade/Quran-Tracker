'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Pencil } from 'lucide-react';

const POS_KEY = 'qt:ink-fab-pos';
/** The microphone button (same behaviour, its own saved position) sits just above the pen by default. */
export const MIC_POS_KEY = 'qt:mic-fab-pos';
/**
 * Button size, gap kept to the screen edges, and height of the mobile bottom bar (AppShell) the button stays above.
 * `bottom` is measured above the safe area (env(safe-area-inset-bottom) is added when rendering, as the bar adds it too).
 */
const SIZE = 56;
const MARGIN = 12;
const MOBILE_NAV = 72;
const SIDEBAR = 244;
/** Pointer travel (px) from which a press becomes a drag instead of a tap. */
const DRAG_THRESHOLD = 6;

/** Distances (px) from the right and bottom edges of the viewport: they survive a resize or a rotation better than x / y. */
interface Pos { r: number; b: number }

/** Bottom safe area (home indicator) in px, measured once: it only changes with the orientation. */
let safeBottom: number | null = null;
function bottomInset(): number {
  if (safeBottom === null) {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;bottom:0;left:0;visibility:hidden;pointer-events:none;padding-bottom:env(safe-area-inset-bottom, 0px)';
    document.body.appendChild(probe);
    safeBottom = parseFloat(getComputedStyle(probe).paddingBottom) || 0;
    probe.remove();
  }
  return safeBottom;
}

/** Height (px) of the page header that is on screen (mobile header or desktop top bar): the button never goes over it. */
function headerHeight(): number {
  const headers = Array.from(document.querySelectorAll<HTMLElement>('[data-app-header]'));
  return headers.find((h) => h.offsetParent !== null || getComputedStyle(h).position === 'fixed')?.offsetHeight ?? 0;
}

/** Keep the button on screen, clear of the sidebar (desktop), of the bottom bar (mobile) and of the header (it holds the menu button). */
function clamp(p: Pos, size = SIZE): Pos {
  const desktop = window.matchMedia('(min-width: 1024px)').matches;
  const minR = MARGIN;
  const maxR = Math.max(minR, window.innerWidth - size - MARGIN - (desktop ? SIDEBAR : 0));
  const minB = MARGIN + (desktop ? 0 : MOBILE_NAV);
  const maxB = Math.max(minB, window.innerHeight - size - bottomInset() - headerHeight() - MARGIN);
  return { r: Math.min(maxR, Math.max(minR, p.r)), b: Math.min(maxB, Math.max(minB, p.b)) };
}

function readPos(key: string): Pos | null {
  try {
    const p = JSON.parse(localStorage.getItem(key) || 'null');
    return p && Number.isFinite(p.r) && Number.isFinite(p.b) ? { r: p.r, b: p.b } : null;
  } catch { return null; }
}

interface Props {
  /** strokes drawn on the page being read (microphone: audios not heard yet) */
  count: number;
  /** true while the toolbar is open: the button gives way to it */
  hidden: boolean;
  /** extra height (px) above the bottom edge for the first position only (e.g. a sticky action bar) */
  lift?: number;
  onOpen: () => void;
  /** microphone variant: other icon, label, size, saved position */
  variant?: 'pen' | 'mic';
}

/**
 * Round pen button floating over the reader. A tap opens the toolbar; pressing and moving drags it anywhere on screen.
 * The position is kept on this device only (it depends on the screen size).
 */
export default function InkFab({ count, hidden, lift = 0, onOpen, variant = 'pen' }: Props) {
  const mic = variant === 'mic';
  const size = mic ? 48 : SIZE;
  const key = mic ? MIC_POS_KEY : POS_KEY;
  const [pos, setPos] = useState<Pos | null>(null);
  const drag = useRef<{ id: number; x: number; y: number; from: Pos; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const posRef = useRef<Pos | null>(null);

  useEffect(() => {
    const first = () => { const base = clamp({ r: MARGIN + 4, b: 0 }, size); return clamp({ ...base, b: base.b + lift + (mic ? SIZE + 12 : 0) }, size); };
    const start = clamp(readPos(key) ?? first(), size);
    posRef.current = start;
    setPos(start);
    // the default position is computed once; later changes of `lift` must not move a button the user placed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const onResize = () => { safeBottom = null; if (posRef.current) { posRef.current = clamp(posRef.current, size); setPos(posRef.current); } };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [size]);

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
    posRef.current = clamp({ r: d.from.r - dx, b: d.from.b - dy }, size);
    setPos(posRef.current);
  }, [size]);
  const up = useCallback((e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.moved && posRef.current) localStorage.setItem(key, JSON.stringify(posRef.current));
  }, [key]);

  if (hidden || !pos) return null;
  return (
    <button
      type="button"
      aria-label={mic ? (count > 0 ? `Audio de la page, ${count} non écouté${count > 1 ? 's' : ''}` : 'Audio de la page') : count > 0 ? `Annoter la page, ${count} trait${count > 1 ? 's' : ''}` : 'Annoter la page'}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      // after a drag the click that follows the release must not open the toolbar; keyboard clicks never set `dragged`
      onClick={() => { if (dragged.current) { dragged.current = false; return; } onOpen(); }}
      onContextMenu={(e) => e.preventDefault()}
      className={`fixed z-40 flex items-center justify-center rounded-full shadow-lg ${mic ? 'bg-surface text-brand-ink border-[1.5px] border-brand' : 'bg-brand text-on-brand'} dark:shadow-[0_0_0_1px_rgba(255,255,255,0.14),0_8px_20px_rgba(0,0,0,0.6)] select-none cursor-grab active:cursor-grabbing outline-none focus-visible:ring-4 ring-gold`}
      style={{
        width: size, height: size, right: pos.r, bottom: `calc(${pos.b}px + env(safe-area-inset-bottom))`,
        touchAction: 'none', WebkitTouchCallout: 'none',
      }}
    >
      {mic ? <Mic size={22} aria-hidden /> : <Pencil size={24} aria-hidden />}
      {count > 0 && (
        <span
          aria-hidden
          className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full bg-surface text-brand-ink border-2 border-brand flex items-center justify-center text-[12px] font-bold"
        >
          {count}
        </span>
      )}
    </button>
  );
}
