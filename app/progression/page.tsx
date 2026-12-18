'use client';
import { useEffect, useMemo, useState } from 'react';
import AppShell, { PageTitle, GREEN } from '@/components/AppShell';
import { useRevisionStore } from '@/store/useRevisionStore';
import { LEVELS, LEVEL_LABEL, LEVEL_STYLE, addDays, currentStreak, formatShort, regularity, todayISO } from '@/lib/revision/schedule';

export default function ProgressionPage() {
  const items = useRevisionStore((s) => s.items);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const today = todayISO();

  const s = useMemo(() => {
    const perDay = new Map<string, number>();
    items.forEach((i) => i.history.forEach((d) => perDay.set(d, (perDay.get(d) ?? 0) + 1)));
    const last14 = Array.from({ length: 14 }, (_, k) => { const d = addDays(today, k - 13); return { d, n: perDay.get(d) ?? 0 }; });
    return {
      total: Array.from(perDay.values()).reduce((a, b) => a + b, 0),
      activeDays: perDay.size,
      streak: currentStreak(items, today),
      reg: regularity(items, today),
      last14,
      max: Math.max(1, ...last14.map((x) => x.n)),
    };
  }, [items, today]);

  const card = (label: string, value: string) => (
    <div className="bg-white rounded-2xl border border-black/5 p-5 shadow-sm">
      <div className="text-[13px] text-[#6b7683]">{label}</div>
      <div className="text-[28px] font-bold leading-tight">{value}</div>
    </div>
  );

  return (
    <AppShell>
      <PageTitle>Progression</PageTitle>
      {mounted && (
        <div className="space-y-5 max-w-[900px]">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-5">
            {card('Régularité (14 j)', `${s.reg} %`)}
            {card('Série en cours', `${s.streak} j`)}
            {card('Jours actifs', String(s.activeDays))}
            {card('Révisions totales', String(s.total))}
          </div>

          <section className="bg-white rounded-2xl border border-black/5 p-5 shadow-sm">
            <h2 className="text-[17px] font-bold mb-4">Révisions des 14 derniers jours</h2>
            <div className="flex items-end gap-1.5 h-32">
              {s.last14.map(({ d, n }) => (
                <div key={d} className="flex-1 flex flex-col items-center justify-end h-full" title={`${formatShort(d)} : ${n}`}>
                  <div className="w-full rounded-t-md" style={{ height: n ? `${(n / s.max) * 100}%` : 3, background: n ? GREEN : '#e8ecef' }} />
                </div>
              ))}
            </div>
            <div className="flex justify-between text-[11px] text-[#8a939e] mt-1.5"><span>{formatShort(s.last14[0].d)}</span><span>Aujourd’hui</span></div>
          </section>

          <section className="bg-white rounded-2xl border border-black/5 p-5 shadow-sm">
            <h2 className="text-[17px] font-bold mb-3">Répartition par niveau</h2>
            <div className="space-y-2">
              {LEVELS.map((l) => (
                <div key={l} className="flex items-center gap-3 text-[14px]">
                  <span className="w-3 h-3 rounded-full" style={{ background: LEVEL_STYLE[l].dot }} />
                  <span className="w-32">{LEVEL_LABEL[l]}</span>
                  <b>{items.filter((i) => i.level === l).length}</b>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}
