'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMarksStore, markColor, MARK_COLORS } from '@/store/useMarksStore';
import { formatShort } from '@/lib/revision/schedule';
import { HARD_FROM_STROKES, pageDifficulty } from '@/lib/revision/stats';
import { SURAHS } from '@/data/quran/quran-structure';

const LIMIT = 8;

/** Follow-up of the stylet marks: the pages with the most errors first. */
export default function MarkedPages({ className }: { className: string }) {
  const marks = useMarksStore((s) => s.marks);
  const [mounted, setMounted] = useState(false);
  const [all, setAll] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const pages = Object.entries(marks)
    .map(([page, strokes]) => ({ page: Number(page), strokes, last: strokes.map((s) => s.date).sort().slice(-1)[0] }))
    .sort((a, b) => b.strokes.length - a.strokes.length || a.page - b.page);

  return (
    <section className={className}>
      <h2 className="text-[17px] font-bold mb-1">Mes erreurs marquées</h2>
      <p className="text-[12px] text-ink-3 mb-1">Une page devient difficile à partir de {HARD_FROM_STROKES} traits.</p>
      {pages.length === 0 ? (
        <p className="text-[13px] text-ink-3">Dans le lecteur Coran, utilise le stylet pour entourer ou souligner tes erreurs : elles apparaîtront ici.</p>
      ) : (
        <ul className="divide-y divide-line-soft">
          {(all ? pages : pages.slice(0, LIMIT)).map(({ page, strokes, last }) => (
            <li key={page}>
              <Link href={`/coran?page=${page}`} className="flex items-center gap-3 py-2.5 text-[14px]">
                <span className="font-semibold">Page {page}</span>
                <span className="text-ink-3 truncate">{SURAHS.filter((s) => s.pageStart <= page).slice(-1)[0]?.name}</span>
                {pageDifficulty(strokes.length) === 'difficile' && <span className="px-2 py-0.5 rounded-full text-[12px] font-semibold shrink-0" style={{ background: 'rgb(var(--qt-danger-tint))', color: 'rgb(var(--qt-danger))' }}>difficile</span>}
                <span className="ml-auto flex items-center gap-2.5 shrink-0">
                  {MARK_COLORS.map((c) => {
                    const n = strokes.filter((s) => s.color === c.key).length;
                    return n > 0 && (
                      <span key={c.key} className="flex items-center gap-1" title={c.label}>
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: markColor(c.key) }} />{n}
                      </span>
                    );
                  })}
                  <span className="text-[12px] text-ink-3 w-14 text-right">{formatShort(last)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {pages.length > LIMIT && (
        <button onClick={() => setAll((v) => !v)} className="mt-2 text-[13px] font-semibold text-brand-ink">
          {all ? 'Réduire' : `Voir les ${pages.length} pages`}
        </button>
      )}
    </section>
  );
}
