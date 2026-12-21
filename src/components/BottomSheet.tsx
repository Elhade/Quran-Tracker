'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  /** Scrolling body and fixed footer: the children lay themselves out in a column that fills the panel. */
  children: React.ReactNode;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
/** Leave animation (ms): the panel stays mounted this long after `open` turns false. */
const LEAVE_MS = 200;

/**
 * Sheet that rises from the bottom (a centred dialog on desktop). Closes on the cross, the veil or Escape; focus stays
 * inside while it is open and goes back to where it was. Rendered in <body>.
 */
export default function BottomSheet({ open, title, onClose, children }: Props) {
  const titleId = useId();
  const [mounted, setMounted] = useState(false);
  const [present, setPresent] = useState(false);
  const [shown, setShown] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (open) {
      setPresent(true);
      const frame = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(frame);
    }
    setShown(false);
    const timer = setTimeout(() => setPresent(false), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open || !present) return;
    const back = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (!document.querySelector('[role="alertdialog"]')) onClose(); return; }
      if (e.key !== 'Tab' || !panel.current) return;
      const list = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      back?.focus?.();
    };
    // the focus moves once, when the panel appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, present]);

  if (!mounted || !present) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center">
      <div
        aria-hidden
        onClick={onClose}
        className={`absolute inset-0 bg-scrim transition-opacity duration-200 motion-reduce:duration-150 ${shown ? 'opacity-100' : 'opacity-0'}`}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative flex flex-col w-full max-h-[92dvh] rounded-t-3xl bg-surface shadow-float transition-[transform,opacity] duration-[280ms] ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-opacity motion-reduce:duration-150 lg:w-[480px] lg:max-h-[88dvh] lg:rounded-3xl ${shown ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 motion-reduce:translate-y-0 lg:translate-y-4'}`}
      >
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-line lg:hidden" />
        <div className="flex items-center gap-3 px-5 pt-3 pb-2 shrink-0">
          <h2 id={titleId} className="text-[18px] font-bold text-ink">{title}</h2>
          <button ref={closeBtn} type="button" onClick={onClose} aria-label="Fermer" className="ml-auto -mr-2 w-11 h-11 rounded-xl flex items-center justify-center text-ink-2 outline-none focus-visible:ring-2 ring-gold">
            <X size={22} aria-hidden />
          </button>
        </div>
        <div className="flex flex-col flex-1 min-h-0">{children}</div>
      </div>
    </div>,
    document.body
  );
}
