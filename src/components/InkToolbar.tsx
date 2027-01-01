'use client';
import { useState } from 'react';
import { X, Eraser, Eye, EyeOff, FileX2, Trash2, Undo2 } from 'lucide-react';
import ColorChip from './ColorChip';
import { useMarksStore, marksOfSurah, markColor, markLabel } from '@/store/useMarksStore';
import { SURAHS } from '@/data/quran/quran-structure';
import { BRAND, BRAND_INK } from './AppShell';
import ConfirmModal from './ConfirmModal';
import { useInkPrefs } from '@/store/useInkPrefs';
import { paletteFor } from '@/lib/coran/ink-usage';
import { ShapePicker } from './AnnotateBubble';
import type { Sink, Tool } from './InkLayer';

interface Props { page: number; tool: Tool; setTool: (t: Tool | null) => void; sink?: Sink }

const btn = 'h-11 min-w-11 px-2 rounded-lg border flex items-center justify-center gap-1.5 text-[13px] font-semibold disabled:opacity-40';

/** Show / hide the marks already drawn on the pages (to read without them). */
export function MarksToggle({ hidden, setHidden }: { hidden: boolean; setHidden: (h: boolean) => void }) {
  return (
    <button onClick={() => setHidden(!hidden)} aria-pressed={hidden} aria-label={hidden ? 'Afficher mes traits' : 'Masquer mes traits'} className={`${btn} bg-surface border-line-soft`} style={{ color: BRAND_INK }}>
      {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  );
}

/** Bottom panel over the page: colours, eraser, bin, undo and validation. Opened by the floating pen button (InkFab). */
export default function InkToolbar({ page, tool, setTool, sink }: Props) {
  const stored = useMarksStore((s) => s.marks[page]) ?? [];
  const { marks, remove: removeStored, clear: clearStored } = useMarksStore();
  // teacher on a student's page: undo and bin act on the annotations written to the student's book, never on the local marks
  const strokes = sink ? sink.strokes : stored;
  const remove = (p: number, ids: string[]) => (sink ? sink.remove(ids) : removeStored(p, ids));
  const clear = (pages: number[]) => (sink ? sink.remove(strokes.map((s) => s.id)) : clearStored(pages));
  const [confirm, setConfirm] = useState<'page' | 'sourate' | null>(null);
  // every surah of the page can be erased on its own
  const onPage = SURAHS.filter((sr) => page >= sr.pageStart && page <= sr.pageEnd).map((sr) => ({ sr, ...marksOfSurah(marks, sr.number) }));
  const off = 'bg-surface border-line-soft';
  const { mode, usage, free } = useInkPrefs();
  const palette = paletteFor(mode, usage, free);

  return (
    <div role="toolbar" aria-label="Stylet" className="fixed inset-x-0 bottom-0 z-50 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-canvas border-t border-line-soft shadow-[0_-6px_20px_rgba(0,0,0,0.08)] lg:left-[244px]">
    <div className="mx-auto flex max-w-[520px] flex-wrap items-center gap-1.5">
      {/* row 1: colours; row 2: eraser, bin, undo */}
      <div className="flex gap-1.5 w-full">
        {palette.map(({ color, label }) => (
          <ColorChip key={color} color={color} label={label} aria={label ?? markLabel(color)} selected={tool === color} onClick={() => setTool(color)} />
        ))}
      </div>
      <ShapePicker className="w-full" />
      <div className="flex gap-1.5 w-full">
        <button onClick={() => setTool('gomme')} aria-pressed={tool === 'gomme'} aria-label="Gomme" className={`${btn} flex-1 ${tool === 'gomme' ? 'bg-brand-tint' : off}`} style={{ borderColor: tool === 'gomme' ? BRAND : undefined }}>
          <Eraser size={18} />
        </button>
        <button onClick={() => setConfirm(sink ? 'page' : 'sourate')} disabled={sink ? !strokes.length : !onPage.some((o) => o.count)} aria-label={sink ? 'Effacer mes annotations de la page' : 'Effacer toute la sourate'} className={`${btn} flex-1 ${off} text-danger`}>
          <Trash2 size={18} />
        </button>
        <button onClick={() => remove(page, [strokes[strokes.length - 1].id])} disabled={!strokes.length} aria-label="Annuler le dernier trait" className={`${btn} flex-1 ${off}`}>
          <Undo2 size={18} />
        </button>
        <button onClick={() => setTool(null)} aria-label="Fermer le stylet" className={`${btn} flex-1 text-on-brand`} style={{ background: BRAND, borderColor: BRAND }}>
          <X size={20} />
        </button>
      </div>
      {/* second level of the eraser: its own row, once there are enough strokes to make it worthwhile */}
      {tool === 'gomme' && strokes.length > 2 && (
        <div className="w-full flex">
          <button onClick={() => setConfirm('page')} className={`${btn} ${off} px-3 text-danger`}>
            <FileX2 size={18} /> Toute la page
          </button>
        </div>
      )}
      {confirm === 'page' && (
        <ConfirmModal title={`Effacer la page ${page} ?`} onClose={() => setConfirm(null)} actions={[{ label: 'Effacer la page', onConfirm: () => clear([page]) }]}>
          {strokes.length} trait{strokes.length > 1 ? 's' : ''} sur cette page. Cette action est définitive.
        </ConfirmModal>
      )}
      {confirm === 'sourate' && (
        <ConfirmModal
          title={onPage.length > 1 ? 'Effacer quelle sourate ?' : `Effacer ${onPage[0].sr.name} ?`}
          onClose={() => setConfirm(null)}
          actions={onPage.map(({ sr, pages, count }) => ({
            label: `${sr.name} (${count} trait${count > 1 ? 's' : ''})`,
            onConfirm: () => pages.forEach((p) => remove(p.page, p.ids)),
            disabled: !count,
          }))}
        >
          Les traits de la sourate sont effacés sur toutes ses pages. Cette action est définitive.
        </ConfirmModal>
      )}
    </div>
    </div>
  );
}
