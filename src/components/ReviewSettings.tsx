'use client';
import { useState } from 'react';
import { pageOfVerse } from '@/data/quran/quran-structure';
import { useRevisionStore } from '@/store/useRevisionStore';
import { reviewSpans, type ReviewMode, type RevisionItem, type VerseSpan } from '@/lib/revision/schedule';
import { BRAND, BRAND_INK } from './AppShell';
import NumberField from './NumberField';

const MODES: { key: ReviewMode; label: string }[] = [
  { key: 'hizb', label: 'Par hizb' },
  { key: 'tout', label: 'Tout d’un coup' },
  { key: 'moitie', label: 'Moitié' },
  { key: 'tiers', label: 'Tiers' },
  { key: 'quart', label: 'Quart' },
];

/** « Révision » tab of a long block already in a board: how to revise it, then fine-tune each part. */
export default function ReviewSettings({ item, onSaved }: { item: RevisionItem; onSaved: () => void }) {
  const setRevision = useRevisionStore((s) => s.setRevision);
  const [mode, setMode] = useState<ReviewMode>(item.revise?.mode ?? 'hizb');
  const [own, setOwn] = useState<VerseSpan[] | undefined>(item.revise?.spans);
  const spans = reviewSpans(item, { mode, spans: own });

  // parts stay contiguous: moving the boundary before part `k` moves the end of part k - 1 with it
  const moveStart = (k: number, verse: number) =>
    setOwn(spans.map(([f, t], i): VerseSpan => (i === k - 1 ? [f, verse - 1] : i === k ? [verse, t] : [f, t])));
  const field = 'w-16 px-2 py-1.5 rounded-lg border border-line bg-surface text-[16px] text-center text-ink disabled:bg-canvas disabled:text-ink-3';

  return (
    <div>
          <div className="text-[14px] font-semibold mb-1.5">Comment veux-tu la réviser ?</div>
          <div className="grid grid-cols-3 gap-2 mb-3">
            {MODES.map((m) => (
              <button
                key={m.key}
                onClick={() => { setMode(m.key); setOwn(undefined); }}
                className={`px-2 py-2 rounded-xl border text-[13px] font-medium ${mode === m.key ? 'text-on-brand' : 'bg-surface text-ink border-line'}`}
                style={mode === m.key ? { background: BRAND, borderColor: BRAND } : undefined}
              >
                {m.label}
              </button>
            ))}
          </div>

          <ul className="space-y-2 mb-3">
            {spans.map(([f, t], k) => (
              <li key={k} className="rounded-xl bg-canvas px-3 py-2">
                <div className="flex items-baseline justify-between text-[13px] mb-1">
                  <span className="font-semibold">{spans.length > 1 ? `Partie ${k + 1}` : 'En une fois'}</span>
                  <span className="text-ink-3">{pageOfVerse(item.surahNumber, t) - pageOfVerse(item.surahNumber, f) + 1} p</span>
                </div>
                <div className="flex items-center gap-2 text-[13px] text-ink-3">
                  <span>Verset</span>
                  <NumberField aria-label={`Partie ${k + 1}, premier verset`} disabled={k === 0} min={k ? spans[k - 1][0] + 1 : f} max={t} value={f} onCommit={(n) => moveStart(k, n)} className={field} />
                  <span>à</span>
                  <NumberField aria-label={`Partie ${k + 1}, dernier verset`} disabled={k === spans.length - 1} min={f} max={k < spans.length - 1 ? spans[k + 1][1] - 1 : t} value={t} onCommit={(n) => moveStart(k + 1, n + 1)} className={field} />
                </div>
              </li>
            ))}
          </ul>

          {own && (
            <button onClick={() => setOwn(undefined)} className="mb-3 text-[13px] font-semibold" style={{ color: BRAND_INK }}>
              Revenir au découpage proposé
            </button>
          )}
          <button
            onClick={() => { setRevision(item.id, mode === 'hizb' && !own ? undefined : { mode, spans: own }); onSaved(); }}
            className="w-full py-3 rounded-xl border text-[15px] font-semibold"
            style={{ borderColor: BRAND, color: BRAND_INK }}
          >
            Valider le découpage
          </button>
    </div>
  );
}
