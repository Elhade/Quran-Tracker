'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Trash2 } from 'lucide-react';
import { useMarksStore, marksOfSurah } from '@/store/useMarksStore';
import { SURAHS } from '@/data/quran/quran-structure';
import ConfirmModal from './ConfirmModal';

interface Target { title: string; text: string; label: string; run: () => void }

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

/** Settings: erase the stylet strokes by page, by surah, or all at once. */
export default function MarksCard({ className }: { className: string }) {
  const marks = useMarksStore((s) => s.marks);
  const { clear, remove } = useMarksStore.getState();
  const [open, setOpen] = useState<number | null>(null);
  const [target, setTarget] = useState<Target | null>(null);

  const rows = SURAHS.map((s) => ({ surah: s, ...marksOfSurah(marks, s.number) })).filter((r) => r.count > 0);
  const allPages = Object.keys(marks).map(Number);
  const total = allPages.reduce((n, p) => n + marks[p].length, 0);

  const trash = (label: string, onClick: () => void) => (
    <button onClick={onClick} aria-label={label} className="w-10 h-10 shrink-0 rounded-lg flex items-center justify-center text-[#a31d1d] hover:bg-[#fde8e8]">
      <Trash2 size={17} />
    </button>
  );

  return (
    <section className={className}>
      <h2 className="text-[17px] font-bold mb-1">Traits du stylet</h2>
      <p className="text-[13px] text-[#6b7683] mb-3">
        {total === 0 ? 'Aucun trait sur les pages du Coran.' : `${plural(total, 'trait')} sur ${plural(allPages.length, 'page')}. Touche une sourate pour voir ses pages.`}
      </p>

      <ul className="divide-y divide-[#eee9df]">
        {rows.map(({ surah, pages, count }) => {
          const expanded = open === surah.number;
          return (
            <li key={surah.number} className="py-1">
              <div className="flex items-center gap-2">
                <button onClick={() => setOpen(expanded ? null : surah.number)} aria-expanded={expanded} className="flex-1 min-w-0 flex items-center gap-2 py-2 text-left">
                  <ChevronDown size={16} className={`shrink-0 text-[#8a939e] transition-transform ${expanded ? 'rotate-180' : ''}`} />
                  <span className="text-[15px] font-semibold truncate">{surah.name}</span>
                  <span className="ml-auto shrink-0 text-[13px] text-[#6b7683]">{plural(count, 'trait')} · {pages.length} p</span>
                </button>
                {trash(`Effacer les traits de ${surah.name}`, () => setTarget({
                  title: `Effacer ${surah.name} ?`,
                  text: `${plural(count, 'trait')} sur ${plural(pages.length, 'page')}.`,
                  label: 'Effacer la sourate', run: () => pages.forEach((p) => remove(p.page, p.ids)),
                }))}
              </div>
              {expanded && (
                <ul className="mb-2 ml-6 rounded-xl bg-[#faf8f3] divide-y divide-[#eee9df]">
                  {pages.map(({ page: p, ids }) => (
                    <li key={p} className="flex items-center gap-2 pl-3">
                      <Link href={`/coran?page=${p}`} className="flex-1 text-[14px] font-medium">Page {p}</Link>
                      <span className="text-[13px] text-[#6b7683]">{plural(ids.length, 'trait')}</span>
                      {trash(`Effacer la page ${p}`, () => setTarget({
                        title: `Effacer la page ${p} ?`, text: `${plural(ids.length, 'trait')} de ${surah.name} sur cette page.`, label: 'Effacer', run: () => remove(p, ids),
                      }))}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      {total > 0 && (
        <button
          onClick={() => setTarget({ title: 'Effacer tous les traits ?', text: `${plural(total, 'trait')} sur ${plural(allPages.length, 'page')}.`, label: 'Tout effacer', run: () => clear(allPages) })}
          className="mt-3 px-4 py-2.5 rounded-xl text-[14px] font-semibold border border-[#f4c9c6] text-[#a31d1d]"
        >
          Effacer tous les traits
        </button>
      )}

      {target && (
        <ConfirmModal title={target.title} onClose={() => setTarget(null)} actions={[{ label: target.label, onConfirm: target.run }]}>
          {target.text} Cette action est définitive.
        </ConfirmModal>
      )}
    </section>
  );
}
