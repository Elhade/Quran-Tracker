'use client';
import { useState } from 'react';
import { Check, Eraser, Eye, EyeOff, FileX2, PenLine, Trash2, Undo2 } from 'lucide-react';
import { useMarksStore, marksOfSurah, MARK_COLORS } from '@/store/useMarksStore';
import { SURAHS } from '@/data/quran/quran-structure';
import { GREEN } from './AppShell';
import ConfirmModal from './ConfirmModal';
import type { Tool } from './InkLayer';

interface Props { page: number; tool: Tool | null; setTool: (t: Tool | null) => void; hidden: boolean; setHidden: (h: boolean) => void }

const btn = 'h-10 min-w-10 px-2 rounded-lg border flex items-center justify-center gap-1.5 text-[13px] font-semibold disabled:opacity-40';

/** Pen, colours, eraser, undo and visibility of the marks of a page. */
export default function InkToolbar({ page, tool, setTool, hidden, setHidden }: Props) {
  const strokes = useMarksStore((s) => s.marks[page]) ?? [];
  const { marks, remove, clear } = useMarksStore();
  const [confirm, setConfirm] = useState<'page' | 'sourate' | null>(null);
  // every surah of the page can be erased on its own
  const onPage = SURAHS.filter((sr) => page >= sr.pageStart && page <= sr.pageEnd).map((sr) => ({ sr, ...marksOfSurah(marks, sr.number) }));
  const off = 'bg-white border-[#ece8df]';
  const toggle = (
    <button onClick={() => setHidden(!hidden)} aria-pressed={hidden} aria-label={hidden ? 'Afficher mes traits' : 'Masquer mes traits'} className={`${btn} ${off}`} style={{ color: GREEN }}>
      {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  );

  if (!tool) {
    return (
      <div className="flex gap-2 mr-auto">
        <button onClick={() => { setHidden(false); setTool('rouge'); }} className={`${btn} ${off}`} style={{ color: GREEN }}>
          <PenLine size={18} /> Stylet{strokes.length > 0 && ` · ${strokes.length}`}
        </button>
        {strokes.length > 0 && toggle}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 w-full">
      {/* row 1: colours; row 2: eraser, bin, undo */}
      <div className="flex gap-1.5 w-full">
        {MARK_COLORS.map((c) => (
          <button
            key={c.key} onClick={() => setTool(c.key)} aria-pressed={tool === c.key}
            aria-label={c.label}
            className={`${btn} bg-white flex-1 !min-w-0 !px-0`} style={{ borderColor: tool === c.key ? c.hex : '#ece8df', borderWidth: tool === c.key ? 2 : 1 }}
          >
            <span className={`rounded-full shrink-0 ${tool === c.key ? 'w-5 h-5' : 'w-3.5 h-3.5'}`} style={{ background: c.hex }} />
          </button>
        ))}
      </div>
      <div className="flex gap-1.5 w-full">
        <button onClick={() => setTool('gomme')} aria-pressed={tool === 'gomme'} aria-label="Gomme" className={`${btn} flex-1 ${tool === 'gomme' ? 'bg-[#e6f1ec]' : off}`} style={{ borderColor: tool === 'gomme' ? GREEN : undefined }}>
          <Eraser size={18} />
        </button>
        <button onClick={() => setConfirm('sourate')} disabled={!onPage.some((o) => o.count)} aria-label="Effacer toute la sourate" className={`${btn} flex-1 ${off} text-[#a31d1d]`}>
          <Trash2 size={18} />
        </button>
        <button onClick={() => remove(page, [strokes[strokes.length - 1].id])} disabled={!strokes.length} aria-label="Annuler le dernier trait" className={`${btn} flex-1 ${off}`}>
          <Undo2 size={18} />
        </button>
        <button onClick={() => setTool(null)} className={`${btn} flex-1 text-white`} style={{ background: GREEN, borderColor: GREEN }}>
          <Check size={18} /> OK
        </button>
      </div>
      {/* second level of the eraser: its own row, once there are enough strokes to make it worthwhile */}
      {tool === 'gomme' && strokes.length > 2 && (
        <div className="w-full flex">
          <button onClick={() => setConfirm('page')} className={`${btn} ${off} px-3 text-[#a31d1d]`}>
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
  );
}
