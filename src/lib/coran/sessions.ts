// Reading sessions and calendar (spec V4 § 5 bis). Pure rules: no React, no clock, no storage.
import { DEFAULT_RIWAYA, type Riwaya } from '@/lib/quran/riwaya';

export type SessionMode = 'libre' | 'revision' | 'lecture';
export interface ReadingSession {
  id: string; riwaya: Riwaya; date: string; start?: string; minutes?: number;
  surah: number; pageFrom: number; pageTo: number; mode: SessionMode; manual?: boolean;
}

/** A session ends after this long without a page change or a gesture. */
export const IDLE_MS = 5 * 60_000;

/** Session in progress: `ms` = time the tab was visible, `lastAt` = last event, `visible` = tab state since then. */
export interface Live {
  id: string; riwaya: Riwaya; startAt: number; lastAt: number; visible: boolean; ms: number;
  surah: number; pageFrom: number; pageTo: number; mode: SessionMode;
}
export interface Ev { at: number; page: number; surah: number; mode: SessionMode; riwaya?: Riwaya; visible: boolean }

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDate = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

/** Advance the tracker with an event (page shown, gesture, tab shown/hidden, timer). `closed` = the session that just ended. */
export function step(live: Live | null, ev: Ev): { live: Live; closed?: Live } {
  const riwaya = ev.riwaya ?? DEFAULT_RIWAYA;
  const fresh = (): Live => ({ id: `${ev.at}`, riwaya, startAt: ev.at, lastAt: ev.at, visible: ev.visible, ms: 0, surah: ev.surah, pageFrom: ev.page, pageTo: ev.page, mode: ev.mode });
  if (!live) return { live: fresh() };
  const gap = ev.at - live.lastAt;
  const sameKind = live.mode === ev.mode && live.riwaya === riwaya;
  if (gap > IDLE_MS || !sameKind) {
    // idle time is never counted: the session ends where its last event was
    return { live: fresh(), closed: live };
  }
  return {
    live: {
      ...live, lastAt: ev.at, visible: ev.visible,
      ms: live.ms + (live.visible ? gap : 0),
      pageFrom: Math.min(live.pageFrom, ev.page), pageTo: Math.max(live.pageTo, ev.page),
      surah: ev.page === live.pageTo || ev.page > live.pageTo ? ev.surah : live.surah,
    },
  };
}

export function toSession(l: Live): ReadingSession {
  return {
    id: l.id, riwaya: l.riwaya, date: isoDate(l.startAt), start: new Date(l.startAt).toISOString(),
    minutes: Math.round(l.ms / 6000) / 10, surah: l.surah, pageFrom: l.pageFrom, pageTo: l.pageTo, mode: l.mode,
  };
}

export type Filter = 'tout' | 'revision' | 'lecture';
export const matches = (s: { mode: SessionMode }, f: Filter) => f === 'tout' || s.mode === f;

/** Weeks of a month, Monday first; days outside the month are null. `month` is 0-11. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${year}-${pad(month + 1)}-${pad(i + 1)}`)];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

export interface DaySummary { minutes: number; pages: number; sessions: ReadingSession[]; legacyPages: number[]; read: boolean }

/**
 * One day: sessions (filtered), their minutes and distinct pages. `legacy` = pages of the old read log (no time, no mode):
 * counted under « Tout » only, and only when no session covers the day.
 */
export function daySummary(sessions: ReadingSession[], legacy: number[], date: string, f: Filter): DaySummary {
  const list = sessions.filter((s) => s.date === date && matches(s, f)).sort((a, b) => (a.start ?? '').localeCompare(b.start ?? ''));
  const pages = new Set<number>();
  list.forEach((s) => { for (let p = s.pageFrom; p <= s.pageTo; p++) pages.add(p); });
  const hasSessions = sessions.some((s) => s.date === date);
  const legacyPages = f === 'tout' && !hasSessions ? legacy : [];
  legacyPages.forEach((p) => pages.add(p));
  return { minutes: Math.round(list.reduce((n, s) => n + (s.minutes ?? 0), 0) * 10) / 10, pages: pages.size, sessions: list, legacyPages, read: list.length > 0 || legacyPages.length > 0 };
}

export function monthTotals(sessions: ReadingSession[], legacyByDay: Record<string, number[]>, year: number, month: number, f: Filter) {
  const prefix = `${year}-${pad(month + 1)}-`;
  const dates = new Set([...sessions.map((s) => s.date), ...Object.keys(legacyByDay)].filter((d) => d.startsWith(prefix)));
  let minutes = 0, pages = 0, days = 0;
  dates.forEach((d) => {
    const s = daySummary(sessions, legacyByDay[d] ?? [], d, f);
    minutes += s.minutes; pages += s.pages; if (s.read) days++;
  });
  return { minutes: Math.round(minutes), pages, days };
}

export const minutesLabel = (m: number | undefined) => (m === undefined ? '— min' : m < 1 ? '< 1 min' : `${Math.round(m)} min`);
