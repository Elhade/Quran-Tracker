'use client';
import Link from 'next/link';
import { BookOpen, Check } from 'lucide-react';
import { readingStatus, type ReadingPlan } from '@/lib/reading/plan';
import { formatPageRuns, readingPlanName, readingView } from '@/lib/reading/view';

/** Reading programme of the day, on its own card: never mixed with the revision list. */
export default function ReadingHomeCard({ plan, today, className = '' }: { plan: ReadingPlan; today: string; className?: string }) {
  const status = readingStatus(plan, today);
  const view = readingView(plan, status);
  const href = view.screen === 'finished' ? '/programme#lecture' : `/coran?lecture=${encodeURIComponent(plan.id)}`;
  return (
    <section aria-labelledby="home-reading" className={`bg-surface rounded-2xl border border-line-soft p-4 lg:p-5 shadow-card ${className}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="home-reading" className="text-[18px] lg:text-[20px] font-bold text-ink flex items-center gap-2">
          <BookOpen size={18} className="text-brand-ink shrink-0" aria-hidden /> Lecture
        </h2>
        <Link href="/programme#lecture" className="text-[13px] font-semibold text-brand-ink min-h-[44px] -my-3 flex items-center">Programme</Link>
      </div>
      <p className="text-[13px] text-ink-3 mt-0.5">{readingPlanName(plan.scope)} · jour {view.dayNumber} / {plan.cycleDays}</p>
      {view.screen === 'finished' ? (
        <p className="mt-3 flex items-center gap-2 text-[15px] font-semibold text-ink"><Check size={17} className="text-brand-ink" aria-hidden /> Programme terminé</p>
      ) : (
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="text-[26px] font-bold leading-none text-brand-ink tabular-nums">{view.partTotal} <span className="text-[15px] font-semibold">page{view.partTotal > 1 ? 's' : ''}</span></span>
          <span className="text-[13px] text-ink-3 tabular-nums">{formatPageRuns(status.todayPages)} · {view.partRead} / {view.partTotal} lues</span>
        </div>
      )}
      <Link
        href={href}
        className={`mt-3 w-full min-h-[48px] rounded-xl text-[15px] font-bold flex items-center justify-center gap-2 ${view.dayDone || view.screen === 'finished' ? 'bg-surface text-brand-ink border border-brand-line' : 'bg-brand text-on-brand'}`}
      >
        {view.screen === 'finished' ? 'Voir le programme' : view.dayDone ? <><Check size={17} aria-hidden /> Part du jour lue · continuer</> : view.partRead > 0 ? 'Reprendre la part du jour' : 'Lire la part du jour'}
      </Link>
    </section>
  );
}
