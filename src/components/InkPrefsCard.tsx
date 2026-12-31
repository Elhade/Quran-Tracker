'use client';
import { AlertTriangle } from 'lucide-react';
import { useInkPrefs } from '@/store/useInkPrefs';
import { markColor, MARK_COLORS } from '@/store/useMarksStore';
import { INK_USAGES, duplicateUses } from '@/lib/coran/ink-usage';
import { BRAND, BRAND_INK } from './AppShell';

/** Settings › Annotations: free colours or colours tied to a use (spec V4 § 3.1). Changing mode never alters strokes already drawn. */
export default function InkPrefsCard({ className }: { className: string }) {
  const { mode, usage, setMode, setUsageColor, straighten, setStraighten } = useInkPrefs();
  const dup = duplicateUses(usage);
  const seg = (m: 'libre' | 'usage', label: string) => (
    <button
      key={m} onClick={() => setMode(m)} aria-pressed={mode === m}
      className="flex-1 h-11 rounded-lg border text-[13px] font-semibold"
      style={mode === m ? { background: 'rgb(var(--qt-brand-tint))', borderColor: BRAND, color: BRAND_INK } : { borderColor: 'rgb(var(--qt-line-soft))' }}
    >
      {label}
    </button>
  );
  return (
    <section className={className}>
      <h2 className="text-[17px] font-bold mb-1">Annotations</h2>
      <p className="text-[13px] text-ink-3 mb-3">
        « Couleurs libres » : sept encres sans sens imposé. « Couleurs d’usage » : une couleur par fonction (oublié, prononciation, harakat, tajwid). Changer de mode ne modifie aucun trait déjà tracé.
      </p>
      <div className="flex gap-2 mb-3" role="group" aria-label="Mode des couleurs">
        {seg('libre', 'Couleurs libres')}
        {seg('usage', 'Couleurs d’usage')}
      </div>
      {mode === 'usage' && (
        <>
          <ul className="divide-y divide-line-soft">
            {INK_USAGES.map((u) => (
              <li key={u.key} className="py-2.5 flex items-center gap-3">
                <span className="flex-1 text-[14px] font-semibold">{u.label}</span>
                <div className="flex gap-1" role="radiogroup" aria-label={`Couleur : ${u.label}`}>
                  {MARK_COLORS.map((c) => (
                    <button
                      key={c.key} role="radio" aria-checked={usage[u.key] === c.key} aria-label={c.label} onClick={() => setUsageColor(u.key, c.key)}
                      className="w-9 h-9 rounded-full flex items-center justify-center border"
                      style={{ borderColor: usage[u.key] === c.key ? markColor(c.key) : 'transparent', borderWidth: 2 }}
                    >
                      <span className="w-5 h-5 rounded-full" style={{ background: markColor(c.key) }} />
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          {dup.length > 0 && (
            <p className="mt-2 flex items-start gap-2 text-[13px] text-danger" role="alert">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              Deux fonctions ont la même couleur : {dup.map((k) => INK_USAGES.find((u) => u.key === k)!.short).join(', ')}.
            </p>
          )}
        </>
      )}
      <label className="mt-3 flex items-start gap-3 min-h-[44px] text-[14px]">
        <input type="checkbox" className="mt-0.5 w-5 h-5" checked={straighten} onChange={(e) => setStraighten(e.target.checked)} />
        <span><b>Redresser mes tracés</b><span className="block text-[13px] text-ink-3">Un cercle, un trait ou un gribouillis sur le texte devient une annotation nette sur les mots. Désactivé : le tracé brut est conservé.</span></span>
      </label>
    </section>
  );
}
