import { SURAHS } from '@/data/quran/quran-structure';
import { addDays, diffDays, formatCompact } from '@/lib/revision/schedule';
import {
  MAX_CYCLE_DAYS, MIN_CYCLE_DAYS, pageRuns, readingPages, validateReadingInput,
  type ReadingPlan, type ReadingScope, type ReadingScopeKind, type ReadingStatus,
} from './plan';

const surahName = (n: number) => SURAHS[n - 1]?.name ?? `Sourate ${n}`;
const TOTAL: Record<ReadingScopeKind, number> = { juz: 30, sourates: 114 };

/** Ids as ranges: [1, 2, 3, 7] -> [[1, 3], [7, 7]]. */
function idRuns(ids: number[]): [number, number][] {
  return pageRuns(ids);
}

/** Name of a plan as shown on its card: « Coran complet », « Juz 1 à 5 », « Al-Kahf à An-Nas ». */
export function readingPlanName(scope: ReadingScope): string {
  const ids = Array.from(new Set(scope.ids)).sort((a, b) => a - b);
  if (ids.length === TOTAL[scope.kind]) return 'Coran complet';
  const runs = idRuns(ids);
  if (scope.kind === 'juz') {
    if (runs.length === 1) return runs[0][0] === runs[0][1] ? `Juz ${runs[0][0]}` : `Juz ${runs[0][0]} à ${runs[0][1]}`;
    return ids.length <= 4 ? `Juz ${ids.join(', ')}` : `${ids.length} juz`;
  }
  if (runs.length === 1) return runs[0][0] === runs[0][1] ? surahName(runs[0][0]) : `${surahName(runs[0][0])} à ${surahName(runs[0][1])}`;
  return ids.length <= 3 ? ids.map(surahName).join(', ') : `${ids.length} sourates`;
}

/** Scope in numbers: « Juz 1 à 30 », « Sourates 18 à 114 », « Juz 1, 3, 7 ». */
export function readingScopeLabel(scope: ReadingScope): string {
  const ids = Array.from(new Set(scope.ids)).sort((a, b) => a - b);
  const word = scope.kind === 'juz' ? 'Juz' : ids.length > 1 ? 'Sourates' : 'Sourate';
  const runs = idRuns(ids);
  const text = runs.map(([a, b]) => (a === b ? String(a) : b === a + 1 ? `${a}, ${b}` : `${a} à ${b}`)).join(', ');
  return `${word} ${text}`;
}

/** Last day of the cycle: « sam. 9 janv. ». */
export const readingEndLabel = (plan: ReadingPlan) => formatCompact(addDays(plan.startDate, plan.cycleDays - 1));

/** « Juz 1 à 30 · 30 jours · fin le sam. 9 janv. » */
export function readingPlanMeta(plan: ReadingPlan): string {
  return `${readingScopeLabel(plan.scope)} · ${plan.cycleDays} jour${plan.cycleDays > 1 ? 's' : ''} · fin le ${readingEndLabel(plan)}`;
}

/** Pages as a short label: « p. 190 → 210 », several runs are joined by « · ». */
export function formatPageRuns(pages: number[]): string {
  const runs = pageRuns(pages);
  if (!runs.length) return '—';
  return runs.map(([a, b]) => (a === b ? `p. ${a}` : `p. ${a} → ${b}`)).join(' · ');
}

export type ReadingScreen = 'finished' | 'overdue' | 'late' | 'ongoing';

export interface ReadingView {
  /** `overdue`: the planned end is past and pages remain; `late`: behind the regular rhythm; `finished`: everything read. */
  screen: ReadingScreen;
  /** Today's share is read (but not the whole cycle). */
  dayDone: boolean;
  /** « Jour 11 » (1-based) out of `cycleDays`; capped at the cycle length. */
  dayNumber: number;
  percent: number;
  /** Pages of today's share already read. */
  partRead: number;
  partTotal: number;
  /** Sentence shown under the share when behind, null otherwise. */
  lateNote: string | null;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/** What the reading screen shows, derived from the status of the plan. */
export function readingView(plan: ReadingPlan, status: ReadingStatus): ReadingView {
  const { pagesTotal, pagesDone, todayPages, todayPagesLeft, lateBy, daysLeft, cycleOverdue, daysOver, finished } = status;
  const screen: ReadingScreen = finished ? 'finished' : cycleOverdue ? 'overdue' : lateBy > 0 ? 'late' : 'ongoing';
  let lateNote: string | null = null;
  if (screen === 'overdue') {
    lateNote = `La date de fin est dépassée de ${plural(daysOver, 'jour')} : il reste ${plural(pagesTotal - pagesDone, 'page')} à lire. Rien n’est perdu, le programme continue.`;
  } else if (screen === 'late') {
    const extra = Math.max(1, Math.ceil(lateBy / daysLeft));
    lateNote = `Le retard est réparti sur ${daysLeft > 1 ? `les ${daysLeft} jours restants` : 'le jour restant'} : environ ${plural(extra, 'page')} de plus par jour. La date de fin ne change pas.`;
  }
  return {
    screen,
    dayDone: !finished && todayPages.length > 0 && todayPagesLeft.length === 0,
    dayNumber: Math.min(plan.cycleDays, status.dayIndex + 1),
    percent: pagesTotal ? Math.round((pagesDone / pagesTotal) * 100) : 0,
    partRead: todayPages.length - todayPagesLeft.length,
    partTotal: todayPages.length,
    lateNote,
  };
}

export interface ReadingDay {
  date: string;
  /** Pages planned that day (regular rhythm for past days, remaining pages spread for coming days). */
  planned: number;
  /** Pages validated that day. */
  read: number;
  pages: number[];
  /** Past day only: what was planned was read. */
  complete: boolean;
}

/** Cumulative pages a regular rhythm has read at the start of day `index` (same formula as `readingStatus`). */
const target = (total: number, cycleDays: number, index: number) => Math.ceil((total * index) / cycleDays);

/** The days of the cycle before today, the most recent first. */
export function pastReadingDays(plan: ReadingPlan, today: string, count = 3): ReadingDay[] {
  const total = readingPages(plan.scope).length;
  const dayIndex = Math.min(diffDays(plan.startDate, today), plan.cycleDays);
  const days: ReadingDay[] = [];
  for (let i = dayIndex - 1; i >= 0 && days.length < count; i--) {
    const date = addDays(plan.startDate, i);
    const pages = plan.readByDay?.[date] ?? [];
    const planned = target(total, plan.cycleDays, i + 1) - target(total, plan.cycleDays, i);
    days.push({ date, planned, read: pages.length, pages, complete: pages.length >= planned });
  }
  return days;
}

/**
 * The coming days of the cycle: what is left after today's share spread over the days left, with the same rule as
 * `readingStatus` (pages / days left, rounded up). Empty once the cycle is overdue or finished.
 */
export function upcomingReadingDays(plan: ReadingPlan, status: ReadingStatus, today: string, count = 3): ReadingDay[] {
  if (status.finished || status.cycleOverdue) return [];
  const all = readingPages(plan.scope);
  const read = new Set(plan.pagesRead);
  const readToday = new Set(plan.readByDay?.[today] ?? []);
  const inShare = new Set(status.todayPages);
  let rest = all.filter((p) => (!read.has(p) || readToday.has(p)) && !inShare.has(p));
  const days: ReadingDay[] = [];
  for (let k = 1; k < status.daysLeft && days.length < count && rest.length; k++) {
    const share = Math.ceil(rest.length / (status.daysLeft - k));
    const pages = rest.slice(0, share);
    rest = rest.slice(share);
    days.push({ date: addDays(today, k), planned: pages.length, read: 0, pages, complete: false });
  }
  return days;
}

/** Next page to read in the share of the day: the next unread one after `current`, else the first unread one, else null. */
export function nextPartPage(part: number[], read: Iterable<number>, current: number): number | null {
  const done = new Set(read);
  const left = part.filter((p) => !done.has(p) && p !== current);
  return left.find((p) => p > current) ?? left[0] ?? null;
}

/** First unread page of the plan after `current` (to go on past the share of the day). */
export function nextPlanPage(planPages: number[], read: Iterable<number>, current: number): number | null {
  const done = new Set(read);
  return planPages.find((p) => p > current && !done.has(p)) ?? null;
}

export type DraftField = 'ids' | 'from' | 'to' | 'days';
export interface ReadingDraft {
  kind: ReadingScopeKind;
  /** Chosen juz (kind `juz`). */
  juz: number[];
  /** Range of surahs (kind `sourates`), inclusive. */
  from: number;
  to: number;
  days: number;
}
export interface DraftProblem { field: DraftField; message: string }

/** The ids a draft stands for: the chosen juz, or every surah from `from` to `to`. */
export function draftIds(draft: ReadingDraft): number[] {
  if (draft.kind === 'juz') return Array.from(new Set(draft.juz)).sort((a, b) => a - b);
  return Array.from({ length: Math.max(0, draft.to - draft.from + 1) }, (_, k) => draft.from + k);
}

/** What stops a draft from being saved, with the field to point at; null when it is valid. */
export function checkReadingDraft(draft: ReadingDraft): DraftProblem | null {
  if (draft.kind === 'sourates' && draft.to < draft.from) {
    return { field: 'to', message: `Choisissez une sourate après ${surahName(draft.from)}.` };
  }
  const message = validateReadingInput({ kind: draft.kind, ids: draftIds(draft), cycleDays: draft.days });
  if (!message) return null;
  const field: DraftField = /durée/i.test(message) ? 'days' : 'ids';
  return { field, message };
}

export interface DraftSummary {
  pages: number;
  /** Pages per day, lowest and highest share. */
  perDayMin: number;
  perDayMax: number;
  endDate: string;
}

/** « 604 pages en 30 jours, soit 20 à 21 pages par jour. Fin le mar. 19 janv. » */
export function summarizeDraft(draft: ReadingDraft, today: string, alreadyRead = 0): DraftSummary {
  const pages = readingPages({ kind: draft.kind, ids: draftIds(draft) }).length;
  const days = Math.min(MAX_CYCLE_DAYS, Math.max(MIN_CYCLE_DAYS, draft.days));
  const left = Math.max(0, pages - alreadyRead);
  return { pages, perDayMin: Math.floor(left / days), perDayMax: Math.ceil(left / days), endDate: addDays(today, days - 1) };
}

/** Today's part of the cycle for a toast or a card: « 21 pages aujourd’hui ». */
export const todayPartLabel = (status: ReadingStatus) => `${plural(status.todayPages.length, 'page')} aujourd’hui`;
