'use client';
import { useMemo } from 'react';
import Link from 'next/link';
import { fmtQty, levelLoads, overload, smoothedProfile, totalPerDay, LEVEL_LABEL, LEVELS, type LevelDays, type RevisionItem } from '@/lib/revision/schedule';
import { LEVEL_STYLE } from '@/lib/revision/level-style';
import { BRAND_INK } from '@/components/AppShell';

interface Props { items: RevisionItem[]; levelDays: LevelDays; today: string; cap?: number }

const SHORT = { nouveau: LEVEL_LABEL.nouveau, intermediaire: 'Interm.', ancien: LEVEL_LABEL.ancien };

/** « Minimum à lire par jour » of the revision programme: the total, the share of each level, and the spread over the coming days. */
export default function MinimumLoad({ items, levelDays, today, cap }: Props) {
  const data = useMemo(() => ({
    loads: levelLoads(items, levelDays),
    perDay: totalPerDay(items, levelDays),
    profile: smoothedProfile(items, levelDays, today, cap),
  }), [items, levelDays, today, cap]);
  const heavy = cap ? !overload(data.profile.perDay, cap).ok : data.profile.spread > 1;

  return (
    <section aria-labelledby="minimum-title" className="bg-surface rounded-2xl border border-line-soft p-4 shadow-card">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="minimum-title" className="text-[16px] font-bold text-ink">Minimum à lire par jour</h2>
        <span className="text-[18px] font-bold tabular-nums" style={{ color: BRAND_INK }}>≈ {fmtQty(Math.ceil(data.perDay * 10) / 10)} hizb</span>
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-2">
        {LEVELS.map((l) => {
          const load = data.loads.find((x) => x.level === l);
          return (
            <li key={l}>
              <Link
                href="/parametres"
                aria-label={`${LEVEL_LABEL[l]} : ${fmtQty(load?.perDay ?? 0)} hizb par jour, régler le cycle`}
                className="inline-flex items-center min-h-[32px] px-3 rounded-full text-[13px] font-semibold tabular-nums"
                style={{ background: LEVEL_STYLE[l].badgeBg, color: LEVEL_STYLE[l].badgeText }}
              >
                {SHORT[l]} {fmtQty(load?.perDay ?? 0)}
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[13px] text-ink-3">
        Sur les prochains jours : de <b>{fmtQty(data.profile.min)}</b> à <b>{fmtQty(data.profile.max)}</b> hizb par jour
        {heavy && <span className="text-danger"> — {cap ? 'maximum souvent dépassé' : 'écart élevé'}, voir Paramètres</span>}
      </p>
    </section>
  );
}
