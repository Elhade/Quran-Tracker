'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, ChevronDown, ChevronUp, Flame, Target } from 'lucide-react';
import AppShell, { PageTitle, GREEN } from '@/components/AppShell';
import MarkedPages from '@/components/MarkedPages';
import { useRevisionStore } from '@/store/useRevisionStore';
import { useReadLogStore } from '@/store/useReadLogStore';
import { coverage, dailySeries, entryStats, masteryOf, ratingSummary, recoveredPages, type Mastery, type SurahStat } from '@/lib/revision/stats';
import { LEVEL_LABEL, LEVEL_STYLE, currentStreak, diffDays, fmtQty, formatShort, regularity, scopeLabel, todayISO } from '@/lib/revision/schedule';

const card = 'bg-white rounded-2xl border border-black/5 p-5 shadow-sm';
/** cards shown per board before "Voir les autres" (same compact cards as « Mes sourates ») */
const LIMIT = 4;
const RATING_COLOR = { difficile: '#d6544a', ok: '#e0a526', facile: GREEN, unrated: '#e1ddd3' };

/** Stacked bar: difficile / ok / facile / not rated yet. 2px gaps, labelled by the counts beside it. */
function RatingBar({ s }: { s: SurahStat }) {
  const parts = [
    { k: 'difficile', n: s.difficile.length, label: 'difficiles' },
    { k: 'ok', n: s.ok, label: 'OK' },
    { k: 'facile', n: s.facile, label: 'faciles' },
    { k: 'unrated', n: s.unrated, label: 'non notées' },
  ] as const;
  return (
    <div role="img" aria-label={parts.map((p) => `${p.n} ${p.label}`).join(', ')} className="flex h-2.5 gap-0.5 rounded-full overflow-hidden">
      {parts.filter((p) => p.n > 0).map((p) => (
        <span key={p.k} title={`${p.n} page${p.n > 1 ? 's' : ''} ${p.label}`} style={{ flex: p.n, background: RATING_COLOR[p.k] }} />
      ))}
    </div>
  );
}

const MASTERY: { key: Mastery; label: string; hint: string; empty: string; dot: string; bg: string; border: string }[] = [
  { key: 'retravailler', label: 'À retravailler', hint: 'Pages difficiles ou révision en retard', empty: 'Aucune sourate en difficulté 🎉', dot: RATING_COLOR.difficile, bg: '#fdf3f2', border: '#f2d0cc' },
  { key: 'consolider', label: 'À consolider', hint: 'Pages OK ou pas encore notées', empty: 'Rien à consolider', dot: RATING_COLOR.ok, bg: '#fefaee', border: '#f3e3b3' },
  { key: 'solide', label: 'Solides', hint: 'Toutes les pages notées Facile', empty: 'Aucune sourate maîtrisée pour l’instant', dot: GREEN, bg: '#f0f7f4', border: '#cfe0d8' },
];

function dueText(due: string | null, late: number, today: string): string {
  if (late > 0) return `En retard de ${late} j`;
  if (!due) return 'Fait aujourd’hui';
  const n = diffDays(today, due);
  return n <= 0 ? 'À réviser aujourd’hui' : n === 1 ? 'Demain' : `Dans ${n} jours`;
}

export default function ProgressionPage() {
  const items = useRevisionStore((s) => s.items);
  const levelDays = useRevisionStore((s) => s.levelDays);
  const log = useReadLogStore((s) => s.log);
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
    const stats = entryStats(items, log, today, levelDays);
    return {
      series, stats, sum: ratingSummary(items, log), recovered: recoveredPages(items, log, today),
      cov: coverage(items),
      streak: currentStreak(items, today),
      reg: regularity(items, today),
      todayPages: series[series.length - 1].pages,
      avg7: week.reduce((n, p) => n + p.pages, 0) / 7,
      total: series.reduce((n, p) => n + p.pages, 0),
      noted: stats.reduce((n, s) => n + s.difficile.length + s.ok + s.facile, 0),
    };
  }, [items, log, today, range, levelDays]);

  const value = (p: { pages: number; hizb: number }) => (unit === 'pages' ? p.pages : p.hizb);
  const max = Math.max(1, ...d.series.map(value));
  const top = Math.ceil(max / 5) * 5 || 5;
  const shown = hover != null ? d.series[hover] : null;

  // 3 boards by mastery; most urgent first inside each
  const boards = useMemo(() => {
    const by: Record<Mastery, SurahStat[]> = { retravailler: [], consolider: [], solide: [] };
    d.stats.forEach((st) => by[masteryOf(st)].push(st));
    by.retravailler.sort((x, y) => y.score - x.score || x.surahNumber - y.surahNumber);
    by.consolider.sort((x, y) => y.unrated + y.ok - (x.unrated + x.ok) || x.surahNumber - y.surahNumber);
    by.solide.sort((x, y) => x.surahNumber - y.surahNumber);
    return by;
  }, [d.stats]);

  const kpi = (icon: React.ReactNode, label: string, val: string, hint: string) => (
    <div className={card}>
      <div className="flex items-center gap-2 text-[13px] text-[#6b7683]">{icon}{label}</div>
      <div className="mt-1.5 text-[30px] font-bold leading-none tracking-tight">{val}</div>
      <div className="mt-1.5 text-[12px] text-[#6b7683]">{hint}</div>
    </div>
  );

  const memo = (label: string, val: string, of: string, pct: number, hint: string) => (
    <div className={card}>
      <div className="text-[13px] text-[#6b7683]">{label}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="text-[30px] font-bold leading-none tracking-tight">{val}</span>
        <span className="text-[15px] text-[#8a939e]">/ {of}</span>
      </div>
      <div className="mt-3 h-2 rounded-full bg-[#eee9df] overflow-hidden" role="img" aria-label={`${Math.round(pct)} %`}>
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: GREEN }} />
      </div>
      <div className="mt-1.5 text-[12px] text-[#6b7683]">{hint}</div>
    </div>
  );

  const chip = (on: boolean, label: string, onClick: () => void) => (
    <button onClick={onClick} className="px-3 py-1.5 rounded-lg text-[13px] font-semibold" style={on ? { background: GREEN, color: '#fff' } : { background: '#f1eee6', color: '#4a5562' }}>{label}</button>
  );

  const tag = (text: string, tone: 'red' | 'amber' | 'grey') => (
    <span key={text} className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
      style={tone === 'red' ? { background: '#fde8e8', color: '#b42318' } : tone === 'amber' ? { background: '#fef6e0', color: '#8a5a00' } : { background: '#f1eee6', color: '#4a5562' }}>
      {text}
    </span>
  );
  const tagsOf = (s: SurahStat) => s.reasons.map((r) => tag(r, r.includes('difficile') ? 'red' : r.includes('retard') ? 'amber' : 'grey'));

  /** reader session on a chosen list of pages (kept in this order) */
  const focusHref = (pages: number[], label: string) => `/coran?focus=difficiles&pages=${pages.join(',')}&label=${encodeURIComponent(label)}`;
  // pages of the "à retravailler" board, most urgent block first
  const urgentPages = Array.from(new Set(boards.retravailler.flatMap((b) => b.difficile)));

  const surahCard = (s: SurahStat) => (
    <details key={s.key} className="group bg-white rounded-2xl border border-black/5 shadow-sm">
      <summary className="list-none cursor-pointer flex items-center gap-2 px-3 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-[15px] truncate">{s.name}</span>
            {s.levels.map((l) => <span key={l} title={LEVEL_LABEL[l]} className="w-2 h-2 rounded-full shrink-0" style={{ background: LEVEL_STYLE[l].dot }} />)}
          </div>
          <div className="text-[13px] text-[#6b7683] truncate">
            {s.label || `${s.pages} page${s.pages > 1 ? 's' : ''}`}
            {s.difficile.length > 0 && <> · <b style={{ color: '#b42318' }}>{s.difficile.length} difficile{s.difficile.length > 1 ? 's' : ''}</b></>}
          </div>
          <div className="mt-2"><RatingBar s={s} /></div>
          {s.trend && s.trend.before !== s.trend.now && (
            <div className="mt-1.5 text-[12px] font-semibold" style={{ color: s.trend.now < s.trend.before ? GREEN : '#b42318' }}>
              {s.trend.now < s.trend.before ? '↓' : '↑'} {s.trend.before} → {s.trend.now} difficile{Math.max(s.trend.before, s.trend.now) > 1 ? 's' : ''} depuis la séance précédente
            </div>
          )}
          {s.note && <div className="mt-1 text-[12px] text-[#8a5a00]">{s.note}</div>}
          <div className="mt-1.5 text-[11px] text-[#aab1ba]">
            {s.late > 0 && <b style={{ color: '#8a5a00' }}>En retard de {s.late} j · </b>}{s.lastRead ? <>Dernière lecture : {formatShort(s.lastRead)}</> : 'Jamais révisée'}
          </div>
        </div>
        <span className="shrink-0 w-9 h-9 rounded-xl border border-[#e1ddd3] bg-white flex items-center justify-center" aria-label="Détails">
          <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
        </span>
      </summary>

      <div className="px-3.5 pb-3.5 space-y-3 border-t border-[#eee9df] pt-3">
        {s.difficile.length > 0 && (
          <div>
            <div className="text-[12px] font-semibold text-[#6b7683] mb-1.5">{s.difficile.length} page{s.difficile.length > 1 ? 's' : ''} difficile{s.difficile.length > 1 ? 's' : ''} · ouvrir dans le Coran</div>
            <div className="flex flex-wrap gap-1.5">
              {s.difficile.map((p) => {
                const chronic = s.chronic.includes(p);
                return (
                  <Link key={p} href={`/coran?page=${p}`} title={chronic ? 'Difficile plusieurs fois' : undefined} className="px-2.5 py-1 rounded-lg text-[12px] font-semibold" style={{ background: chronic ? '#f8c9c4' : '#fde8e8', color: '#b42318', border: chronic ? '1.5px solid #d6544a' : '1.5px solid transparent' }}>
                    {chronic && '⚠ '}p. {p}
                  </Link>
                );
              })}
            </div>
            {s.chronic.length > 0 && <p className="mt-1.5 text-[11px] text-[#6b7683]">⚠ = difficile plusieurs fois</p>}
            <Link href={focusHref(s.difficile, s.label ? `${s.name} · ${s.label}` : s.name)} className="mt-2.5 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[13px] font-semibold text-white" style={{ background: GREEN }}>
              <BookOpen size={14} /> Réviser ses {s.difficile.length} page{s.difficile.length > 1 ? 's' : ''} difficile{s.difficile.length > 1 ? 's' : ''}
            </Link>
          </div>
        )}
        {s.difficile.length === 0 && <p className="text-[12px] text-[#6b7683]">Aucune page difficile{s.unrated === s.pages ? ' — pages pas encore notées.' : '.'}</p>}
        <Link href={`/coran?item=${encodeURIComponent(s.target.id)}`} className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-[13px] font-semibold border border-[#cfe0d8]" style={{ color: GREEN }}>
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
          <p className="text-[15px] text-[#6b7683] mb-4">Ajoute des sourates pour suivre ta progression.</p>
          <Link href="/sourates" className="inline-block px-5 py-2.5 rounded-xl text-white font-semibold text-[14px]" style={{ background: GREEN }}>Mes sourates</Link>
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

        {/* Mémorisation */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:gap-5">
          {memo('Sourates suivies', String(d.cov.surahs), '114', (d.cov.surahs / 114) * 100, `${d.cov.percent} % du Coran couvert`)}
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
          <p className="text-[13px] text-[#6b7683] mb-4 min-h-[20px]" aria-live="polite">
            {shown
              ? <><b className="text-[#14202b]">{formatShort(shown.date)}</b> · {shown.pages} page{shown.pages > 1 ? 's' : ''} · ≈ {fmtQty(shown.hizb)} hizb</>
              : <>Total sur {range} jours : <b className="text-[#14202b]">{d.total}</b> pages · ≈ {fmtQty(d.total / (604 / 60))} hizb</>}
          </p>
          <div className="relative h-44 pl-8">
            {[0, 0.5, 1].map((f) => (
              <div key={f} className="absolute left-0 right-0 flex items-center" style={{ bottom: `${f * 100}%` }}>
                <span className="w-7 text-right pr-1.5 text-[10px] text-[#8a939e] -translate-y-1/2">{fmtQty(top * f)}</span>
                <span className="flex-1 border-t border-[#eee9df]" />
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
                      className="w-full max-w-[28px] rounded-t-[4px] transition-opacity group-hover:opacity-80 group-focus-visible:ring-2 ring-[#d9b45f]"
                      style={{ height: v ? `${(v / top) * 100}%` : 3, background: v ? (k === d.series.length - 1 ? GREEN : '#4d8a76') : '#e8ecef' }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex justify-between text-[11px] text-[#8a939e] mt-1.5 pl-8"><span>{formatShort(d.series[0].date)}</span><span>Aujourd’hui</span></div>
        </section>

        <MarkedPages className={card} />

        {/* Maîtrise de mes sourates : 3 tableaux */}
        <section>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-3">
            <h2 className="text-[20px] font-bold">Maîtrise de mes sourates</h2>
            <span className="text-[13px] text-[#6b7683]">Classement d’après la dernière note (Difficile / OK / Facile) de chaque page. Un bloc par carte de « Mes sourates ». Pour travailler une seule sourate, ouvre sa carte.</span>
          </div>

          {/* Synthèse : où j'en suis sur l'ensemble de mes pages */}
          <div className={`${card} mb-4`}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-3">
              <div className="mr-auto">
                <div className="text-[15px] font-bold">
                  {d.sum.total - d.sum.unrated} page{d.sum.total - d.sum.unrated > 1 ? 's' : ''} notée{d.sum.total - d.sum.unrated > 1 ? 's' : ''} sur {d.sum.total}
                </div>
                <div className="text-[13px] text-[#6b7683]">
                  {d.sum.difficile.length > 0
                    ? <><b style={{ color: '#b42318' }}>{d.sum.difficile.length} page{d.sum.difficile.length > 1 ? 's' : ''} difficile{d.sum.difficile.length > 1 ? 's' : ''}</b> à retravailler</>
                    : d.sum.total - d.sum.unrated > 0 ? 'Aucune page difficile pour l’instant 🎉' : 'Note tes pages dans le lecteur Coran pour voir tes points faibles.'}
                  {d.recovered > 0 && <> · <b style={{ color: GREEN }}>{d.recovered} page{d.recovered > 1 ? 's' : ''} rattrapée{d.recovered > 1 ? 's' : ''}</b> ce mois-ci</>}
                </div>
              </div>
              {d.sum.difficile.length > 0 && (
                <Link href="/coran?focus=difficiles" className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-[14px] font-semibold text-white" style={{ background: GREEN }}>
                  <BookOpen size={16} /> Toutes mes pages difficiles <span className="px-1.5 rounded-md bg-white/20 text-[12px]">{d.sum.difficile.length}</span>
                </Link>
              )}
            </div>
            <div
              role="img" className="flex h-3 gap-0.5 rounded-full overflow-hidden"
              aria-label={`${d.sum.difficile.length} difficiles, ${d.sum.ok} OK, ${d.sum.facile} faciles, ${d.sum.unrated} non notées`}
            >
              {([['difficile', d.sum.difficile.length], ['ok', d.sum.ok], ['facile', d.sum.facile], ['unrated', d.sum.unrated]] as const)
                .filter(([, n]) => n > 0)
                .map(([k, n]) => <span key={k} title={`${n} page${n > 1 ? 's' : ''}`} style={{ flex: n, background: RATING_COLOR[k] }} />)}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#4a5562] mt-2.5">
              {([['difficile', 'Difficile', d.sum.difficile.length], ['ok', 'OK', d.sum.ok], ['facile', 'Facile', d.sum.facile], ['unrated', 'Pas encore notée', d.sum.unrated]] as const).map(([k, label, n]) => (
                <span key={k} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: RATING_COLOR[k] }} />{label} <b>{n}</b></span>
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
                  style={{ background: on ? m.bg : '#fff', color: '#2b3643', borderColor: on ? m.dot : '#e1ddd3' }}
                >
                  <span className="inline-block w-2 h-2 rounded-full mr-1" style={{ background: m.dot }} />
                  {m.label} <span className="opacity-70">{boards[m.key].length}</span>
                </button>
              );
            })}
          </div>
          {d.noted === 0 && (
            <p className="mb-3 text-[13px] rounded-xl bg-[#fef6e0] text-[#8a5a00] p-3">
              Aucune page notée pour l’instant : en attendant, les blocs sont classés « à consolider » (ou « à retravailler » s’ils sont en retard).
            </p>
          )}
          <div className="grid gap-4 lg:grid-cols-3 items-start">
            {MASTERY.map((m) => (
              <div key={m.key} className={`rounded-2xl border p-3 ${tab === m.key ? '' : 'hidden'} lg:block`} style={{ background: m.bg, borderColor: m.border }}>
                <div className="flex items-center gap-2 px-1">
                  <span className="w-3 h-3 rounded-full" style={{ background: m.dot }} />
                  <span className="font-bold text-[16px]">{m.label}</span>
                  <span className="ml-auto text-[12px] font-semibold rounded-full bg-black/5 px-2 py-0.5">{boards[m.key].length}</span>
                </div>
                <p className="text-[12px] text-[#6b7683] px-1 mt-1 mb-3">{m.hint}</p>
                {m.key === 'retravailler' && urgentPages.length > 0 && (
                  <Link href={focusHref(urgentPages, 'À retravailler')} className="mb-3 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[13px] font-semibold text-white" style={{ background: GREEN }}>
                    <BookOpen size={14} /> Réviser ces {urgentPages.length} page{urgentPages.length > 1 ? 's' : ''}, les plus urgentes d’abord
                  </Link>
                )}
                <div className="space-y-2.5">
                  {(open[m.key] ? boards[m.key] : boards[m.key].slice(0, LIMIT)).map(surahCard)}
                  {boards[m.key].length > LIMIT && (
                    <button
                      onClick={() => setOpen((o) => ({ ...o, [m.key]: !o[m.key] }))}
                      className="w-full flex items-center justify-center gap-1.5 py-2 text-[13px] font-semibold rounded-xl bg-white/70 border border-black/5 hover:bg-white"
                    >
                      {open[m.key] ? <>Réduire <ChevronUp size={14} /></> : <>Voir les {boards[m.key].length - LIMIT} autre{boards[m.key].length - LIMIT > 1 ? 's' : ''} <ChevronDown size={14} /></>}
                    </button>
                  )}
                  {boards[m.key].length === 0 && <p className="text-[13px] text-[#8a939e] text-center py-5">{m.empty}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
