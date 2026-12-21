'use client';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';

export interface DeleteAction { label: string; onConfirm: () => void; disabled?: boolean }

interface Props {
  title: string;
  children: React.ReactNode;
  actions: DeleteAction[];
  onClose: () => void;
}

/** Deletion dialog: every destructive action of the app goes through it. Mounted only while open. */
export default function ConfirmModal({ title, children, actions, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // in <body>: a sticky parent would otherwise keep the dialog under the navigation bar
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div role="alertdialog" aria-modal="true" aria-label={title} className="relative w-full max-w-[380px] rounded-3xl bg-white p-5 text-center shadow-2xl">
        <div className="w-12 h-12 mx-auto mb-3 rounded-full flex items-center justify-center bg-[#fde8e8] text-[#b42318]"><Trash2 size={22} /></div>
        <h2 className="text-[18px] font-bold text-[#14202b] mb-1">{title}</h2>
        <div className="text-[14px] text-[#6b7683] mb-4">{children}</div>
        <div className="space-y-2">
          {actions.map((a) => (
            <button
              key={a.label} disabled={a.disabled}
              onClick={() => { a.onConfirm(); onClose(); }}
              className="w-full py-3 rounded-xl text-[15px] font-semibold text-white bg-[#b42318] disabled:opacity-35"
            >
              {a.label}
            </button>
          ))}
          <button autoFocus onClick={onClose} className="w-full py-3 rounded-xl text-[15px] font-semibold border border-[#e1ddd3] text-[#2b3643]">
            Annuler
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
