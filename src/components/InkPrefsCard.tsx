'use client';
import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useInkPrefs } from '@/store/useInkPrefs';
import { markColor, markLabel, MARK_COLORS, type MarkColor } from '@/store/useMarksStore';
import { INK_USAGES, duplicateUses, FREE_SLOTS } from '@/lib/coran/ink-usage';
import { BRAND, BRAND_INK } from './AppShell';

/** Switch (role="switch") of the settings, as drawn in the planche 3. */
function Switch({ on, label, onChange, className = '' }: { on: boolean; label: string; onChange: (v: boolean) => void; className?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className={`w-full min-h-[44px] flex items-center gap-3 text-left text-[14px] ${className}`}>
      <span className="flex-1">{label}</span>
      <span className="relative shrink-0 w-[46px] h-7 rounded-full transition-colors" style={{ background: on ? BRAND : 'rgb(var(--qt-line))' }}>
        <i className="absolute top-[3px] w-[22px] h-[22px] rounded-full bg-white transition-all" style={on ? { right: 3 } : { left: 3 }} />
      </span>
    </button>
  );
}

/** Settings › Annotations: free colours or colours tied to a use, picked in the 32-colour palette (spec V4 § 3.1). Changing mode never alters strokes already drawn. */
export default function InkPrefsCard({ className }: { className: string }) {
  const { mode, usage, free, tajwidCounts, longPress, livePreview, setLivePreview, straighten, setMode, setUsageColor, setFreeColor, setTajwidCounts, setLongPress, setStraighten } = useInkPrefs();
  const [open, setOpen] = useState(-1);
  const dup = duplicateUses(usage);
  const rows: { key: string; label: string; hint: string; color: MarkColor; set: (c: MarkColor) => void }[] =
    mode === 'usage'
      ? INK_USAGES.map((u) => ({
          key: u.key, label: u.label, color: usage[u.key], set: (c) => setUsageColor(u.key, c),
          hint: u.key === 'tajwid' ? (tajwidCounts ? 'compte comme faute' : 'ne compte pas') : u.key === 'oublie' ? 'mot oublié · faute' : 'faute',
        }))
      : Array.from({ length: FREE_SLOTS }, (_, i) => ({ key: `libre${i}`, label: `Couleur ${i + 1}`, hint: 'sans sens', color: free[i], set: (c: MarkColor) => setFreeColor(i, c) }));
  const seg = (m: 'libre' | 'usage', label: string) => (
    <button
      key={m} onClick={() => { setMode(m); setOpen(-1); }} aria-pressed={mode === m}
      className="flex-1 h-11 rounded-lg border text-[13px] font-semibold"
      style={mode === m ? { background: 'rgb(var(--qt-brand-tint))', borderColor: BRAND, color: BRAND_INK } : { borderColor: 'rgb(var(--qt-line-soft))' }}
    >
      {label}
    </button>
  );
  return (
      <section className={className}>
        <h2 className="text-[17px] font-bold mb-2">Annotations · couleurs</h2>
        <div className="flex gap-2" role="group" aria-label="Mode des couleurs">
          {seg('libre', 'Libres')}
          {seg('usage', 'D’usage')}
        </div>
        <p className="text-[13px] text-ink-3 mt-2 mb-1">
          {mode === 'libre'
            ? 'Vous choisissez vous-même vos 5 couleurs, sans sens imposé. Touchez une ligne pour changer sa couleur.'
            : 'Vous choisissez la couleur de chaque fonction. Touchez la ligne Tajwid pour décider si le tajwid compte comme faute.'}
        </p>
        {rows.map((r, i) => (
          <div key={r.key} className="border-t border-line-soft">
            <button
              type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}
              aria-label={`${r.label} : ${markLabel(r.color)}, changer`}
              className="w-full min-h-[48px] flex items-center gap-3 text-left"
            >
              <span className="w-[30px] h-[30px] rounded-full shrink-0 border border-line-soft" style={{ background: markColor(r.color) }} />
              <b className="text-[14px]">{r.label}</b>
              <span className="ml-auto text-[12px] text-ink-3">{r.hint}</span>
              {open === i ? <ChevronUp size={16} className="text-ink-3" aria-hidden /> : <ChevronDown size={16} className="text-ink-3" aria-hidden />}
            </button>
            {mode === 'usage' && r.key === 'tajwid' && open === i && (
              <div className="rounded-[10px] bg-canvas px-3 mb-1.5"><Switch on={tajwidCounts} label="Compter le tajwid comme faute" onChange={setTajwidCounts} /></div>
            )}
            {open === i && (
              <div className="grid grid-cols-8 gap-1.5 pt-0.5 pb-2.5" role="radiogroup" aria-label={`Couleur : ${r.label}`}>
                {MARK_COLORS.map((c) => (
                  <button
                    key={c.key} role="radio" aria-checked={r.color === c.key} aria-label={c.label} title={c.label}
                    onClick={() => { r.set(c.key); setOpen(-1); }}
                    className="w-full aspect-square min-h-8 rounded-lg"
                    style={{ background: markColor(c.key), boxShadow: r.color === c.key ? `0 0 0 2px rgb(var(--qt-surface)), 0 0 0 4px ${BRAND}` : undefined }}
                  />
                ))}
              </div>
            )}
          </div>
        ))}
        {mode === 'usage' && dup.length > 0 && (
          <p className="mt-2 text-[12px] rounded-lg px-2 py-1.5" role="alert" style={{ background: 'rgb(var(--qt-gold-tint))', color: 'rgb(var(--qt-gold-ink))' }}>
            Deux fonctions ont la même couleur : elles seront difficiles à distinguer ({dup.map((k) => INK_USAGES.find((u) => u.key === k)!.short).join(', ')}).
          </p>
        )}
        <div className="mt-3 pt-1 border-t border-line-soft">
          <Switch on={straighten} label="Redresser mes tracés" onChange={setStraighten} />
          <Switch on={longPress} label="Appui long pour annoter un mot" onChange={setLongPress} className="border-t border-line-soft" />
          <Switch on={livePreview} label="Aperçu des mots pendant la sélection" onChange={setLivePreview} className="border-t border-line-soft" />
          <p className="text-[12px] text-ink-3 pt-1.5">Une annotation est dessinée sous le texte : elle ne change jamais la couleur des lettres.</p>
        </div>
      </section>
  );
}
