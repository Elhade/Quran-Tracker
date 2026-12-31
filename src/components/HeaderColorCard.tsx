'use client';
import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useInkPrefs } from '@/store/useInkPrefs';
import { markColor, markLabel, MARK_COLORS } from '@/store/useMarksStore';
import { SURAHS } from '@/data/quran/surahs';
import { BRAND } from './AppShell';

/** Picker of the surah-banner colour (the page's own gold by default): used by Settings and by the reader's « Aa » panel. */
export function HeaderColorPicker({ borderTop = true }: { borderTop?: boolean }) {
  const { headerColor, setHeaderColor } = useInkPrefs();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={`Couleur du cartouche : ${headerColor ? markLabel(headerColor) : 'par défaut'}, changer`} className={`w-full min-h-[48px] flex items-center gap-3 text-left ${borderTop ? 'border-t border-line-soft' : ''}`}>
        <span className="w-[30px] h-[30px] rounded-full shrink-0 border border-line-soft bg-page-cartouche" style={headerColor ? { background: markColor(headerColor) } : undefined} />
        <b className="text-[14px]">{headerColor ? markLabel(headerColor) : 'Par défaut (or)'}</b>
        <span className="ml-auto" />
        {open ? <ChevronUp size={16} className="text-ink-3" aria-hidden /> : <ChevronDown size={16} className="text-ink-3" aria-hidden />}
      </button>
      {open && (
        <div className="pb-1">
          <div className="grid grid-cols-8 gap-1.5 pt-0.5 pb-2" role="radiogroup" aria-label="Couleur du cartouche">
            {MARK_COLORS.map((c) => (
              <button
                key={c.key} role="radio" aria-checked={headerColor === c.key} aria-label={c.label} title={c.label}
                onClick={() => { setHeaderColor(c.key); setOpen(false); }}
                className="w-full aspect-square min-h-6 rounded-md"
                style={{ background: markColor(c.key), boxShadow: headerColor === c.key ? `0 0 0 2px rgb(var(--qt-surface)), 0 0 0 4px ${BRAND}` : undefined }}
              />
            ))}
          </div>
          <button onClick={() => { setHeaderColor(null); setOpen(false); }} className="min-h-[44px] px-3 rounded-lg border border-line text-[13px] font-semibold">Revenir à la couleur par défaut</button>
        </div>
      )}
    </div>
  );
}

/** Settings › « Cartouche des sourates »: colour of the banner above the basmala. */
export default function HeaderColorCard({ className }: { className: string }) {
  const headerColor = useInkPrefs((s) => s.headerColor);
  return (
    <section className={className}>
      <h2 className="text-[17px] font-bold mb-1">Cartouche des sourates</h2>
      <p className="text-[13px] text-ink-3 mb-2">Couleur de l’en-tête de sourate, avant la basmala. Réglable aussi dans le bouton « Aa » du Coran.</p>
      <HeaderColorPicker />
      <p className="text-[12px] text-ink-3 mt-1">Aperçu : <span className="font-bold" style={{ color: headerColor ? markColor(headerColor) : 'rgb(var(--qt-page-cartouche))' }}>سورة {SURAHS[0].arabicName}</span></p>
    </section>
  );
}
