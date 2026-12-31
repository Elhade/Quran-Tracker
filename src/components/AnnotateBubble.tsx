'use client';
import { Circle, Eraser, Highlighter, Square, StickyNote, Underline } from 'lucide-react';
import ColorChip from './ColorChip';
import { markLabel, type MarkColor } from '@/store/useMarksStore';
import { useInkPrefs } from '@/store/useInkPrefs';
import { paletteFor } from '@/lib/coran/ink-usage';
import { SHAPES, type Shape } from '@/lib/coran/recognize';

export const SHAPE_ICON: Record<Shape, { icon: typeof Circle; label: string }> = {
  rond: { icon: Circle, label: 'Rond' }, carre: { icon: Square, label: 'Carré' }, souligne: { icon: Underline, label: 'Souligné' }, surligne: { icon: Highlighter, label: 'Surligné' }, trait: { icon: Underline, label: 'Trait' },
};

/** Segmented choice of the form (icons, labels kept for assistive technology). */
export function ShapePicker({ className = '' }: { className?: string }) {
  const { shape, setShape } = useInkPrefs();
  return (
    <div role="radiogroup" aria-label="Forme" className={`flex gap-1 ${className}`}>
      {SHAPES.map((s) => {
        const { icon: Icon, label } = SHAPE_ICON[s];
        return (
          <button key={s} role="radio" aria-checked={shape === s} aria-label={label} title={label} onClick={() => setShape(s)}
            className={`w-11 h-11 rounded-lg border flex items-center justify-center transition-colors text-ink ${shape === s ? '' : 'hover:bg-brand-tint hover:border-brand'}`}
            style={shape === s ? { background: 'rgb(var(--qt-brand))', borderColor: 'rgb(var(--qt-brand))', color: 'rgb(var(--qt-on-brand))' } : { borderColor: 'rgb(var(--qt-line))' }}>
            <Icon size={18} />
          </button>
        );
      })}
    </div>
  );
}

interface Props {
  /** screen box of the selection */
  box: { top: number; bottom: number; left: number; right: number };
  onColor: (c: MarkColor) => void;
  onRemove: () => void;
  onNote: () => void;
  /** the note is enabled once a colour has been applied to the words */
  canNote: boolean;
  /** colour already applied to the selection, shown as chosen */
  current?: MarkColor;
  onClose: () => void;
}

/** « Annoter » bubble: above the selection (else below), never covering it. A tap outside closes it. */
export default function AnnotateBubble({ box, onColor, onRemove, onNote, canNote, current, onClose }: Props) {
  const { mode, usage, shape, free } = useInkPrefs();
  const palette = paletteFor(mode, usage, free);
  const H = 160, W = Math.min(366, window.innerWidth - 16);
  const above = box.top - H - 10 >= 8;
  const top = above ? box.top - H - 10 : Math.min(box.bottom + 10, window.innerHeight - H - 72);
  const left = Math.max(8, Math.min(window.innerWidth - W - 8, (box.left + box.right) / 2 - W / 2));
  return (
    <>
      <div className="fixed inset-0 z-[55]" onPointerDown={(e) => { e.preventDefault(); onClose(); }} aria-hidden />
      <div role="dialog" aria-label="Annoter" className="fixed z-[56] rounded-2xl border border-line bg-surface p-3 shadow-card-lg space-y-3" style={{ top, left, width: W }}>
        <div className="flex gap-2">
          {palette.map(({ color, label }) => (
            <ColorChip key={color} color={color} label={label} aria={label ?? markLabel(color)} selected={current === color} onClick={() => onColor(color)} />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <ShapePicker />
          <span className="ml-auto" />
          <button onClick={onNote} disabled={!canNote} aria-label="Note" title={canNote ? 'Note' : 'Choisis d’abord une couleur'} className="w-11 h-11 rounded-lg border border-line text-ink flex items-center justify-center hover:bg-brand-tint hover:border-brand disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:border-line"><StickyNote size={18} /></button>
          <button onClick={onRemove} aria-label="Retirer les annotations" title="Retirer" className="w-11 h-11 rounded-lg border border-line flex items-center justify-center text-danger"><Eraser size={18} /></button>
        </div>
        <p className="sr-only">Forme actuelle : {SHAPE_ICON[shape].label}</p>
      </div>
    </>
  );
}
