'use client';
import { useEffect, useMemo, useState } from 'react';
import AppShell, { PageTitle } from '@/components/AppShell';
import LevelBadge from '@/components/LevelBadge';
import { useRevisionStore } from '@/store/useRevisionStore';
import { addDays, formatLong, programEntries, entryTitle, entryScope, projectedDates, relativeDays, sortProgram, sumPages, todaysItems, workloadLabel, todayISO, diffDays } from '@/lib/revision/schedule';

const HORIZON = 14;

export default function ProgrammePage() {
  const { items, levelDays } = useRevisionStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const today = todayISO();

  const days = useMemo(() => {
    return Array.from({ length: HORIZON }, (_, i) => {
      const date = addDays(today, i);
      const list = date === today
        ? todaysItems(items, today)
        : sortProgram(items.filter((it) => projectedDates(it, levelDays, today, HORIZON).includes(date)));
      return { date, list, entries: programEntries(list) };
    });
  }, [items, levelDays, today]);

  return (
    <AppShell>
      <PageTitle sub="14 prochains jours">Programme</PageTitle>
      {mounted && items.length === 0 && <p className="text-[14px] text-[#6b7683]">Ajoutez des sourates pour voir votre programme.</p>}
      <div className="space-y-4 max-w-[760px]">
        {mounted && items.length > 0 && days.map(({ date, list, entries }) => (
          <section key={date} className="bg-white rounded-2xl border border-black/5 p-4 shadow-sm">
            <div className="flex items-baseline justify-between mb-2">
              <h2 className="text-[16px] font-bold">{formatLong(date)}</h2>
              <span className="text-[13px] text-[#6b7683]">{relativeDays(diffDays(today, date))} · {entries.length} révision{entries.length > 1 ? 's' : ''}{list.length > 0 && ` · ≈ ${workloadLabel(sumPages(list))}`}</span>
            </div>
            {list.length === 0 ? (
              <p className="text-[13px] text-[#8a939e]">Rien de prévu</p>
            ) : (
              <ul className="divide-y divide-[#eee9df]">
                {entries.map((e) => (
                  <li key={e.key} className="flex items-center gap-3 py-2.5">
                    <span className="font-semibold text-[15px]">{entryTitle(e)}</span>
                    <LevelBadge level={e.lead.level} />
                    <span className="ml-auto text-[13px] text-[#6b7683] text-right">{entryScope(e)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </AppShell>
  );
}
