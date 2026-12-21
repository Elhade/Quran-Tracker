'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { X } from 'lucide-react';
import type { NavEntry } from '@/components/AppShell';

interface Props {
  id: string;
  open: boolean;
  entries: NavEntry[];
  isActive: (href: string) => boolean;
  date: string;
  /** brand shown at the top of the panel */
  brand: React.ReactNode;
  onClose: () => void;
  /** element that opened the menu: it takes the focus back on close */
  opener: React.RefObject<HTMLElement>;
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
/** Leave animation (ms): the panel stays mounted this long after `open` turns false. */
const LEAVE_MS = 200;
/** Horizontal swipe (px) to the right that closes the panel. */
const SWIPE_CLOSE = 60;

/**
 * Right-hand drawer with every entry of the desktop sidebar. Closes on the cross, the veil, Escape, a swipe to the
 * right or the choice of an entry; focus stays inside while it is open and returns to the opener afterwards.
 * Rendered in <body> so that the page below can be made `inert`.
 */
export default function MobileMenu({ id, open, entries, isActive, date, brand, onClose, opener }: Props) {
  const [mounted, setMounted] = useState(false);
  const [present, setPresent] = useState(false);
  const [shown, setShown] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (open) {
      setPresent(true);
      // one frame in the closed position first, so that the transition has something to run from
      const frame = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(frame);
    }
    setShown(false);
    const timer = setTimeout(() => setPresent(false), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [open]);

  // the panel is mounted one render after `open`: the focus moves in once it exists
  useEffect(() => {
    if (!open || !present) return;
    closeBtn.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const back = opener.current;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !panel.current) return;
      const nodes = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!nodes.length) return;
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      // after the page below is no longer `inert` (AppShell lifts it in its own effect, which runs after this cleanup)
      setTimeout(() => back?.focus(), 0);
    };
  }, [open, present, onClose, opener]);

  if (!mounted || !present) return null;

  const motion = 'transition-[transform,opacity] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-opacity motion-reduce:duration-150';
  return createPortal(
    <div className="lg:hidden fixed inset-0 z-[60]">
      <div
        aria-hidden
        onClick={onClose}
        className={`absolute inset-0 bg-scrim transition-opacity duration-200 ${shown ? 'opacity-100' : 'opacity-0'}`}
      />
      <div
        ref={panel}
        id={id}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        onTouchStart={(e) => { swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchMove={(e) => {
          const s = swipe.current;
          if (!s) return;
          const dx = e.touches[0].clientX - s.x, dy = Math.abs(e.touches[0].clientY - s.y);
          if (dx > SWIPE_CLOSE && dx > dy * 1.5) { swipe.current = null; onClose(); }
        }}
        onTouchEnd={() => { swipe.current = null; }}
        className={`absolute inset-y-0 right-0 flex w-[86%] max-w-[336px] flex-col bg-surface shadow-float px-3 pt-[max(0.875rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] ${motion} ${
          shown ? 'translate-x-0 opacity-100 duration-[260ms]' : 'translate-x-full opacity-100 motion-reduce:translate-x-0 motion-reduce:opacity-0 duration-200'
        }`}
      >
        <div className="flex items-center pl-2.5 pr-1 pb-3.5 mb-2.5 border-b border-line-soft">
          {brand}
          <button
            ref={closeBtn}
            type="button"
            onClick={onClose}
            aria-label="Fermer le menu"
            className="ml-auto w-11 h-11 rounded-xl flex items-center justify-center text-ink-2 outline-none focus-visible:ring-2 ring-gold"
          >
            <X size={24} aria-hidden />
          </button>
        </div>

        <nav aria-label="Menu principal" className="flex flex-col gap-0.5">
          {entries.map(({ href, label, hint, icon: Icon, separated }) => {
            const on = isActive(href);
            return (
              <div key={href}>
                {separated && <div className="h-px bg-line-soft mx-3 my-2.5" />}
                <Link
                  href={href}
                  onClick={onClose}
                  aria-current={on ? 'page' : undefined}
                  className={`flex items-center gap-3.5 min-h-[52px] px-3 py-2 rounded-xl outline-none focus-visible:ring-2 ring-gold ${on ? 'bg-brand-tint' : 'hover:bg-sunken'}`}
                >
                  <span className="w-9 h-9 rounded-[10px] flex items-center justify-center text-brand-ink shrink-0"><Icon size={20} aria-hidden /></span>
                  <span className="min-w-0">
                    <span className="block text-[16px] font-semibold text-ink">{label}</span>
                    {hint && <span className="block mt-0.5 text-[13px] text-ink-3">{hint}</span>}
                  </span>
                </Link>
              </div>
            );
          })}
        </nav>

        <div className="mt-auto px-3 text-[13px] text-ink-3">{date}</div>
      </div>
    </div>,
    document.body
  );
}
