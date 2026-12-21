import { diffDays, formatDayMonth } from './schedule';

export interface DaySlot<T> { date: string; empty: boolean; data: T }
export type DayGroup<T> =
  | { kind: 'day'; date: string; data: T }
  | { kind: 'empty'; from: string; to: string };

/** Consecutive empty days collapse into one entry (« jeu. 24 – ven. 25 déc. · Rien de prévu »); a single empty day stays a day. */
export function groupEmptyDays<T>(days: DaySlot<T>[]): DayGroup<T>[] {
  const out: DayGroup<T>[] = [];
  let run: DaySlot<T>[] = [];
  const flush = () => {
    if (run.length > 1) out.push({ kind: 'empty', from: run[0].date, to: run[run.length - 1].date });
    else if (run.length === 1) out.push({ kind: 'day', date: run[0].date, data: run[0].data });
    run = [];
  };
  days.forEach((d) => { if (d.empty) run.push(d); else { flush(); out.push({ kind: 'day', date: d.date, data: d.data }); } });
  flush();
  return out;
}

/** Where a late block is planned: « prévue aujourd’hui » or « prévue le 22/12 ». */
export function latePlannedLabel(plannedOn: string, today: string): string {
  return diffDays(today, plannedOn) <= 0 ? 'prévue aujourd’hui' : `prévue le ${formatDayMonth(plannedOn)}`;
}
