'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpen, CalendarCheck, ChevronRight, Check, RefreshCw, FileText, Plus, ArrowRight, Layers, CalendarClock, X } from 'lucide-react';
import AppShell, { PageTitle, GREEN } from '@/components/AppShell';
import LevelBadge from '@/components/LevelBadge';
import LateBadge from '@/components/LateBadge';
import LevelsBoard from '@/components/LevelsBoard';
import ItemSheet from '@/components/ItemSheet';
import { useRevisionStore } from '@/store/useRevisionStore';
import { pagesOf } from '@/lib/revision/stats';
import {
  addDays, fmtQty, formatLong, levelLoads, smoothedProfile, simulate, overload, totalPerDay, LEVEL_LABEL, LEVEL_STYLE, LEVELS, frequencyLabel, getSurah, isRevisedToday, tomorrowsItems,
  lateItems, scopeLabel, programEntries, toHizb, PAGES_PER_JUZ, entryTitle, entryScope, sumPages, workloadLabel, todayISO, type Level, type RevisionItem, type ProgramEntry,
} from '@/lib/revision/schedule';

export default function HomePage() {
  const { items, levelDays, plan, markRevised, undoToday, rescheduleLate, restoreDues } = useRevisionStore();
  const cap = plan.mode === 'auto' ? plan.maxHizbPerDay : undefined;
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState<'todo' | 'done'>('todo');
  const [started, setStarted] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<{ text: string; previous: Record<string, string> | null } | null>(null);
  const [sheet, setSheet] = useState<{ open: boolean; item: RevisionItem | null; level: Level }>({ open: false, item: null, level: 'nouveau' });

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 15000);
    return () => clearTimeout(t);
  }, [notice]);

  const today = todayISO();
  const data = useMemo(() => {
    const { items: programItems, advanced } = simulate(items, levelDays, today, cap, 1)[0];
    const program = programEntries(programItems);
    const allDone = (e: ProgramEntry) => e.members.every((m) => isRevisedToday(m, today));
    const done = program.filter(allDone).length;
    const tomorrowItems = tomorrowsItems(items, today).filter((i) => !advanced.has(i.id));
    const tomorrow = programEntries(tomorrowItems);
    const remaining = programItems.filter((i) => !isRevisedToday(i, today));
    const lateDays = new Map(lateItems(items, today).map((l) => [l.item.id, l.lateDays]));
    const lateOf = (e: ProgramEntry) => Math.max(0, ...e.members.map((m) => lateDays.get(m.id) ?? 0));
    const late = program.filter((e) => lateOf(e) > 0).sort((a, b) => lateOf(b) - lateOf(a));
    // real mushaf pages: read today (any validated item) out of those to read today
    const readSet = new Set(items.filter((i) => isRevisedToday(i, today)).flatMap(pagesOf));
    const planSet = new Set([...programItems.flatMap(pagesOf), ...Array.from(readSet)]);
    return {
      readPages: readSet.size, planPages: planSet.size,
      program, late, lateOf, done, tomorrow, tomorrowPages: sumPages(tomorrowItems), toReview: program.length - done,
      loads: levelLoads(items, levelDays), perDayTotal: totalPerDay(items, levelDays), profile: smoothedProfile(items, levelDays, today, cap), advanced, remainingPages: sumPages(remaining), totalPages: sumPages(programItems), trackedPages: sumPages(items),
    };
  }, [items, levelDays, today, cap]);

  if (!mounted) return <AppShell>{null}</AppShell>;

  const openAdd = (level: Level = 'nouveau') => setSheet({ open: true, item: null, level });
  const openEdit = (item: RevisionItem) => setSheet({ open: true, item, level: item.level });
  const pct = data.program.length ? Math.round((data.done / data.program.length) * 100) : 0;

  const isDone = (e: ProgramEntry) => e.members.every((m) => isRevisedToday(m, today));
  const act = (e: ProgramEntry) => {
    if (isDone(e)) return e.members.forEach((m) => undoToday(m.id));
    if (started.has(e.key)) {
      e.members.forEach((m) => { if (!isRevisedToday(m, today)) markRevised(m.id); });
      setStarted((s) => { const n = new Set(s); n.delete(e.key); return n; });
    } else setStarted((s) => new Set(s).add(e.key));
  };

  const todo = tab === 'todo';
  const lateKeys = new Set(data.late.map((e) => e.key));
  // late blocks come first in « À réviser »; once revised they are no longer late and join « Révisées »
  const lateShown = todo ? data.late.filter((e) => !isDone(e)) : [];
  const shown = data.program.filter((e) => isDone(e) === !todo && !(todo && lateKeys.has(e.key)));
  const canSpread = lateShown.some((e) => levelDays[e.lead.level] > 1);
  const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  const spread = () => {
    const r = rescheduleLate();
    setNotice(r.moved > 0
      ? { text: `${r.surahs} sourate${r.surahs > 1 ? 's' : ''} répartie${r.surahs > 1 ? 's' : ''} jusqu’au ${ddmm(r.until!)}.`, previous: r.previous }
      : { text: 'Rien à répartir : ces révisions sont quotidiennes, elles reviennent chaque jour.', previous: null });
  };
  const undoSpread = () => { if (notice?.previous) restoreDues(notice.previous); setNotice(null); };
  const emptyText = !data.program.length || tab === 'todo' ? (data.program.length ? 'Tout est révisé 🎉' : 'Rien à réviser aujourd’hui 🎉') : 'Rien de révisé pour le moment.';
  const tabs = (
    <div className="grid grid-cols-2 gap-1 p-1 mb-3 rounded-2xl bg-[#ece9e1]" role="tablist">
      {([['todo', 'À réviser', data.toReview], ['done', 'Révisées', data.done]] as const).map(([key, label, n]) => (
        <button
          key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
          className={`py-2 rounded-xl text-[14px] font-semibold ${tab === key ? 'bg-white shadow-sm text-[#1b2430]' : 'text-[#6b7683]'}`}
        >
          {label} ({n})
        </button>
      ))}
    </div>
  );

  // « Votre programme »: shown on its own card on mobile, inside « Sessions du jour » on desktop
  const remainingText = data.toReview > 0
    ? `Reste ≈ ${fmtQty(toHizb(data.remainingPages))} / ${fmtQty(toHizb(data.totalPages))} hizb soit ${fmtQty(data.remainingPages / PAGES_PER_JUZ)} / ${fmtQty(data.totalPages / PAGES_PER_JUZ)} juz`
    : data.program.length ? 'Tout est fait 🎉' : 'Rien de prévu';

  const actionBtn = (e: ProgramEntry, wrap: string, className: string) => {
    const done = isDone(e);
    const going = started.has(e.key);
    const next = e.members.find((m) => !isRevisedToday(m, today)) ?? e.lead;
    return (
      <div className={`flex gap-2 ${wrap}`}>
        {!done && (
          <Link href={`/coran?item=${encodeURIComponent(next.id)}`} className={`flex items-center justify-center gap-1.5 rounded-xl text-[14px] font-semibold border border-[#cfe0d8] ${className}`} style={{ color: GREEN }}>
            <BookOpen size={16} /> Lire
          </Link>
        )}
        <button
          onClick={() => act(e)}
          className={`flex items-center justify-center gap-1.5 rounded-xl text-[14px] font-semibold ${className}`}
          style={done ? { background: '#e6f1ec', color: GREEN } : { background: GREEN, color: '#fff' }}
        >
          {done ? <><Check size={16} /> Révisée</> : going ? <><Check size={16} /> Terminer</> : <>Commencer <ChevronRight size={16} className="lg:hidden" /></>}
        </button>
      </div>
    );
  };

  const sub = (e: ProgramEntry) => (
    <span className="flex items-center gap-x-3 gap-y-0.5 flex-wrap text-[13px] text-[#6b7683]">
      <span className="flex items-center gap-1.5"><RefreshCw size={13} />{frequencyLabel(levelDays[e.lead.level])}</span>
      <span className="flex items-center gap-1.5"><FileText size={13} />{entryScope(e)}</span>
      {data.advanced.has(e.lead.id) && <span className="font-semibold text-[#8a5a00]">Avancée · journée légère</span>}
    </span>
  );

  interface StatProps {
    icon: React.ReactNode; tint: string; accent: string; label: string; value: string; total?: string;
    /** progress bar (0-100) or, when absent, segments */
    pct?: number; segments?: { n: number; color: string }[]; hint: string; href: string; cls?: string;
  }
  const stat = ({ icon, tint, accent, label, value, total, pct, segments, hint, href, cls = '' }: StatProps) => (
    <Link href={href} className={`group flex flex-col bg-white rounded-2xl border border-black/5 p-4 lg:p-5 shadow-sm hover:shadow-md transition-shadow ${cls}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2.5 min-w-0 text-[13px] lg:text-[14px] font-medium text-[#6b7683]">
          <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: tint, color: accent }}>{icon}</span>
          <span className="truncate">{label}</span>
        </span>
        <ChevronRight size={16} className="shrink-0 text-[#b5bcc5] group-hover:translate-x-0.5 transition-transform" />
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="text-[30px] lg:text-[36px] font-bold leading-none tracking-tight">{value}</span>
        {total && <span className="text-[15px] lg:text-[18px] font-medium text-[#8a939e]">/ {total}</span>}
      </div>
      <div className="mt-3 flex h-2 gap-0.5 rounded-full overflow-hidden bg-[#eee9df]" role="img" aria-label={pct != null ? `${Math.round(pct)} %` : label}>
        {pct != null
          ? <span className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, pct)}%`, background: accent }} />
          : segments?.map((g, k) => <span key={k} className="h-full" style={{ flex: g.n, background: g.color }} />)}
      </div>
      <div className="mt-2 text-[12px] lg:text-[13px] text-[#6b7683]">{hint}</div>
    </Link>
  );

  const tomorrowCard = (cls: string) => (
    <section className={`bg-white rounded-2xl border border-black/5 p-5 lg:p-6 shadow-sm ${cls}`}>
      <div className="flex items-center justify-between mb-1">
        <Link href="/programme" className="text-[20px] font-bold">Prochaines révisions</Link>
        <Link href="/programme" aria-label="Voir le programme"><ChevronRight size={18} className="text-[#8a939e]" /></Link>
      </div>
      <p className="text-[13px] text-[#6b7683] mb-2">
        Demain · {formatLong(addDays(today, 1))}{data.tomorrow.length > 0 && ` · ≈ ${workloadLabel(data.tomorrowPages)}`}
      </p>
      {data.tomorrow.length === 0 && <p className="text-[14px] text-[#6b7683] py-4">Rien de prévu demain.</p>}
      <div className="divide-y divide-[#eee9df]">
        {data.tomorrow.map((e, idx) => {
          const ahead = isDone(e);
          return (
            <div key={e.key} className="flex items-center gap-3 py-3.5">
              <span className="w-9 h-9 rounded-full flex items-center justify-center text-[14px] font-bold shrink-0" style={{ background: '#e6f1ec' }}>{idx + 1}</span>
              <div className="flex-1 min-w-0">
                <div className="text-[16px] font-bold truncate">{entryTitle(e)}</div>
                <div className="text-[13px] text-[#6b7683]">{entryScope(e)}</div>
              </div>
              <button
                onClick={() => e.members.forEach((m) => (ahead ? undoToday(m.id) : isRevisedToday(m, today) || markRevised(m.id)))}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-semibold shrink-0"
                style={ahead ? { background: '#e6f1ec', color: GREEN } : { background: GREEN, color: '#fff' }}
              >
                <Check size={14} /> {ahead ? 'Validée' : 'Valider'}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );

  const noticeEl = notice && (
    <div role="status" className="flex items-center gap-2 mb-3 rounded-xl border border-[#cfe0d8] bg-[#e6f1ec] px-3 py-2.5 text-[14px]" style={{ color: GREEN }}>
      <Check size={16} className="shrink-0" />
      <span className="flex-1 min-w-0">{notice.text}</span>
      {notice.previous && <button onClick={undoSpread} className="shrink-0 px-2 py-1 rounded-lg font-semibold underline">Annuler</button>}
      <button onClick={() => setNotice(null)} aria-label="Fermer" className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg"><X size={16} /></button>
    </div>
  );

  const lateHeader = lateShown.length > 0 && (
    <div className="mb-2">
      <div className="flex items-baseline gap-2">
        <h3 className="text-[16px] font-bold" style={{ color: '#8a5a00' }}>En retard</h3>
        <span className="text-[13px] text-[#6b7683]">{lateShown.length} à rattraper</span>
      </div>
      {canSpread && (
        <button onClick={spread} className="mt-2 w-full lg:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-[14px] font-semibold border border-[#f3dfae] bg-[#fff7e6]" style={{ color: '#8a5a00' }}>
          <CalendarClock size={16} /> Répartir les retards sur les prochains jours
        </button>
      )}
    </div>
  );
  const todayHeader = (lateShown.length > 0 && shown.length > 0) && <h3 className="text-[16px] font-bold mt-4 mb-2">Aujourd’hui</h3>;
  const titleRow = (e: ProgramEntry) => (
    <>
      <span className="text-[18px] font-bold">{entryTitle(e)}</span>
      <LevelBadge level={e.lead.level} />
      {todo && data.lateOf(e) > 0 && <LateBadge days={data.lateOf(e)} />}
    </>
  );

  const mobileCard = (e: ProgramEntry, idx: number, late: boolean) => (
    <div key={e.key} className={`bg-white rounded-2xl border p-4 shadow-sm ${late ? 'border-[#f3dfae]' : 'border-black/5'}`}>
      <div className="flex gap-3">
        <span className="w-9 h-9 rounded-full flex items-center justify-center text-[14px] font-bold shrink-0" style={{ background: late ? '#fdeecb' : '#e6f1ec' }}>{idx + 1}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap mb-1">{titleRow(e)}</div>
          {sub(e)}
        </div>
      </div>
      {actionBtn(e, 'mt-3', 'flex-1 py-3')}
    </div>
  );
  const deskRow = (e: ProgramEntry, idx: number) => (
    <div key={e.key} className="flex items-center gap-4 py-4">
      <span className="w-9 h-9 rounded-full flex items-center justify-center text-[14px] font-bold shrink-0" style={{ background: todo && data.lateOf(e) > 0 ? '#fdeecb' : '#e6f1ec' }}>{idx + 1}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-0.5">{titleRow(e)}</div>
        {sub(e)}
      </div>
      {actionBtn(e, '', 'w-[110px] py-3')}
    </div>
  );

  const empty = items.length === 0;

  return (
    <AppShell onAdd={() => openAdd()}>
      <PageTitle sub={`${data.toReview + data.done} révision${data.toReview + data.done > 1 ? 's' : ''} prévue${data.toReview + data.done > 1 ? 's' : ''}`}>
        <span className="lg:hidden">Aujourd’hui</span>
        <span className="hidden lg:inline">Mon programme de révision</span>
      </PageTitle>

      {/* Mobile programme card */}
      <div className="lg:hidden bg-white rounded-2xl border border-black/5 p-4 shadow-sm mb-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[18px] font-bold">Votre programme</span>
          <span className="text-[14px] text-[#4a5562]"><b>{data.done}</b> / {data.program.length} terminées</span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <div className="flex-1 h-2.5 rounded-full bg-[#e8ecef] overflow-hidden"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: GREEN }} /></div>
          <span className="text-[14px] text-[#4a5562]">{pct}%</span>
        </div>
        <p className="mt-2 text-[13px] text-[#6b7683]">
          {remainingText}
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 lg:gap-5 mb-6">
        {stat({
          icon: <CalendarCheck size={20} />, tint: '#e6f1ec', accent: GREEN, label: 'Votre programme',
          value: String(data.done), total: `${data.program.length} terminée${data.program.length > 1 ? 's' : ''}`, pct: data.program.length ? (data.done / data.program.length) * 100 : 0,
          hint: remainingText, href: '/', cls: 'hidden lg:flex',
        })}
        {stat({
          icon: <FileText size={20} />, tint: '#fbf3dd', accent: '#c9962b', label: 'Pages lues aujourd’hui',
          value: String(data.readPages), total: String(data.planPages), pct: data.planPages ? (data.readPages / data.planPages) * 100 : 0,
          hint: data.planPages > data.readPages ? `Reste ${data.planPages - data.readPages} page${data.planPages - data.readPages > 1 ? 's' : ''} à lire` : data.planPages ? 'Objectif du jour atteint 🎉' : 'Aucune page prévue', href: '/progression',
        })}
        {stat({
          icon: <Layers size={20} />, tint: '#e7eef9', accent: '#3b6bb5', label: 'Sourates suivies',
          value: String(new Set(items.map((i) => i.surahNumber)).size),
          segments: LEVELS.map((l) => ({ n: items.filter((i) => i.level === l).length, color: LEVEL_STYLE[l].dot })).filter((g) => g.n > 0),
          hint: `≈ ${workloadLabel(data.trackedPages)}`, href: '/sourates',
        })}
      </div>

      {!empty && (
        <section className="bg-white rounded-2xl border border-black/5 p-4 lg:p-5 shadow-sm mb-6">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-[16px] lg:text-[18px] font-bold">Minimum à lire par jour</h2>
            <span className="text-[18px] lg:text-[20px] font-bold" style={{ color: GREEN }}>≈ {fmtQty(Math.ceil(data.perDayTotal * 10) / 10)} hizb</span>
          </div>
          <div className="grid grid-cols-3 gap-2 lg:gap-4">
            {data.loads.map((l) => (
              <Link href="/parametres" key={l.level} className="min-w-0 rounded-xl p-2.5 lg:p-4" style={{ background: LEVEL_STYLE[l.level].colBg, border: `1px solid ${LEVEL_STYLE[l.level].colBorder}` }}>
                <div className="flex items-center gap-1.5 text-[12px] lg:text-[14px] font-semibold" style={{ color: LEVEL_STYLE[l.level].badgeText }}>
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: LEVEL_STYLE[l.level].dot }} />
                  <span className="truncate">{LEVEL_LABEL[l.level]}</span>
                </div>
                <div className="mt-2 whitespace-nowrap text-[22px] lg:text-[26px] font-bold leading-none">{fmtQty(l.perDay)} <span className="text-[13px] font-medium text-[#6b7683]">hizb</span></div>
                <div className="mt-2 whitespace-nowrap text-[12px] text-[#6b7683] lg:hidden">soit {fmtQty(l.hizb)} / {l.cycle} j</div>
                <div className="hidden lg:block mt-2 text-[13px] text-[#6b7683]">{fmtQty(l.hizb)} hizb · {frequencyLabel(l.cycle).toLowerCase()}</div>
              </Link>
            ))}
          </div>
          <p className="mt-3 text-[12px] lg:text-[13px] text-[#6b7683]">
            Sur les prochains jours : de <b>{fmtQty(data.profile.min)}</b> à <b>{fmtQty(data.profile.max)}</b> hizb par jour
            {(cap ? !overload(data.profile.perDay, cap).ok : data.profile.spread > 1) && <span className="text-[#a31d1d]"> — {cap ? 'maximum souvent dépassé' : 'écart élevé'}, voir Paramètres</span>}
          </p>
        </section>
      )}

      {empty ? (
        <div className="bg-white rounded-2xl border border-black/5 p-10 text-center shadow-sm">
          <div className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center mb-4" style={{ background: '#e6f1ec', color: GREEN }}><Plus size={26} /></div>
          <h3 className="text-[18px] font-bold mb-1">Aucune sourate suivie</h3>
          <p className="text-[14px] text-[#6b7683] mb-5">Ajoutez une sourate, choisissez son niveau et son découpage.</p>
          <button onClick={() => openAdd()} className="px-6 py-3 rounded-xl text-white font-semibold text-[15px]" style={{ background: GREEN }}>Ajouter une sourate</button>
        </div>
      ) : (
        <>
          {/* Mobile: À réviser */}
          <section className="lg:hidden mb-6">
            <h2 className="text-[22px] font-bold mb-3">Programme du jour</h2>
            {tabs}
            {noticeEl}
            {shown.length === 0 && lateShown.length === 0 && <p className="text-[14px] text-[#6b7683]">{emptyText}</p>}
            {lateHeader}
            <div className="space-y-3">
              {lateShown.map((e, idx) => mobileCard(e, idx, true))}
            </div>
            {todayHeader}
            <div className="space-y-3">
              {shown.map((e, idx) => mobileCard(e, lateShown.length + idx, false))}
            </div>
          </section>

          {tomorrowCard('lg:hidden mb-6')}

          {/* Desktop: Programme du jour + Prochaines révisions */}
          <div className="hidden lg:grid grid-cols-[1.75fr_1fr] gap-5 mb-6">
            <section className="bg-white rounded-2xl border border-black/5 p-6 shadow-sm">
              <div className="flex items-baseline justify-between mb-3">
                <h2 className="text-[20px] font-bold">Programme du jour</h2>
                <span className="text-[13px] text-[#6b7683]">≈ {workloadLabel(data.totalPages)}</span>
              </div>
              {tabs}
              {noticeEl}
              {shown.length === 0 && lateShown.length === 0 && <p className="text-[14px] text-[#6b7683] py-4">{emptyText}</p>}
              {lateHeader}
              <div className="divide-y divide-[#eee9df]">
                {lateShown.map((e, idx) => deskRow(e, idx))}
              </div>
              {todayHeader}
              <div className="divide-y divide-[#eee9df]">
                {shown.map((e, idx) => deskRow(e, lateShown.length + idx))}
              </div>
            </section>
            {tomorrowCard('')}
          </div>

          {/* Desktop: levels board */}
          <section className="hidden lg:block bg-white rounded-2xl border border-black/5 p-6 shadow-sm">
            <div className="flex items-baseline gap-4 mb-4">
              <h2 className="text-[20px] font-bold">Mes sourates par niveau</h2>
              <span className="text-[13px] text-[#6b7683]">Glissez une sourate pour changer de catégorie</span>
              <Link href="/sourates" className="ml-auto flex items-center gap-1.5 text-[14px] font-semibold hover:underline" style={{ color: GREEN }}>
                Voir le planning complet <ArrowRight size={16} />
              </Link>
            </div>
            <LevelsBoard items={items} onEdit={openEdit} onAdd={openAdd} limit={4} />
          </section>
        </>
      )}

      <ItemSheet open={sheet.open} item={sheet.item} defaultLevel={sheet.level} onClose={() => setSheet((s) => ({ ...s, open: false }))} />
    </AppShell>
  );
}
