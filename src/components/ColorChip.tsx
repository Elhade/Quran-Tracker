'use client';
import { markColor, type MarkColor } from '@/store/useMarksStore';

/** Colour chip shared by the pen toolbar and the long-press bubble: a dot (bigger when chosen) over its label, coloured frame when chosen. */
export default function ColorChip({ color, label, aria, selected, onClick }: { color: MarkColor; label?: string; aria: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button" onClick={onClick} aria-pressed={selected} aria-label={aria}
      className="h-11 flex-1 min-w-0 px-0 rounded-lg border bg-surface flex flex-col items-center justify-center text-[13px] font-semibold disabled:opacity-40"
      style={{ borderColor: selected ? markColor(color) : 'rgb(var(--qt-line-soft))', borderWidth: selected ? 2 : 1 }}
    >
      <span className={`rounded-full shrink-0 ${selected ? 'w-5 h-5' : 'w-3.5 h-3.5'}`} style={{ background: markColor(color) }} />
      {label && <span className="text-[10px] font-medium leading-tight text-ink-3">{label}</span>}
    </button>
  );
}
