import { SURAHS, unitPageRange } from '@/data/quran/quran-structure';
import { addDays, diffDays } from '@/lib/revision/schedule';

export type ReadingScopeKind = 'sourates' | 'juz';
export interface ReadingScope { kind: ReadingScopeKind; ids: number[] }

export const MIN_CYCLE_DAYS = 1;
export const MAX_CYCLE_DAYS = 30;

/** A cycle that was read to the end. */
export interface ReadingCycleRecord {
  cycleIndex: number;
  startDate: string;
  /** Last day planned for the cycle. */
  endDate: string;
  completedOn: string;
  pagesTotal: number;
  /** Days between the planned end and the real completion (0 = on time). */
  daysLate: number;
}

export interface ReadingPlan {
  id: string;
  scope: ReadingScope;
  cycleDays: number;
  /** First day of the current cycle (ISO YYYY-MM-DD). */
  startDate: string;
  /** Pages validated in the current cycle, sorted. */
  pagesRead: number[];
  /** Pages validated each day of the current cycle, so today's share stays the same while the day goes on. */
  readByDay: Record<string, number[]>;
  cycleIndex: number;
  history: ReadingCycleRecord[];
}

export interface ReadingInput { kind: ReadingScopeKind; ids: number[]; cycleDays: number }

/** Message meant to be shown as is. */
export class ReadingPlanError extends Error {
  constructor(message: string) { super(message); this.name = 'ReadingPlanError'; }
}

const MAX_ID: Record<ReadingScopeKind, number> = { sourates: 114, juz: 30 };
const WORD: Record<ReadingScopeKind, { one: string; unknown: string; none: string }> = {
  sourates: { one: 'sourate', unknown: 'Sourate inconnue', none: 'Choisissez au moins une sourate.' },
  juz: { one: 'juz', unknown: 'Juz inconnu', none: 'Choisissez au moins un juz.' },
};

/** Why a reading plan cannot be created from this input, or null when it is valid. */
export function validateReadingInput(input: ReadingInput): string | null {
  const { kind, ids, cycleDays } = input;
  if (!Number.isInteger(cycleDays) || cycleDays < MIN_CYCLE_DAYS || cycleDays > MAX_CYCLE_DAYS) {
    return `La durée du cycle doit être comprise entre ${MIN_CYCLE_DAYS} et ${MAX_CYCLE_DAYS} jours.`;
  }
  if (!WORD[kind]) return 'Choisissez des sourates ou des juz.';
  if (!ids.length) return WORD[kind].none;
  const bad = ids.find((n) => !Number.isInteger(n) || n < 1 || n > MAX_ID[kind]);
  if (bad !== undefined) return `${WORD[kind].unknown} : ${bad}.`;
  return null;
}

/** Pages of the scope in mushaf order, without duplicates (two consecutive juz share a page). */
export function readingPages(scope: ReadingScope): number[] {
  const pages = new Set<number>();
  scope.ids.forEach((id) => {
    const [a, b] = scope.kind === 'juz' ? unitPageRange('juz', id) : [SURAHS[id - 1].pageStart, SURAHS[id - 1].pageEnd];
    for (let p = a; p <= b; p++) pages.add(p);
  });
  return Array.from(pages).sort((x, y) => x - y);
}

/** Consecutive pages grouped as ranges: [3, 4, 5, 9] -> [[3, 5], [9, 9]]. */
export function pageRuns(pages: number[]): [number, number][] {
  const runs: [number, number][] = [];
  Array.from(new Set(pages)).sort((a, b) => a - b).forEach((p) => {
    const last = runs[runs.length - 1];
    if (last && p === last[1] + 1) last[1] = p; else runs.push([p, p]);
  });
  return runs;
}

export function createReadingPlan(input: ReadingInput, today: string, id: string): ReadingPlan {
  const error = validateReadingInput(input);
  if (error) throw new ReadingPlanError(error);
  const ids = Array.from(new Set(input.ids)).sort((a, b) => a - b);
  return { id, scope: { kind: input.kind, ids }, cycleDays: input.cycleDays, startDate: today, pagesRead: [], readByDay: {}, cycleIndex: 1, history: [] };
}

export interface ReadingStatus {
  /** 0 on the first day of the cycle; goes past cycleDays - 1 when the cycle is overdue. */
  dayIndex: number;
  /** Days left to finish the cycle, today included (at least 1). */
  daysLeft: number;
  /** Last day planned for the cycle. */
  endDate: string;
  pagesTotal: number;
  pagesDone: number;
  /** Today's share: fixed at the start of the day, so it does not shrink as pages are validated. */
  todayPages: number[];
  /** Today's pages not validated yet. */
  todayPagesLeft: number[];
  /** Pages that a regular rhythm would have read before today. */
  expectedDone: number;
  /** Pages behind the regular rhythm (0 once caught up). */
  lateBy: number;
  /** The cycle is over and not everything is read: it goes on, nothing is lost. */
  cycleOverdue: boolean;
  /** Days past the planned end (0 when not overdue). */
  daysOver: number;
  finished: boolean;
}

/**
 * Where a plan stands today. Share of the day = pages not read at the start of the day / days left,
 * rounded up, so a late reader sees the next shares grow while the end of the cycle stays fixed.
 */
export function readingStatus(plan: ReadingPlan, today: string): ReadingStatus {
  const all = readingPages(plan.scope);
  const read = new Set(plan.pagesRead);
  const readToday = new Set(plan.readByDay?.[today] ?? []);
  const toReadAtStart = all.filter((p) => !read.has(p) || readToday.has(p));

  const dayIndex = Math.max(0, diffDays(plan.startDate, today));
  const daysLeft = Math.max(1, plan.cycleDays - dayIndex);
  const share = Math.ceil(toReadAtStart.length / daysLeft);
  const todayPages = toReadAtStart.slice(0, share);

  const pagesDone = all.filter((p) => read.has(p)).length;
  const overdue = dayIndex >= plan.cycleDays;
  const expectedDone = overdue ? all.length : Math.ceil((all.length * dayIndex) / plan.cycleDays);
  const finished = pagesDone === all.length;
  return {
    dayIndex, daysLeft, endDate: addDays(plan.startDate, plan.cycleDays - 1),
    pagesTotal: all.length, pagesDone,
    todayPages, todayPagesLeft: todayPages.filter((p) => !read.has(p)),
    expectedDone, lateBy: Math.max(0, expectedDone - pagesDone),
    cycleOverdue: overdue && !finished, daysOver: overdue ? dayIndex - plan.cycleDays + 1 : 0,
    finished,
  };
}

/** Validate pages (those outside the plan or already read are ignored). */
export function markPages(plan: ReadingPlan, pages: number[], today: string): ReadingPlan {
  const inPlan = new Set(readingPages(plan.scope));
  const read = new Set(plan.pagesRead);
  const fresh = Array.from(new Set(pages)).filter((p) => inPlan.has(p) && !read.has(p));
  if (!fresh.length) return plan;
  return {
    ...plan,
    pagesRead: [...plan.pagesRead, ...fresh].sort((a, b) => a - b),
    readByDay: { ...plan.readByDay, [today]: [...(plan.readByDay?.[today] ?? []), ...fresh].sort((a, b) => a - b) },
  };
}

/** Take validated pages back (misclick). */
export function unmarkPages(plan: ReadingPlan, pages: number[]): ReadingPlan {
  const drop = new Set(pages);
  if (!plan.pagesRead.some((p) => drop.has(p))) return plan;
  const readByDay: Record<string, number[]> = {};
  Object.entries(plan.readByDay ?? {}).forEach(([d, list]) => {
    const kept = list.filter((p) => !drop.has(p));
    if (kept.length) readByDay[d] = kept;
  });
  return { ...plan, pagesRead: plan.pagesRead.filter((p) => !drop.has(p)), readByDay };
}

function closeCycle(plan: ReadingPlan, completedOn: string): ReadingCycleRecord {
  const endDate = addDays(plan.startDate, plan.cycleDays - 1);
  return {
    cycleIndex: plan.cycleIndex, startDate: plan.startDate, endDate, completedOn,
    pagesTotal: readingPages(plan.scope).length, daysLate: Math.max(0, diffDays(endDate, completedOn)),
  };
}

const lastReadDay = (plan: ReadingPlan, fallback: string) => Object.keys(plan.readByDay ?? {}).sort().slice(-1)[0] ?? fallback;

/**
 * Cycle rollover: once the planned end is reached with everything read, the next cycle starts
 * (on the day after the planned end, or on the day the reading was completed if that was later).
 * A cycle that is not finished is left as it is: it goes on and is flagged overdue.
 */
export function advanceIfDue(plan: ReadingPlan, today: string): ReadingPlan {
  const dayIndex = diffDays(plan.startDate, today);
  if (dayIndex < plan.cycleDays) return plan;
  if (!readingStatus(plan, today).finished) return plan;
  const completedOn = lastReadDay(plan, today);
  const boundary = addDays(plan.startDate, plan.cycleDays * Math.floor(dayIndex / plan.cycleDays));
  return {
    ...plan,
    startDate: completedOn > boundary ? completedOn : boundary,
    pagesRead: [], readByDay: {}, cycleIndex: plan.cycleIndex + 1,
    history: [...plan.history, closeCycle(plan, completedOn)],
  };
}

/** Start the cycle again from today: a cycle read to the end is archived, an unfinished one is just abandoned. */
export function restartCycle(plan: ReadingPlan, today: string): ReadingPlan {
  const finished = readingStatus(plan, today).finished;
  return {
    ...plan, startDate: today, pagesRead: [], readByDay: {},
    cycleIndex: finished ? plan.cycleIndex + 1 : plan.cycleIndex,
    history: finished ? [...plan.history, closeCycle(plan, lastReadDay(plan, today))] : plan.history,
  };
}

/**
 * Change the scope or the length of a plan: pages already read that are still in the new scope stay read, and the rest is
 * spread from today over the new length (the cycle number and the history are kept).
 */
export function updateReadingPlan(plan: ReadingPlan, input: ReadingInput, today: string): ReadingPlan {
  const error = validateReadingInput(input);
  if (error) throw new ReadingPlanError(error);
  const ids = Array.from(new Set(input.ids)).sort((a, b) => a - b);
  const scope: ReadingScope = { kind: input.kind, ids };
  const inScope = new Set(readingPages(scope));
  const readByDay: Record<string, number[]> = {};
  Object.entries(plan.readByDay ?? {}).forEach(([d, list]) => {
    const kept = list.filter((p) => inScope.has(p));
    if (kept.length) readByDay[d] = kept;
  });
  return { ...plan, scope, cycleDays: input.cycleDays, startDate: today, pagesRead: plan.pagesRead.filter((p) => inScope.has(p)), readByDay };
}
