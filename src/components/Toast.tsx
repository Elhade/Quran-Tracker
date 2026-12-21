'use client';
import { useCallback, useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';

export interface ToastData { text: string; action?: { label: string; run: () => void } }

/** One message at a time, gone after `ms`. */
export function useToast(ms = 5000) {
  const [toast, setToast] = useState<ToastData | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), ms);
    return () => clearTimeout(t);
  }, [toast, ms]);
  const show = useCallback((t: ToastData) => setToast(t), []);
  const hide = useCallback(() => setToast(null), []);
  return { toast, show, hide };
}

/** Confirmation above the bottom bar (below it on desktop). */
export default function Toast({ toast, onClose, top = false }: { toast: ToastData | null; onClose: () => void; /** at the top of the screen, when the bottom holds an action bar */ top?: boolean }) {
  if (!toast) return null;
  return (
    <div className={`fixed inset-x-0 z-[55] flex justify-center px-4 ${top ? 'top-[calc(5rem+env(safe-area-inset-top))] lg:top-20' : 'bottom-[calc(5.5rem+env(safe-area-inset-bottom))] lg:bottom-6'} lg:pl-[260px] pointer-events-none`}>
      <div role="status" className="pointer-events-auto flex items-center gap-2 max-w-[420px] w-full rounded-xl border border-brand-line bg-brand-tint pl-3 pr-1 py-1.5 text-[14px] text-brand-ink shadow-float">
        <Check size={16} className="shrink-0" aria-hidden />
        <span className="flex-1 min-w-0 py-1.5">{toast.text}</span>
        {toast.action && (
          <button type="button" onClick={() => { toast.action!.run(); onClose(); }} className="shrink-0 min-h-[44px] px-2 rounded-lg font-semibold underline">{toast.action.label}</button>
        )}
        <button type="button" onClick={onClose} aria-label="Fermer" className="shrink-0 w-11 h-11 flex items-center justify-center rounded-lg"><X size={16} aria-hidden /></button>
      </div>
    </div>
  );
}
