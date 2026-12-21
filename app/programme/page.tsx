'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, RefreshCw } from 'lucide-react';
import AppShell, { PageTitle } from '@/components/AppShell';
import LevelBadge from '@/components/LevelBadge';
import LateBadge from '@/components/LateBadge';
import MinimumLoad from '@/components/MinimumLoad';
import ReadingPlanCard from '@/components/ReadingPlanCard';
import ReadingPlanSheet from '@/components/ReadingPlanSheet';
import Toast, { useToast } from '@/components/Toast';
import { useRevisionStore } from '@/store/useRevisionStore';
import { useReadingStore } from '@/store/useReadingStore';
import { groupEmptyDays } from '@/lib/revision/program-view';
import {
  diffDays, formatCompact, formatWeekdayDay, programEntries, entryTitle, entryScope, lateProjection, relativeDays, simulate, sumPages, workloadLabel, todayISO,
} from '@/lib/revision/schedule';

const HORIZON = 14;
const TAB_KEY = 'qt:programme-tab';
type Tab = 'revision' | 'lecture';

/** Tab asked by the link (`#lecture`, `?onglet=lecture`), else the last one used. */
function initialTab(): Tab {
  const q = new URLSearchParams(window.location.search).get('onglet');
  if (window.location.hash === '#lecture' || q === 'lecture') return 'lecture';
  if (window.location.hash === '#revision' || q === 'revision') return 'revision';
  return localStorage.getItem(TAB_KEY) === 'lecture' ? 'lecture' : 'revision';
}

const TABS: { key: Tab; label: string; icon: typeof BookOpen }[] = [
  { key: 'revision', label: 'Révision', icon: RefreshCw },
  { key: 'lecture', label: 'Lecture', icon: BookOpen },
];

export default function ProgrammePage() {
  const { items, levelDays, plan } = useRevisionStore();
  const { plans, advanceCycles, resetCycle } = useReadingStore();
  const cap = plan.mode === 'auto' ? plan.maxHizbPerDay : undefined;
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState<Tab>('revision');
  const [sheet, setSheet] = useState<'create' | 'edit' | null>(null);
  const { toast, show, hide } = useToast();
  const today = todayISO();
  const reading = plans[0] ?? null;

  useEffect(() => {
    setTab(initialTab());
    advanceCycles();
    setMounted(true);
  }, [advanceCycles]);

  const choose = useCallback((t: Tab) => {
    setTab(t);
    localStorage.setItem(TAB_KEY, t);
    window.history.replaceState(null, '', t === 'lecture' ? '#lecture' : window.location.pathname);
  }, []);

  const days = useMemo(() => {
    const late = lateProjection(items, levelDays, today, cap);
    return simulate(items, levelDays, today, cap, HORIZON).map((d) => {
      const offset = diffDays(today, d.date);
      const entries = programEntries(d.items).map((e) => ({
        entry: e,
        lateDays: Math.max(0, ...e.members.filter((m) => d.caughtUp.has(m.id)).map((m) => (late.get(m.id)?.lateDays ?? 0) + offset)),
        advanced: d.advanced.has(e.lead.id),
      }));
      return { date: d.date, list: d.items, entries, empty: d.items.length === 0 };
    });
  }, [items, levelDays, today, cap]);
  const groups = useMemo(() => groupEmptyDays(days.map((d) => ({ date: d.date, empty: d.empty, data: d }))), [days]);

  return (
    <AppShell>
      <PageTitle sub={tab === 'lecture' ? 'Votre programme de lecture' : '14 prochains jours'}>Programme</PageTitle>

      <div role="tablist" aria-label="Type de programme" className="grid grid-cols-2 gap-1 p-1 mb-4 rounded-2xl bg-sunken max-w-[760px]">
        {TABS.map(({ key, label, icon: Icon }) => {
          const on = tab === key;
          return (
            <button
              key={key} role="tab" id={`tab-${key}`} aria-selected={on} aria-controls={`panel-${key}`} tabIndex={on ? 0 : -1}
              onClick={() => choose(key)}
              onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') choose(key === 'revision' ? 'lecture' : 'revision'); }}
              className={`min-h-[44px] rounded-xl flex items-center justify-center gap-2 text-[15px] font-semibold outline-none focus-visible:ring-2 ring-gold ${on ? 'bg-surface text-ink shadow-card dark:bg-line' : 'text-ink-3'}`}
            >
              <Icon size={17} aria-hidden /> {label}
            </button>
          );
        })}
      </div>

      {!mounted ? (
        <div aria-hidden className="max-w-[760px] space-y-3">
          <div className="h-40 rounded-2xl bg-sunken" />
          <div className="h-3 w-2/3 rounded bg-sunken" />
        </div>
      ) : tab === 'lecture' ? (
        <div role="tabpanel" id="panel-lecture" aria-labelledby="tab-lecture" className="max-w-[760px]">
          <ReadingPlanCard
            plan={reading} today={today}
            onCreate={() => setSheet('create')} onEdit={() => setSheet('edit')}
            onRestart={() => { if (reading) { resetCycle(reading.id); show({ text: 'Programme relancé depuis aujourd’hui' }); } }}
          />
        </div>
      ) : (
        <div role="tabpanel" id="panel-revision" aria-labelledby="tab-revision" className="max-w-[760px] space-y-4">
          <p className="text-[14px] text-ink-3">Révision des sourates apprises · {HORIZON} prochains jours</p>
          {items.length === 0 ? (
            <p className="text-[14px] text-ink-3">Ajoutez des sourates pour voir votre programme.</p>
          ) : (
            <>
              <MinimumLoad items={items} levelDays={levelDays} today={today} cap={cap} />
              {groups.map((g) => g.kind === 'empty' ? (
                <section key={g.from} className="bg-surface rounded-2xl border border-line-soft p-4 shadow-card">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-[16px] font-bold text-ink">{formatWeekdayDay(g.from)} – {formatCompact(g.to)}</h2>
                    <span className="text-[13px] text-ink-3">Rien de prévu</span>
                  </div>
                </section>
              ) : (
                <section key={g.date} className={`bg-surface rounded-2xl border p-4 shadow-card ${g.date === today ? 'border-brand-line' : 'border-line-soft'}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-[16px] font-bold text-ink">{g.date === today ? 'Aujourd’hui' : diffDays(today, g.date) === 1 ? 'Demain' : formatCompact(g.date)}</h2>
                    <span className="text-[13px] text-ink-3 shrink-0">{diffDays(today, g.date) <= 1 ? formatCompact(g.date) : relativeDays(diffDays(today, g.date))}</span>
                  </div>
                  {g.data.list.length === 0 ? (
                    <p className="mt-1 text-[13px] text-ink-3">Rien de prévu</p>
                  ) : (
                    <>
                      <p className="text-[13px] text-ink-3 tabular-nums">{g.data.entries.length} révision{g.data.entries.length > 1 ? 's' : ''} · ≈ {workloadLabel(sumPages(g.data.list))}</p>
                      <ul className="mt-2 divide-y divide-line-soft">
                        {g.data.entries.map(({ entry: e, lateDays, advanced }) => (
                          <li key={e.key} className="py-2.5">
                            <div className="flex items-start gap-3">
                              <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="font-semibold text-[15px] text-ink">{entryTitle(e)}</span>
                                <LevelBadge level={e.lead.level} />
                                {advanced && <span className="px-2.5 py-0.5 rounded-full text-[12px] font-semibold bg-gold-tint text-gold-ink">Avancée</span>}
                              </div>
                              <span className="shrink-0 text-[13px] text-ink-3 text-right tabular-nums">{entryScope(e)}</span>
                            </div>
                            {lateDays > 0 && <div className="mt-1.5"><LateBadge days={lateDays} /></div>}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </section>
              ))}
            </>
          )}
        </div>
      )}

      <ReadingPlanSheet
        open={sheet !== null}
        plan={sheet === 'edit' ? reading : null}
        replaceId={sheet === 'create' ? reading?.id ?? null : null}
        onClose={() => setSheet(null)}
        onDone={(r) => { setSheet(null); show({ text: r.text }); }}
      />
      <Toast toast={toast} onClose={hide} />
    </AppShell>
  );
}
