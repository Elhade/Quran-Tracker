'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Check, ChevronDown, ChevronUp, Flame, Target } from 'lucide-react';
import AppShell, { PageTitle, BRAND, BRAND_INK } from '@/components/AppShell';
import MarkedPages from '@/components/MarkedPages';
import ReadingCalendar from '@/components/ReadingCalendar';
import { useRevisionStore } from '@/store/useRevisionStore';
import { useMarksStore, type MarkColor } from '@/store/useMarksStore';
import { useInkPrefs } from '@/store/useInkPrefs';
import { countsAsFault } from '@/lib/coran/ink-usage';
import { HARD_FROM_STROKES, coverage, dailySeries, difficultySummary, entryStats, masteryOf, type Mastery, type SurahStat } from '@/lib/revision/stats';
import { LEVEL_LABEL, currentStreak, diffDays, fmtQty, formatShort, regularity, scopeLabel, todayISO } from '@/lib/revision/schedule';
import { LEVEL_STYLE } from '@/lib/revision/level-style';

const card = 'bg-surface rounded-2xl border border-line-soft p-5 shadow-card';
/** cards shown per board before "Voir les autres" (same compact cards as « Mes sourates ») */
const LIMIT = 4;
const DIFF_COLOR = { hard: 'rgb(var(--qt-danger))', watch: 'rgb(var(--qt-gold-ink))', clean: 'rgb(var(--qt-line))' };

/** Stacked bar: difficult pages / pages to watch / pages without stroke. 2px gaps, labelled by the counts beside it. */
function DifficultyBar({ s }: { s: SurahStat }) {
  const parts = [
    { k: 'hard', n: s.hard.length, label: 'difficiles' },
    { k: 'watch', n: s.watch.length, label: 'à surveiller' },
    { k: 'clean', n: s.clean, label: 'sans trait' },
  ] as const;
  return (
    <div role="img" aria-label={parts.map((p) => `${p.n} ${p.label}`).join(', ')} className="flex h-2.5 gap-0.5 rounded-full overflow-hidden">
      {parts.filter((p) => p.n > 0).map((p) => (
        <span key={p.k} title={`${p.n} page${p.n > 1 ? 's' : ''} ${p.label}`} style={{ flex: p.n, background: DIFF_COLOR[p.k] }} />
      ))}
    </div>
  );
}

const MASTERY: { key: Mastery; label: string; hint: string; empty: string; dot: string; bg: string; border: string }[] = [
  { key: 'retravailler', label: 'À retravailler', hint: `Pages difficiles (${HARD_FROM_STROKES} traits ou plus) ou révision en retard`, empty: 'Aucune sourate en difficulté', dot: DIFF_COLOR.hard, bg: 'rgb(var(--qt-danger-tint))', border: 'rgb(var(--qt-danger-line))' },
  { key: 'consolider', label: 'À consolider', hint: 'Pages à surveiller (1 ou 2 traits) ou pas encore révisées', empty: 'Rien à consolider', dot: DIFF_COLOR.watch, bg: 'rgb(var(--qt-gold-tint))', border: 'rgb(var(--qt-gold))' },
  { key: 'solide', label: 'Solides', hint: 'Révisées à jour, sans aucun trait', empty: 'Aucune sourate maîtrisée pour l’instant', dot: BRAND, bg: 'rgb(var(--qt-brand-tint))', border: 'rgb(var(--qt-brand-line))' },
];

function dueText(due: string | null, late: number, today: string): string {
  if (late > 0) return `En retard de ${late} j`;
  if (!due) return 'Fait aujourd’hui';
  const n = diffDays(today, due);
  return n <= 0 ? 'À réviser aujourd’hui' : n === 1 ? 'Demain' : `Dans ${n} jours`;
}

export default function ProgressionPage() {
  const items = useRevisionStore((s) => s.items);
    const marks = useMarksStore((s) => s.marks);
  const { mode, usage, tajwidCounts } = useInkPrefs();
  const counts = useMemo(() => (color: string | undefined) => countsAsFault(color as MarkColor, mode, usage, tajwidCounts), [mode, usage, tajwidCounts]);
  const [mounted, setMounted] = useState(false);
  const [unit, setUnit] = useState<'pages' | 'hizb'>('pages');
  const [range, setRange] = useState<7 | 14 | 30>(14);
  const [hover, setHover] = useState<number | null>(null);
  const [tab, setTab] = useState<Mastery>('retravailler');
  const [open, setOpen] = useState<Record<Mastery, boolean>>({ retravailler: false, consolider: false, solide: false });
  useEffect(() => setMounted(true), []);
  const today = todayISO();

  const d = useMemo(() => {
    const series = dailySeries(items, today, range);
    const week = dailySeries(items, today, 7);
    const stats = entryStats(items, marks, today, counts);
    return {
      series, stats, sum: difficultySummary(items, marks, counts),
      cov: coverage(items),
      streak: currentStreak(items, today),
      reg: regularity(items, today),
      todayPages: series[series.length - 1].pages,
      avg7: week.reduce((n, p) => n + p.pages, 0) / 7,
      total: series.reduce((n, p) => n + p.pages, 0),
      strokes: stats.reduce((n, s) => n + s.strokes, 0),
    };
  }, [items, marks, today, range, counts]);

  const value = (p: { pages: number; hizb: number }) => (unit === 'pages' ? p.pages : p.hizb);
  const max = Math.max(1, ...d.series.map(value));
  const top = Math.ceil(max / 5) * 5 || 5;
  const shown = hover != null ? d.series[hover] : null;

  // 3 boards by mastery; most urgent first inside each
  const boards = useMemo(() => {
    const by: Record<Mastery, SurahStat[]> = { retravailler: [], consolider: [], solide: [] };
    d.stats.forEach((st) => by[masteryOf(st)].push(st));
    by.retravailler.sort((x, y) => y.score - x.score || x.surahNumber - y.surahNumber);
    by.consolider.sort((x, y) => y.watch.length - x.watch.length || x.surahNumber - y.surahNumber);
    by.solide.sort((x, y) => x.surahNumber - y.surahNumber);
    return by;
  }, [d.stats]);

  const kpi = (icon: React.ReactNode, label: string, val: string, hint: string) => (
    <div className={card}>
      <div className="flex items-center gap-2 text-[13px] text-ink-3">{icon}{label}</div>
      <div className="mt-1.5 text-[30px] font-bold leading-none tracking-tight">{val}</div>
      <div className="mt-1.5 text-[12px] text-ink-3">{hint}</div>
    </div>
  );

  const memo = (label: string, val: string, of: string, pct: number, hint: string) => (
    <div className={card}>
      <div className="text-[13px] text-ink-3">{label}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="text-[30px] font-bold leading-none tracking-tight">{val}</span>
        <span className="text-[15px] text-ink-3">/ {of}</span>
      </div>
      <div className="mt-3 h-2 rounded-full bg-sunken overflow-hidden" role="img" aria-label={`${Math.round(pct)} %`}>
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: BRAND }} />
      </div>
      <div className="mt-1.5 text-[12px] text-ink-3">{hint}</div>
    </div>
  );

  const chip = (on: boolean, label: string, onClick: () => void) => (
    <button key={label} onClick={onClick} className="px-3 py-1.5 rounded-lg text-[13px] font-semibold" style={on ? { background: BRAND, color: 'rgb(var(--qt-on-brand))' } : { background: 'rgb(var(--qt-surface-2))', color: 'rgb(var(--qt-ink-2))' }}>{label}</button>
  );

  const tag = (text: string, tone: 'red' | 'late' | 'amber' | 'grey') => (
    <span key={text} className="px-2 py-0.5 rounded-full text-[12px] font-semibold"
      style={tone === 'red' ? { background: 'rgb(var(--qt-danger-tint))', color: 'rgb(var(--qt-danger))' } : tone === 'late' ? { background: 'rgb(var(--qt-late-tint))', color: 'rgb(var(--qt-late))' } : tone === 'amber' ? { background: 'rgb(var(--qt-gold-tint))', color: 'rgb(var(--qt-gold-ink))' } : { background: 'rgb(var(--qt-surface-2))', color: 'rgb(var(--qt-ink-2))' }}>
      {text}
    </span>
  );
  const tagsOf = (s: SurahStat) => s.reasons.map((r) => tag(r, r.includes('difficile') ? 'red' : r.includes('retard') ? 'late' : r.includes('surveiller') ? 'amber' : 'grey'));

  const surahCard = (s: SurahStat) => (
    <details key={s.key} className="group bg-surface rounded-2xl border border-line-soft shadow-card">
      <summary className="list-none cursor-pointer flex items-center gap-2 px-3 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-[15px] truncate">{s.name}</span>
            {s.levels.map((l) => <span key={l} title={LEVEL_LABEL[l]} className="w-2 h-2 rounded-full shrink-0" style={{ background: LEVEL_STYLE[l].dot }} />)}
          </div>
          <div className="text-[13px] text-ink-3 truncate">
            {s.label || `${s.pages} page${s.pages > 1 ? 's' : ''}`}
            {s.hard.length > 0 && <> · <b style={{ color: 'rgb(var(--qt-danger))' }}>{s.hard.length} difficile{s.hard.length > 1 ? 's' : ''}</b></>}
          </div>
          <div className="mt-2"><DifficultyBar s={s} /></div>
          <div className="mt-1.5 text-[12px] text-ink-3">
            {s.late > 0 && <b className="text-late">En retard de {s.late} j · </b>}{s.lastRead ? <>Dernière lecture : {formatShort(s.lastRead)}</> : 'Jamais révisée'}
          </div>
        </div>
        <span className="shrink-0 w-9 h-9 rounded-xl border border-line bg-surface flex items-center justify-center" aria-label="Détails">
          <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
        </span>
      </summary>

      <div className="px-3.5 pb-3.5 space-y-3 border-t border-line-soft pt-3">
        {s.hard.length + s.watch.length > 0 ? (
          <div className="space-y-2.5">
            {([['hard', s.hard, 'difficile', 'rgb(var(--qt-danger-tint))', 'rgb(var(--qt-danger))'], ['watch', s.watch, 'à surveiller', 'rgb(var(--qt-gold-tint))', 'rgb(var(--qt-gold-ink))']] as const)
              .filter(([, pages]) => pages.length > 0)
              .map(([k, pages, label, bg, fg]) => (
                <div key={k}>
                  <div className="text-[12px] font-semibold text-ink-3 mb-1.5">{pages.length} page{pages.length > 1 ? 's' : ''} {label}{k === 'hard' && pages.length > 1 ? 's' : ''} · ouvrir dans le Coran</div>
                  <div className="flex flex-wrap gap-1.5">
                    {pages.map((p) => (
                      <Link key={p} href={`/coran?page=${p}`} className="px-2.5 py-1 rounded-lg text-[12px] font-semibold" style={{ background: bg, color: fg }}>
                        p. {p} · {marks[p]?.length ?? 0} trait{(marks[p]?.length ?? 0) > 1 ? 's' : ''}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <p className="text-[12px] text-ink-3">Aucun trait sur ces pages.</p>
        )}
        <Link href={`/coran?item=${encodeURIComponent(s.target.id)}`} className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-[13px] font-semibold border border-brand-line" style={{ color: BRAND_INK }}>
          <BookOpen size={14} /> Lire
        </Link>
      </div>
    </details>
  );

  if (!mounted) return <AppShell>{null}</AppShell>;

  if (items.length === 0) {
    return (
      <AppShell>
        <PageTitle>Progression</PageTitle>
        <div className={`${card} text-center py-12`}>
          <p className="text-[15px] text-ink-3 mb-4">Ajoute des sourates pour suivre ta progression.</p>
          <Link href="/sourates" className="inline-block px-5 py-2.5 rounded-xl text-on-brand font-semibold text-[14px]" style={{ background: BRAND }}>Mes sourates</Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageTitle sub="Ce que tu lis, ce que tu retiens, ce qui demande du travail">Progression</PageTitle>
      <div className="space-y-5 max-w-[1100px]">
        {/* Activité */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-5">
          {kpi(<BookOpen size={15} />, 'Pages aujourd’hui', String(d.todayPages), `≈ ${fmtQty(d.series[d.series.length - 1].hizb)} hizb`)}
          {kpi(<Target size={15} />, 'Moyenne sur 7 jours', fmtQty(d.avg7), `pages / jour · ≈ ${fmtQty(d.avg7 / (604 / 60))} hizb`)}
          {kpi(<Flame size={15} />, 'Série en cours', `${d.streak} j`, d.streak > 0 ? 'jours consécutifs' : 'Révise aujourd’hui pour la lancer')}
          {kpi(<Target size={15} />, 'Régularité (14 j)', `${d.reg} %`, 'jours avec au moins une révision')}
        </div>

        <ReadingCalendar className={card} />

        {/* Mémorisation */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:gap-5">
          {memo('Sourates suivies', String(d.cov.surahs), '114', (d.cov.surahs / 114) * 100, 'sourates présentes dans tes tableaux de révision')}
          {memo('Hizb', fmtQty(d.cov.hizb), '60', (d.cov.hizb / 60) * 100, `${d.cov.pages} pages sur 604`)}
          {memo('Juz', fmtQty(d.cov.juz), '30', (d.cov.juz / 30) * 100, 'dans tes tableaux de révision')}
        </div>

        {/* Graphique */}
        <section className={card}>
          <div className="flex flex-wrap items-center gap-3 mb-1">
            <h2 className="text-[17px] font-bold mr-auto">{unit === 'pages' ? 'Pages' : 'Hizb'} révisés par jour</h2>
            <div className="flex gap-1">{chip(unit === 'pages', 'Pages', () => setUnit('pages'))}{chip(unit === 'hizb', 'Hizb', () => setUnit('hizb'))}</div>
            <div className="flex gap-1">{([7, 14, 30] as const).map((n) => chip(range === n, `${n} j`, () => setRange(n)))}</div>
          </div>
          <p className="text-[13px] text-ink-3 mb-4 min-h-[20px]" aria-live="polite">
            {shown
              ? <><b className="text-ink">{formatShort(shown.date)}</b> · {shown.pages} page{shown.pages > 1 ? 's' : ''} · ≈ {fmtQty(shown.hizb)} hizb</>
              : <>Total sur {range} jours : <b className="text-ink">{d.total}</b> pages · ≈ {fmtQty(d.total / (604 / 60))} hizb</>}
          </p>
          <div className="relative mt-4 h-44 pl-8">
            {[0, 0.5, 1].map((f) => (
              <div key={f} className="absolute left-0 right-0 flex items-center" style={{ bottom: `${f * 100}%` }}>
                <span className="w-7 text-right pr-1.5 text-[12px] text-ink-3 -translate-y-1/2">{fmtQty(top * f)}</span>
                <span className="flex-1 border-t border-line-soft" />
              </div>
            ))}
            <div className="relative h-full flex items-end gap-0.5" onMouseLeave={() => setHover(null)}>
              {d.series.map((p, k) => {
                const v = value(p);
                return (
                  <button
                    key={p.date} type="button"
                    onMouseEnter={() => setHover(k)} onFocus={() => setHover(k)} onClick={() => setHover(k)}
                    aria-label={`${formatShort(p.date)} : ${p.pages} pages`}
                    className="flex-1 h-full flex items-end justify-center outline-none group"
                  >
                    <span
                      className="w-full max-w-[28px] rounded-t-[4px] transition-opacity group-hover:opacity-80 group-focus-visible:ring-2 ring-gold"
                      style={{ height: v ? `${(v / top) * 100}%` : 3, background: v ? (k === d.series.length - 1 ? BRAND_INK : 'rgb(var(--qt-brand-ink) / 0.55)') : 'rgb(var(--qt-surface-2))' }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex justify-between text-[12px] text-ink-3 mt-1.5 pl-8"><span>{formatShort(d.series[0].date)}</span><span>Aujourd’hui</span></div>
        </section>

        <MarkedPages className={card} />

        {/* Maîtrise de mes sourates : 3 tableaux */}
        <section>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-3">
            <h2 className="text-[20px] font-bold">Maîtrise de mes sourates</h2>
            <span className="text-[13px] text-ink-3">La difficulté d’une page se mesure aux traits posés au stylet dans le lecteur : 1 ou 2 traits, à surveiller ; {HARD_FROM_STROKES} ou plus, difficile. Un bloc par carte de « Mes sourates ».</span>
          </div>

          {/* Synthèse : où j'en suis sur l'ensemble de mes pages */}
          <div className={`${card} mb-4`}>
            <div className="mb-3">
              <div className="text-[15px] font-bold">
                {d.sum.hard.length + d.sum.watch.length} page{d.sum.hard.length + d.sum.watch.length > 1 ? 's' : ''} marquée{d.sum.hard.length + d.sum.watch.length > 1 ? 's' : ''} sur {d.sum.total}
              </div>
              <div className="text-[13px] text-ink-3">
                {d.sum.hard.length > 0
                  ? <><b style={{ color: 'rgb(var(--qt-danger))' }}>{d.sum.hard.length} page{d.sum.hard.length > 1 ? 's' : ''} difficile{d.sum.hard.length > 1 ? 's' : ''}</b> à retravailler</>
                  : d.strokes > 0 ? <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-brand-ink" aria-hidden />Aucune page difficile pour l’instant</span> : 'Marque tes erreurs au stylet dans le lecteur Coran pour voir tes points faibles.'}
              </div>
            </div>
            <div
              role="img" className="flex h-3 gap-0.5 rounded-full overflow-hidden"
              aria-label={`${d.sum.hard.length} difficiles, ${d.sum.watch.length} à surveiller, ${d.sum.clean} sans trait`}
            >
              {([['hard', d.sum.hard.length], ['watch', d.sum.watch.length], ['clean', d.sum.clean]] as const)
                .filter(([, n]) => n > 0)
                .map(([k, n]) => <span key={k} title={`${n} page${n > 1 ? 's' : ''}`} style={{ flex: n, background: DIFF_COLOR[k] }} />)}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-2 mt-2.5">
              {([['hard', 'Difficile', d.sum.hard.length], ['watch', 'À surveiller', d.sum.watch.length], ['clean', 'Sans trait', d.sum.clean]] as const).map(([k, label, n]) => (
                <span key={k} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: DIFF_COLOR[k] }} />{label} <b>{n}</b></span>
              ))}
            </div>
          </div>

          {/* mobile : un tableau à la fois, comme dans « Mes sourates » */}
          <div className="lg:hidden flex gap-2 mb-3">
            {MASTERY.map((m) => {
              const on = tab === m.key;
              return (
                <button
                  key={m.key} onClick={() => setTab(m.key)}
                  className="flex-1 px-1.5 py-2 rounded-xl border text-[12px] font-semibold leading-tight"
                  style={{ background: on ? m.bg : 'rgb(var(--qt-surface))', color: 'rgb(var(--qt-ink))', borderColor: on ? m.dot : 'rgb(var(--qt-line))' }}
                >
                  <span className="inline-block w-2 h-2 rounded-full mr-1" style={{ background: m.dot }} />
                  {m.label} <span className="opacity-70">{boards[m.key].length}</span>
                </button>
              );
            })}
          </div>
          {d.strokes === 0 && (
            <p className="mb-3 text-[13px] rounded-xl bg-gold-tint text-gold-ink p-3">
              Aucun trait posé pour l’instant : en attendant, les blocs sont classés « à consolider » (ou « à retravailler » s’ils sont en retard).
            </p>
          )}
          <div className="grid gap-4 lg:grid-cols-3 items-start">
            {MASTERY.map((m) => (
              <div key={m.key} className={`rounded-2xl border p-3 ${tab === m.key ? '' : 'hidden'} lg:block`} style={{ background: m.bg, borderColor: m.border }}>
                <div className="flex items-center gap-2 px-1">
                  <span className="w-3 h-3 rounded-full" style={{ background: m.dot }} />
                  <span className="font-bold text-[16px]">{m.label}</span>
                  <span className="ml-auto text-[12px] font-semibold rounded-full bg-sunken px-2 py-0.5">{boards[m.key].length}</span>
                </div>
                <p className="text-[12px] text-ink-3 px-1 mt-1 mb-3">{m.hint}</p>
                <div className="space-y-2.5">
                  {(open[m.key] ? boards[m.key] : boards[m.key].slice(0, LIMIT)).map(surahCard)}
                  {boards[m.key].length > LIMIT && (
                    <button
                      onClick={() => setOpen((o) => ({ ...o, [m.key]: !o[m.key] }))}
                      className="w-full flex items-center justify-center gap-1.5 py-2 text-[13px] font-semibold rounded-xl bg-surface/70 border border-line-soft hover:bg-surface"
                    >
                      {open[m.key] ? <>Réduire <ChevronUp size={14} /></> : <>Voir les {boards[m.key].length - LIMIT} autre{boards[m.key].length - LIMIT > 1 ? 's' : ''} <ChevronDown size={14} /></>}
                    </button>
                  )}
                  {boards[m.key].length === 0 && <p className="flex items-center justify-center gap-1.5 text-[13px] text-ink-3 text-center py-5">{m.key !== 'solide' && <Check size={14} className="text-brand-ink shrink-0" aria-hidden />}{m.empty}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
