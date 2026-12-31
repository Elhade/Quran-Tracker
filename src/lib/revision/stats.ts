import { masteryOfPage, wordsOnPage } from '@/lib/revision/mastery';
import {
  PAGES_PER_HIZB, PAGES_PER_JUZ, addDays, bundleTitle, diffDays, getSurah, isRevisedToday, lastRevision, pageRange, pagesLabel, plannedDue, scopeLabel,
  type Level, type RevisionItem,
} from '@/lib/revision/schedule';

/** Strokes drawn at the stylus on a page from this many strokes: the page is "à surveiller". */
export const WATCH_FROM_STROKES = 1;
/** From this many strokes: the page is "difficile". */
export const HARD_FROM_STROKES = 3;

export type Difficulty = 'aucune' | 'surveiller' | 'difficile';

/** Difficulty of a page, measured by the number of strokes the user drew on it (0 → none, 1-2 → à surveiller, 3+ → difficile). */
export function pageDifficulty(strokeCount: number): Difficulty {
  if (strokeCount >= HARD_FROM_STROKES) return 'difficile';
  if (strokeCount >= WATCH_FROM_STROKES) return 'surveiller';
  return 'aucune';
}

/** Strokes by mushaf page (`useMarksStore().marks`); only the surah a stroke was drawn on matters here. */
export type MarksByPage = Record<number, { surah?: number; words?: string[]; color?: string }[] | undefined>;

/** Does a mark of this colour count as an error? (free mode: always; usage mode: see `countsAsFault`) */
export type FaultFilter = (color: string | undefined) => boolean;
const ALL_COUNT: FaultFilter = () => true;

/**
 * Difficulty of a page (spec V4 § 3.8): strokes anchored to words give a mastery in % (distinct marked words / words of the page);
 * free strokes (touching no word, or saved before anchoring) keep the old count. The worse of the two wins.
 * 90 % and more, or 80-89 %: nothing to report; 70-79 %: « à surveiller »; under 70 %: « difficile ».
 */
export function pageLevel(marks: MarksByPage, page: number, surah: number, counts: FaultFilter = ALL_COUNT): Difficulty {
  const here = (marks[page] ?? []).filter((m) => (m.surah ?? surah) === surah);
  const anchored = here.filter((m) => m.words?.length && counts(m.color));
  const free = here.filter((m) => !m.words?.length).length;
  const fromFree = pageDifficulty(free);
  if (!anchored.length) return fromFree;
  const faults = new Set(anchored.flatMap((m) => m.words!.filter((w) => w.startsWith(`${surah}:`))));
  const level = masteryOfPage(faults.size, wordsOnPage(page)).level;
  const fromWords: Difficulty = level === 'difficile' ? 'difficile' : level === 'renforcer' ? 'surveiller' : 'aucune';
  const rank: Record<Difficulty, number> = { aucune: 0, surveiller: 1, difficile: 2 };
  return rank[fromWords] >= rank[fromFree] ? fromWords : fromFree;
}

/** Strokes on a page that belong to a surah (a stroke saved without surah counts for every surah of its page). */
export function strokesOn(marks: MarksByPage, page: number, surah: number): number {
  return (marks[page] ?? []).filter((m) => (m.surah ?? surah) === surah).length;
}

/** Real mushaf pages covered by an item. */
export function pagesOf(item: RevisionItem): number[] {
  const [a, b] = pageRange(item);
  return Array.from({ length: b - a + 1 }, (_, k) => a + k);
}

/** Pages revised on each day, from the revision history of every item (a page shared by two items counts once). */
export function pagesByDay(items: RevisionItem[]): Map<string, Set<number>> {
  const out = new Map<string, Set<number>>();
  items.forEach((i) => {
    const pages = pagesOf(i);
    i.history.forEach((d) => {
      const set = out.get(d) ?? new Set<number>();
      pages.forEach((p) => set.add(p));
      out.set(d, set);
    });
  });
  return out;
}

export interface DayPoint { date: string; pages: number; hizb: number }

/** The last `days` days (oldest first, today last) with pages and hizb revised. */
export function dailySeries(items: RevisionItem[], today: string, days: number): DayPoint[] {
  const byDay = pagesByDay(items);
  return Array.from({ length: days }, (_, k) => {
    const date = addDays(today, k - (days - 1));
    const pages = byDay.get(date)?.size ?? 0;
    return { date, pages, hizb: pages / PAGES_PER_HIZB };
  });
}

/** Every page covered by at least one tracked item. */
export function coveredPages(items: RevisionItem[]): Set<number> {
  return new Set(items.flatMap(pagesOf));
}

export interface Coverage { surahs: number; pages: number; hizb: number; juz: number; percent: number }
export function coverage(items: RevisionItem[]): Coverage {
  const pages = coveredPages(items).size;
  return {
    surahs: new Set(items.map((i) => i.surahNumber)).size,
    pages,
    hizb: pages / PAGES_PER_HIZB,
    juz: pages / PAGES_PER_JUZ,
    percent: Math.round((pages / 604) * 100),
  };
}

export interface BlockStat {
  item: RevisionItem;
  pages: number[];
  /** pages of the block with 3+ strokes */
  hard: number[];
  /** pages of the block with 1-2 strokes */
  watch: number[];
  late: number; // days late (0 = not late)
  doneToday: boolean;
}

export interface SurahStat {
  /** stable id of the entry: surah, cut-up block, or juz/hizb bundle */
  key: string;
  surahNumber: number;
  name: string;
  /** scope shown under the name, as in « Mes sourates » ("Moitié 1", "Juz 30"…); empty for surah-level stats */
  label: string;
  levels: Level[];
  items: RevisionItem[];
  blocks: BlockStat[];
  pages: number;
  /** difficult pages (3+ strokes), ascending: the difficulty of a surah is the aggregate of its pages */
  hard: number[];
  /** pages to watch (1-2 strokes), ascending */
  watch: number[];
  /** pages without any stroke */
  clean: number;
  /** strokes drawn over the pages of the entry */
  strokes: number;
  lastRead: string | null;
  late: number;          // worst delay among its blocks
  nextDue: string | null; // earliest due among blocks not done today
  /** Higher = needs revision sooner. Difficult pages weigh most, then lateness, then never-read, then pages to watch. */
  score: number;
  reasons: string[];
  /** item to open in the reader: the most overdue block still to do today, else the first block */
  target: RevisionItem;
}

interface Ctx { marks: MarksByPage; today: string; counts?: FaultFilter }

function buildStat(
  list: RevisionItem[], ctx: Ctx,
  meta: { key: string; surahNumber: number; name: string; label: string },
): SurahStat {
  const { marks, today, counts } = ctx;
  const blocks: BlockStat[] = list.map((item) => {
    const pages = pagesOf(item);
    const done = isRevisedToday(item, today);
    const due = plannedDue(item, today);
    const level = (p: number) => pageLevel(marks, p, item.surahNumber, counts);
    return {
      item, pages,
      hard: pages.filter((p) => level(p) === 'difficile'),
      watch: pages.filter((p) => level(p) === 'surveiller'),
      late: !done && due < today ? diffDays(due, today) : 0,
      doneToday: done,
    };
  });
  const all = Array.from(new Set(blocks.flatMap((b) => b.pages))).sort((a, b) => a - b);
  const hard = Array.from(new Set(blocks.flatMap((b) => b.hard))).sort((a, b) => a - b);
  const watch = Array.from(new Set(blocks.flatMap((b) => b.watch))).filter((p) => !hard.includes(p)).sort((a, b) => a - b);
  const strokes = blocks.reduce((n, b) => n + b.pages.reduce((m, p) => m + strokesOn(marks, p, b.item.surahNumber), 0), 0);
  const last = list.map(lastRevision).filter((d): d is string => !!d).sort().slice(-1)[0] ?? null;
  const late = Math.max(0, ...blocks.map((b) => b.late));
  const pending = blocks.filter((b) => !b.doneToday).map((b) => plannedDue(b.item, today)).sort();
  const neverRead = last === null;

  const reasons: string[] = [];
  if (hard.length) reasons.push(`${hard.length} page${hard.length > 1 ? 's' : ''} difficile${hard.length > 1 ? 's' : ''}`);
  if (watch.length) reasons.push(`${watch.length} page${watch.length > 1 ? 's' : ''} à surveiller`);
  if (late > 0) reasons.push(`en retard de ${late} j`);
  if (neverRead) reasons.push('jamais révisée');
  else if (last && diffDays(last, today) >= 14) reasons.push(`dernière lecture il y a ${diffDays(last, today)} j`);

  const target = [...blocks].filter((b) => !b.doneToday).sort((a, b) => plannedDue(a.item, today).localeCompare(plannedDue(b.item, today)))[0]?.item ?? list[0];
  return {
    ...meta,
    levels: Array.from(new Set(list.map((i) => i.level))),
    items: list, blocks,
    pages: all.length, hard, watch, clean: all.length - hard.length - watch.length, strokes,
    lastRead: last, late,
    nextDue: pending[0] ?? null,
    score: hard.length * 3 + watch.length + late * 2 + (neverRead ? 3 : 0),
    reasons, target,
  };
}

/** One entry per surah, all its blocks together. */
export function surahStats(items: RevisionItem[], marks: MarksByPage, today: string, counts?: FaultFilter): SurahStat[] {
  const ctx: Ctx = { marks, today, counts };
  const bySurah = new Map<number, RevisionItem[]>();
  items.forEach((i) => bySurah.set(i.surahNumber, [...(bySurah.get(i.surahNumber) ?? []), i]));
  return Array.from(bySurah.entries()).map(([n, list]) =>
    buildStat(list, ctx, { key: `s${n}`, surahNumber: n, name: getSurah(n)?.name ?? `Sourate ${n}`, label: '' }));
}

/**
 * One entry per card of « Mes sourates »: a whole surah, a block (moitié, juz, pages…), a cut-up block
 * (its parts stay together) or a juz/hizb bundle. Same titles and labels as the cards there.
 */
export function entryStats(items: RevisionItem[], marks: MarksByPage, today: string, counts?: FaultFilter): SurahStat[] {
  const ctx: Ctx = { marks, today, counts };
  const groups = new Map<string, RevisionItem[]>();
  items.forEach((i) => { const k = i.bundleId ?? i.groupId ?? i.id; groups.set(k, [...(groups.get(k) ?? []), i]); });
  return Array.from(groups.entries()).map(([key, list]) => {
    const lead = [...list].sort((a, b) => (a.partIndex ?? 0) - (b.partIndex ?? 0) || a.surahNumber - b.surahNumber)[0];
    if (lead.bundleId) {
      const names = Array.from(new Set(list.map((p) => p.surahNumber))).sort((a, b) => a - b).map((n) => getSurah(n)?.name ?? '');
      return buildStat(list, ctx, {
        key, surahNumber: lead.surahNumber, name: bundleTitle(lead), label: names.length <= 3 ? names.join(' · ') : `${names.length} sourates`,
      });
    }
    const grouped = list.length > 1 || !!lead.groupId;
    const scope = grouped && lead.origin ? { ...lead, ...lead.origin, groupId: undefined } : lead;
    return buildStat(list, ctx, {
      key, surahNumber: lead.surahNumber, name: getSurah(lead.surahNumber)?.name ?? `Sourate ${lead.surahNumber}`,
      label: scope.split === 'sourate' ? pagesLabel(scope) : scopeLabel(scope),
    });
  });
}

export type Mastery = 'retravailler' | 'consolider' | 'solide';

/**
 * retravailler: a difficult page (3+ strokes) or a late block.
 * consolider: pages to watch (1-2 strokes), or never revised yet.
 * solide: revised at least once, on time, and not a single stroke on its pages.
 */
export function masteryOf(s: SurahStat): Mastery {
  if (s.hard.length > 0 || s.late > 0) return 'retravailler';
  if (s.watch.length > 0 || s.lastRead === null) return 'consolider';
  return 'solide';
}

export interface DifficultySummary {
  /** tracked pages (union of every item) */
  total: number;
  /** tracked pages with 3+ strokes, ascending */
  hard: number[];
  /** tracked pages with 1-2 strokes, ascending */
  watch: number[];
  /** tracked pages without stroke */
  clean: number;
}

/** Difficulty of every tracked page: feeds the summary strip of /progression. */
export function difficultySummary(items: RevisionItem[], marks: MarksByPage, counts?: FaultFilter): DifficultySummary {
  const pages = Array.from(coveredPages(items)).sort((a, b) => a - b);
  // a page shared by two surahs is as difficult as its worst surah
  const rank: Record<Difficulty, number> = { aucune: 0, surveiller: 1, difficile: 2 };
  const worst = new Map<number, Difficulty>();
  items.forEach((i) => pagesOf(i).forEach((p) => {
    const d = pageLevel(marks, p, i.surahNumber, counts);
    if (rank[d] > rank[worst.get(p) ?? 'aucune']) worst.set(p, d);
  }));
  const of = (d: Difficulty) => pages.filter((p) => worst.get(p) === d);
  const hard = of('difficile'), watch = of('surveiller');
  return { total: pages.length, hard, watch, clean: pages.length - hard.length - watch.length };
}
