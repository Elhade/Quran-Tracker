'use client';
import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useSessionsStore } from '@/store/useSessionsStore';
import { useReadLogStore } from '@/store/useReadLogStore';
import { SURAHS } from '@/data/quran/quran-structure';
import { todayISO } from '@/lib/revision/schedule';
import { daySummary, minutesLabel, monthGrid, monthTotals, type Filter } from '@/lib/coran/sessions';
import { BRAND, BRAND_INK } from './AppShell';

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const FILTERS: { key: Filter; label: string }[] = [{ key: 'tout', label: 'Tout' }, { key: 'revision', label: 'Révision' }, { key: 'lecture', label: 'Lecture' }];
const MODE_LABEL = { libre: 'Libre', revision: 'Révision', lecture: 'Lecture' } as const;

/** Month calendar of the reading sessions (spec V4 § 5 bis). Never changes the revision load or the reading programme. */
export default function ReadingCalendar({ className }: { className: string }) {
  const sessions = useSessionsStore((s) => s.sessions);
  const log = useReadLogStore((s) => s.log);
  const today = todayISO();
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const [month, setMonth] = useState(Number(today.slice(5, 7)) - 1);
  const [sel, setSel] = useState(today);
  const [filter, setFilter] = useState<Filter>('tout');

  const legacy = useMemo(() => Object.fromEntries(Object.entries(log).map(([d, pages]) => [d, Object.keys(pages).map(Number)])), [log]);
  const grid = monthGrid(year, month);
  const totals = monthTotals(sessions, legacy, year, month, filter);
  const day = daySummary(sessions, legacy[sel] ?? [], sel, filter);
  const atCurrent = year === Number(today.slice(0, 4)) && month === Number(today.slice(5, 7)) - 1;
  const move = (d: number) => { const t = new Date(year, month + d, 1); setYear(t.getFullYear()); setMonth(t.getMonth()); };
  const pill = (label: string, value: string) => (
    <div className="flex-1 rounded-xl bg-sunken px-3 py-2 text-center"><p className="text-[18px] font-bold tabular-nums">{value}</p><p className="text-[11px] text-ink-3">{label}</p></div>
  );

  return (
    <section className={className}>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <h2 className="text-[17px] font-bold mr-auto">Calendrier</h2>
        <div className="flex gap-1" role="group" aria-label="Filtre">
          {FILTERS.map((f) => (
            <button key={f.key} onClick={() => setFilter(f.key)} aria-pressed={filter === f.key} className="h-9 px-2.5 rounded-lg border text-[13px] font-semibold"
              style={filter === f.key ? { background: 'rgb(var(--qt-brand-tint))', borderColor: BRAND, color: BRAND_INK } : { borderColor: 'rgb(var(--qt-line-soft))' }}>{f.label}</button>
          ))}
        </div>
      </div>

      <div className="lg:flex lg:gap-8 lg:items-start">
      <div className="w-full max-w-[340px] mx-auto lg:mx-0 lg:shrink-0">
      <div className="flex items-center justify-between mb-1">
        <button onClick={() => move(-1)} aria-label="Mois précédent" className="w-11 h-11 flex items-center justify-center rounded-lg"><ChevronLeft size={20} /></button>
        <p className="text-[15px] font-bold capitalize">{MONTHS[month]} {year}</p>
        <button onClick={() => move(1)} disabled={atCurrent} aria-label="Mois suivant" className="w-11 h-11 flex items-center justify-center rounded-lg disabled:opacity-30"><ChevronRight size={20} /></button>
      </div>

      <div className="grid grid-cols-7 text-center text-[11px] text-ink-3 mb-1" aria-hidden>{DAYS.map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-y-1">
        {grid.flat().map((d, i) => {
          if (!d) return <span key={i} />;
          const s = daySummary(sessions, legacy[d] ?? [], d, filter);
          const on = d === sel;
          return (
            <button key={d} onClick={() => setSel(d)} aria-pressed={on} aria-label={`${Number(d.slice(8))} ${MONTHS[month]}${s.read ? ', lu' : ''}`} className="mx-auto w-9 h-9 rounded-full flex flex-col items-center justify-center text-[13px] tabular-nums"
              style={on ? { background: BRAND, color: 'rgb(var(--qt-on-brand))' } : s.read ? { background: 'rgb(var(--qt-brand-tint))', color: BRAND_INK } : undefined}>
              {Number(d.slice(8))}
              {s.read && !on && <span className="w-1 h-1 rounded-full -mt-0.5" style={{ background: BRAND }} />}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-[13px] text-ink-3 tabular-nums">Ce mois : {totals.minutes} min · {totals.pages} pages · {totals.days} jour{totals.days > 1 ? 's' : ''} lu{totals.days > 1 ? 's' : ''}</p>

      </div>
      <div className="mt-4 lg:mt-0 lg:flex-1 min-w-0">
      <p className="text-[15px] font-bold mb-2">{Number(sel.slice(8))} {MONTHS[Number(sel.slice(5, 7)) - 1]}</p>
      <div className="flex gap-2">{pill('minutes', String(Math.round(day.minutes)))}{pill('pages', String(day.pages))}{pill('séances', String(day.sessions.length))}</div>
      {day.sessions.length > 0 ? (
        <ul className="mt-2 divide-y divide-line-soft">
          {day.sessions.map((s) => (
            <li key={s.id} className="py-2 flex items-center gap-2 text-[14px]">
              <span className="font-semibold">{SURAHS.find((x) => x.number === s.surah)?.name ?? `Sourate ${s.surah}`}</span>
              <span className="text-ink-3">p. {s.pageFrom === s.pageTo ? s.pageFrom : `${s.pageFrom}–${s.pageTo}`}</span>
              <span className="ml-auto text-[12px] text-ink-3 tabular-nums">{MODE_LABEL[s.mode]} · {minutesLabel(s.minutes)}{s.start ? ` · ${new Date(s.start).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
            </li>
          ))}
        </ul>
      ) : day.legacyPages.length > 0 ? (
        <p className="mt-2 text-[13px] text-ink-3">{day.legacyPages.length} page{day.legacyPages.length > 1 ? 's' : ''} lue{day.legacyPages.length > 1 ? 's' : ''} · — min (ancien suivi, sans durée).</p>
      ) : (
        <p className="mt-2 text-[13px] text-ink-3">Aucune lecture ce jour-là.</p>
      )}
      </div>
      </div>
    </section>
  );
}
