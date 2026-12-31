'use client';
import { useState } from 'react';
import { Check, Eraser, Eye, EyeOff, FileX2, Trash2, Undo2 } from 'lucide-react';
import { useMarksStore, marksOfSurah, markColor, MARK_COLORS } from '@/store/useMarksStore';
import { SURAHS } from '@/data/quran/quran-structure';
import { BRAND, BRAND_INK } from './AppShell';
import ConfirmModal from './ConfirmModal';
import { useInkPrefs } from '@/store/useInkPrefs';
import { paletteFor } from '@/lib/coran/ink-usage';
import { ShapePicker } from './AnnotateBubble';
import type { Tool } from './InkLayer';

interface Props { page: number; tool: Tool; setTool: (t: Tool | null) => void }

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
export default function InkToolbar({ page, tool, setTool }: Props) {
  const strokes = useMarksStore((s) => s.marks[page]) ?? [];
  const { marks, remove, clear } = useMarksStore();
  const [confirm, setConfirm] = useState<'page' | 'sourate' | null>(null);
  // every surah of the page can be erased on its own
  const onPage = SURAHS.filter((sr) => page >= sr.pageStart && page <= sr.pageEnd).map((sr) => ({ sr, ...marksOfSurah(marks, sr.number) }));
  const off = 'bg-surface border-line-soft';
  const { mode, usage } = useInkPrefs();
  const palette = paletteFor(mode, usage, MARK_COLORS.map((c) => c.key));

  return (
    <div role="toolbar" aria-label="Stylet" className="fixed inset-x-0 bottom-0 z-50 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-canvas border-t border-line-soft shadow-[0_-6px_20px_rgba(0,0,0,0.08)] lg:left-[244px]">
    <div className="mx-auto flex max-w-[520px] flex-wrap items-center gap-1.5">
      {/* row 1: colours; row 2: eraser, bin, undo */}
      <div className="flex gap-1.5 w-full">
        {palette.map(({ color, label }) => (
          <button
            key={color} onClick={() => setTool(color)} aria-pressed={tool === color}
            aria-label={label ?? MARK_COLORS.find((c) => c.key === color)?.label}
            className={`${btn} bg-surface flex-1 !min-w-0 !px-0 flex-col !gap-0`} style={{ borderColor: tool === color ? markColor(color) : 'rgb(var(--qt-line-soft))', borderWidth: tool === color ? 2 : 1 }}
          >
            <span className={`rounded-full shrink-0 ${tool === color ? 'w-5 h-5' : 'w-3.5 h-3.5'}`} style={{ background: markColor(color) }} />
            {label && <span className="text-[10px] font-medium leading-tight text-ink-3">{label}</span>}
          </button>
        ))}
      </div>
      <ShapePicker className="w-full" />
      <div className="flex gap-1.5 w-full">
        <button onClick={() => setTool('gomme')} aria-pressed={tool === 'gomme'} aria-label="Gomme" className={`${btn} flex-1 ${tool === 'gomme' ? 'bg-brand-tint' : off}`} style={{ borderColor: tool === 'gomme' ? BRAND : undefined }}>
          <Eraser size={18} />
        </button>
        <button onClick={() => setConfirm('sourate')} disabled={!onPage.some((o) => o.count)} aria-label="Effacer toute la sourate" className={`${btn} flex-1 ${off} text-danger`}>
          <Trash2 size={18} />
        </button>
        <button onClick={() => remove(page, [strokes[strokes.length - 1].id])} disabled={!strokes.length} aria-label="Annuler le dernier trait" className={`${btn} flex-1 ${off}`}>
          <Undo2 size={18} />
        </button>
        <button onClick={() => setTool(null)} className={`${btn} flex-1 text-on-brand`} style={{ background: BRAND, borderColor: BRAND }}>
          <Check size={18} /> OK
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
