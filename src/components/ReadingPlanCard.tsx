'use client';
import Link from 'next/link';
import { BookOpen, Check, Clock, Info, Pencil, Plus, RefreshCw } from 'lucide-react';
import { readingStatus, type ReadingPlan } from '@/lib/reading/plan';
import {
  formatPageRuns, pastReadingDays, readingPlanMeta, readingPlanName, readingView, upcomingReadingDays, type ReadingDay,
} from '@/lib/reading/view';
import { formatWeekdayDay } from '@/lib/revision/schedule';

interface Props {
  plan: ReadingPlan | null;
  today: string;
  onCreate: () => void;
  onEdit: () => void;
  onRestart: () => void;
}

const card = 'bg-surface rounded-2xl border border-line-soft p-4 shadow-card';
const eyebrow = 'text-[12px] font-bold uppercase tracking-[0.06em] text-ink-3';

function Tile({ label, children, tone }: { label: string; children: React.ReactNode; tone?: 'late' }) {
  return (
    <div className={`rounded-xl px-3 py-2.5 ${tone === 'late' ? 'bg-late-tint text-late' : 'bg-sunken text-ink'}`}>
      <div className={`text-[12px] font-semibold ${tone === 'late' ? 'text-late' : 'text-ink-3'}`}>{label}</div>
      <div className="mt-1 text-[22px] font-bold leading-none tabular-nums">{children}</div>
    </div>
  );
}

function DayRow({ day, kind }: { day: ReadingDay; kind: 'next' | 'past' }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      {kind === 'next' ? (
        <span aria-hidden className="w-6 h-6 rounded-full border-2 border-line shrink-0" />
      ) : day.complete ? (
        <span aria-hidden className="w-6 h-6 rounded-full bg-brand-tint text-brand-ink flex items-center justify-center shrink-0"><Check size={14} /></span>
      ) : (
        <span aria-hidden className="w-6 h-6 rounded-full bg-late-tint text-late flex items-center justify-center shrink-0"><Clock size={14} /></span>
      )}
      <span className="font-semibold text-[15px] text-ink">{formatWeekdayDay(day.date)}</span>
      {kind === 'past' && <span className="text-[13px] text-ink-3 tabular-nums">{day.read} / {day.planned} p.</span>}
      <span className="ml-auto text-[13px] text-ink-3 text-right tabular-nums">
        {day.pages.length ? formatPageRuns(day.pages) : '—'}{kind === 'next' && ` · ${day.planned} p.`}
      </span>
      <span className="sr-only">{kind === 'past' ? (day.complete ? 'Terminé' : 'Partiel') : 'À venir'}</span>
    </li>
  );
}

/** Empty state, ongoing / late / overdue plan, and finished cycle of the « Lecture » tab. */
export default function ReadingPlanCard({ plan, today, onCreate, onEdit, onRestart }: Props) {
  if (!plan) {
    return (
      <section className={`${card} px-5 py-7 text-center`}>
        <div className="w-14 h-14 mx-auto rounded-2xl bg-brand-tint text-brand-ink flex items-center justify-center mb-4"><BookOpen size={26} aria-hidden /></div>
        <h2 className="text-[18px] font-bold text-ink mb-1">Aucun programme de lecture</h2>
        <p className="text-[14px] text-ink-3 mb-5 max-w-[320px] mx-auto">Choisissez des sourates ou des juz et une durée de 1 à 30 jours. Les pages sont réparties jour par jour.</p>
        <button type="button" onClick={onCreate} className="w-full min-h-[48px] rounded-xl bg-brand text-on-brand text-[15px] font-bold flex items-center justify-center gap-2">
          <Plus size={18} aria-hidden /> Créer un programme de lecture
        </button>
        <p className="mt-3 text-[13px] text-ink-3">Aussi possible depuis la page Coran.</p>
      </section>
    );
  }

  const status = readingStatus(plan, today);
  const view = readingView(plan, status);
  const name = readingPlanName(plan.scope);

  if (view.screen === 'finished') {
    return (
      <section className={`${card} px-5 py-6 text-center`}>
        <div className="w-14 h-14 mx-auto rounded-2xl bg-brand-tint text-brand-ink flex items-center justify-center mb-4"><Check size={26} aria-hidden /></div>
        <h2 className="text-[18px] font-bold text-ink mb-1">Programme terminé</h2>
        <p className="text-[14px] text-ink-3 mb-5">{name} · {status.pagesTotal} pages en {plan.cycleDays} jour{plan.cycleDays > 1 ? 's' : ''}</p>
        <button type="button" onClick={onRestart} className="w-full min-h-[48px] rounded-xl bg-brand text-on-brand text-[15px] font-bold flex items-center justify-center gap-2">
          <RefreshCw size={17} aria-hidden /> Relancer le même programme
        </button>
        <button type="button" onClick={onCreate} className="mt-1 w-full min-h-[48px] text-[15px] font-semibold text-brand-ink">Créer un autre programme</button>
      </section>
    );
  }

  const next = upcomingReadingDays(plan, status, today);
  const past = pastReadingDays(plan, today);
  const lateTile = view.screen === 'late' || view.screen === 'overdue';
  const lead = status.todayPages;

  return (
    <>
      <section className={card}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className={eyebrow}>Programme de lecture</div>
            <h2 className="mt-1 text-[20px] font-bold leading-tight text-ink">{name}</h2>
            <p className="mt-1 text-[13px] text-ink-3">{readingPlanMeta(plan)}</p>
          </div>
          <button type="button" onClick={onEdit} aria-label="Modifier le programme" className="-mt-1 -mr-2 w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-brand-ink outline-none focus-visible:ring-2 ring-gold">
            <Pencil size={18} aria-hidden />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div role="progressbar" aria-label="Pages lues" aria-valuemin={0} aria-valuemax={100} aria-valuenow={view.percent} className="flex-1 h-2 rounded-full bg-sunken overflow-hidden">
            <div className="h-full rounded-full bg-brand" style={{ width: `${view.percent}%` }} />
          </div>
          <span className="text-[13px] text-ink-2 tabular-nums">{view.percent} %</span>
        </div>

        <div className={`mt-3 grid gap-2 ${lateTile ? 'grid-cols-3' : 'grid-cols-2'}`}>
          <Tile label="Jour">{view.dayNumber} <span className="text-[13px] font-medium text-ink-3">/ {plan.cycleDays}</span></Tile>
          <Tile label="Pages lues">{status.pagesDone} <span className="text-[13px] font-medium text-ink-3">/ {status.pagesTotal}</span></Tile>
          {lateTile && <Tile label="Retard" tone="late">{view.screen === 'overdue' ? status.pagesTotal - status.pagesDone : status.lateBy} <span className="text-[13px] font-medium">p.</span></Tile>}
        </div>

        <div className="mt-3 rounded-2xl bg-brand-tint border border-brand-line p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[16px] font-bold text-ink flex items-center gap-1.5">
              {view.dayDone && <Check size={17} className="text-brand-ink" aria-hidden />}
              {view.dayDone ? 'Part du jour lue' : 'Part du jour'}
            </h3>
            <span className="text-[13px] font-semibold text-brand-ink tabular-nums">{formatPageRuns(lead)}</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-[34px] font-bold leading-none text-brand-ink tabular-nums">{view.partTotal} <span className="text-[16px] font-semibold">page{view.partTotal > 1 ? 's' : ''}</span></span>
            <span className="text-[13px] text-ink-3 tabular-nums">{view.partRead} / {view.partTotal} lues</span>
          </div>
          <Link
            href={`/coran?lecture=${encodeURIComponent(plan.id)}`}
            className={`mt-3 w-full min-h-[48px] rounded-xl text-[15px] font-bold flex items-center justify-center gap-2 ${view.dayDone ? 'bg-surface text-brand-ink border border-brand-line' : 'bg-brand text-on-brand'}`}
          >
            <BookOpen size={18} aria-hidden /> {view.dayDone ? 'Continuer à lire' : view.partRead > 0 ? 'Reprendre la part du jour' : 'Lire la part du jour'}
          </Link>
        </div>

        {view.lateNote && (
          <p className="mt-3 flex items-start gap-2 text-[13px] text-ink-2">
            <Info size={15} className="mt-0.5 shrink-0 text-ink-3" aria-hidden /> {view.lateNote}
          </p>
        )}
      </section>

      {next.length > 0 && (
        <section className="mt-5">
          <h3 className={`${eyebrow} px-1 mb-2`}>À venir</h3>
          <ul className={`${card} py-1 divide-y divide-line-soft`}>{next.map((d) => <DayRow key={d.date} day={d} kind="next" />)}</ul>
        </section>
      )}
      {past.length > 0 && (
        <section className="mt-5">
          <h3 className={`${eyebrow} px-1 mb-2`}>Jours passés</h3>
          <ul className={`${card} py-1 divide-y divide-line-soft`}>{past.map((d) => <DayRow key={d.date} day={d} kind="past" />)}</ul>
        </section>
      )}
    </>
  );
}
