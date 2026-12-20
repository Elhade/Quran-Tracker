import {
  DEFAULT_LEVEL_DAYS, PAGES_PER_HIZB, PAGES_PER_JUZ, addDays, bundleTitle, diffDays, getSurah, isRevisedToday, lastRevision, pageRange, pagesLabel, plannedDue, scopeLabel,
  type Level, type LevelDays, type RevisionItem,
} from '@/lib/revision/schedule';

export type Rating = 'difficile' | 'ok' | 'facile';
/** date (ISO) → mushaf page → rating given when the page was validated in the reader */
export type ReadLog = Record<string, Record<number, Rating>>;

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

/** Most recent rating of each page. */
export function latestRatings(log: ReadLog): Map<number, { rating: Rating; date: string }> {
  const out = new Map<number, { rating: Rating; date: string }>();
  Object.keys(log).sort().forEach((date) => {
    Object.entries(log[date]).forEach(([page, rating]) => out.set(Number(page), { rating, date }));
  });
  return out;
}

/** Every rating of every page, oldest first. */
export function ratingHistory(log: ReadLog): Map<number, { date: string; rating: Rating }[]> {
  const out = new Map<number, { date: string; rating: Rating }[]>();
  Object.keys(log).sort().forEach((date) => {
    Object.entries(log[date]).forEach(([page, rating]) => {
      const n = Number(page);
      out.set(n, [...(out.get(n) ?? []), { date, rating }]);
    });
  });
  return out;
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
  difficile: number[];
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
  difficile: number[];
  ok: number;
  facile: number;
  unrated: number;
  lastRead: string | null;
  late: number;          // worst delay among its blocks
  nextDue: string | null; // earliest due among blocks not done today
  /** difficult pages rated "difficile" at least twice: not a slip, a real weak spot */
  chronic: number[];
  /** pages whose last two ratings (on two different days) are both "facile" */
  stableFacile: number;
  /** all pages are stable-facile but the block has not been read for more than 2 cycles */
  stale: boolean;
  /** difficult pages before / after the latest reading session on this block (null = no earlier rating) */
  trend: { before: number; now: number } | null;
  /** why a "consolider" / "retravailler" block is not "solide" yet */
  note: string | null;
  /** Higher = needs revision sooner. Difficult pages weigh most, then lateness, then never-read. */
  score: number;
  reasons: string[];
  /** item to open in the reader: the most overdue block still to do today, else the first block */
  target: RevisionItem;
}

interface Ctx { ratings: ReturnType<typeof latestRatings>; hist: ReturnType<typeof ratingHistory>; today: string; levelDays: LevelDays }

function buildStat(
  list: RevisionItem[], ctx: Ctx,
  meta: { key: string; surahNumber: number; name: string; label: string },
): SurahStat {
  const { ratings, hist, today, levelDays } = ctx;
  const blocks: BlockStat[] = list.map((item) => {
    const pages = pagesOf(item);
    const done = isRevisedToday(item, today);
    const due = plannedDue(item, today);
    return {
      item, pages,
      difficile: pages.filter((p) => ratings.get(p)?.rating === 'difficile'),
      late: !done && due < today ? diffDays(due, today) : 0,
      doneToday: done,
    };
  });
  const all = Array.from(new Set(blocks.flatMap((b) => b.pages))).sort((a, b) => a - b);
  const kind = (r: Rating) => all.filter((p) => ratings.get(p)?.rating === r);
  const difficile = kind('difficile');
  const ok = kind('ok').length, facile = kind('facile').length;
  const last = list.map(lastRevision).filter((d): d is string => !!d).sort().slice(-1)[0] ?? null;
  const late = Math.max(0, ...blocks.map((b) => b.late));
  const pending = blocks.filter((b) => !b.doneToday).map((b) => plannedDue(b.item, today)).sort();
  const neverRead = last === null;

  const reasons: string[] = [];
  if (difficile.length) reasons.push(`${difficile.length} page${difficile.length > 1 ? 's' : ''} difficile${difficile.length > 1 ? 's' : ''}`);
  if (late > 0) reasons.push(`en retard de ${late} j`);
  if (neverRead) reasons.push('jamais révisée');
  else if (last && diffDays(last, today) >= 14) reasons.push(`dernière lecture il y a ${diffDays(last, today)} j`);

  const chronic = difficile.filter((p) => (hist.get(p) ?? []).filter((h) => h.rating === 'difficile').length >= 2);
  const stableFacile = all.filter((p) => { const h = hist.get(p) ?? []; return h.length >= 2 && h[h.length - 1].rating === 'facile' && h[h.length - 2].rating === 'facile'; }).length;
  const cycle = Math.max(1, levelDays[list[0].level]);
  const stale = !!last && stableFacile === all.length && all.length > 0 && diffDays(last, today) > 2 * cycle;

  // trend: difficult pages just before the latest reading session of this block vs now
  const lastDate = all.flatMap((p) => (hist.get(p) ?? []).map((h) => h.date)).sort().slice(-1)[0];
  let trend: SurahStat['trend'] = null;
  if (lastDate) {
    const before = (p: number) => (hist.get(p) ?? []).filter((h) => h.date < lastDate).slice(-1)[0];
    if (all.some((p) => before(p))) trend = { before: all.filter((p) => before(p)?.rating === 'difficile').length, now: difficile.length };
  }

  let note: string | null = null;
  if (chronic.length) note = `${chronic.length} page${chronic.length > 1 ? 's' : ''} chronique${chronic.length > 1 ? 's' : ''} (difficile plusieurs fois)`;
  else if (!difficile.length && late === 0) {
    if (stale) note = `À rafraîchir : lue il y a ${diffDays(last!, today)} j`;
    else if (all.length > 0 && facile === all.length && stableFacile < all.length) note = 'À confirmer : une 2e lecture facile la rendra solide';
    else if (all.length - difficile.length - ok - facile > 0) note = `${all.length - difficile.length - ok - facile} page${all.length - difficile.length - ok - facile > 1 ? 's' : ''} pas encore notée${all.length - difficile.length - ok - facile > 1 ? 's' : ''}`;
  }

  const target = [...blocks].filter((b) => !b.doneToday).sort((a, b) => plannedDue(a.item, today).localeCompare(plannedDue(b.item, today)))[0]?.item ?? list[0];
  return {
    ...meta,
    levels: Array.from(new Set(list.map((i) => i.level))),
    items: list, blocks,
    pages: all.length, difficile, ok, facile, unrated: all.length - difficile.length - ok - facile,
    lastRead: last, late,
    nextDue: pending[0] ?? null,
    score: difficile.length * 3 + late * 2 + (neverRead ? 3 : 0),
    reasons, target, chronic, stableFacile, stale, trend, note,
  };
}

/** One entry per surah, all its blocks together. */
export function surahStats(items: RevisionItem[], log: ReadLog, today: string, levelDays: LevelDays = DEFAULT_LEVEL_DAYS): SurahStat[] {
  const ctx: Ctx = { ratings: latestRatings(log), hist: ratingHistory(log), today, levelDays };
  const bySurah = new Map<number, RevisionItem[]>();
  items.forEach((i) => bySurah.set(i.surahNumber, [...(bySurah.get(i.surahNumber) ?? []), i]));
  return Array.from(bySurah.entries()).map(([n, list]) =>
    buildStat(list, ctx, { key: `s${n}`, surahNumber: n, name: getSurah(n)?.name ?? `Sourate ${n}`, label: '' }));
}

/**
 * One entry per card of « Mes sourates »: a whole surah, a block (moitié, juz, pages…), a cut-up block
 * (its parts stay together) or a juz/hizb bundle. Same titles and labels as the cards there.
 */
export function entryStats(items: RevisionItem[], log: ReadLog, today: string, levelDays: LevelDays = DEFAULT_LEVEL_DAYS): SurahStat[] {
  const ctx: Ctx = { ratings: latestRatings(log), hist: ratingHistory(log), today, levelDays };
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
 * retravailler: a difficult page or a late block.
 * solide: every page "facile" on its last TWO readings, and read within the last 2 cycles.
 * consolider: everything else (OK pages, pages not rated yet, a single easy reading, a block gone stale).
 */
export function masteryOf(s: SurahStat): Mastery {
  if (s.difficile.length > 0 || s.late > 0) return 'retravailler';
  if (s.pages > 0 && s.stableFacile === s.pages && !s.stale) return 'solide';
  return 'consolider';
}

export interface RatingSummary {
  /** tracked pages (union of every item) */
  total: number;
  /** tracked pages whose latest rating is "difficile", ascending */
  difficile: number[];
  ok: number;
  facile: number;
  unrated: number;
}

/** Latest rating of every tracked page: feeds the summary strip and the "difficult pages" reading session. */
export function ratingSummary(items: RevisionItem[], log: ReadLog): RatingSummary {
  const ratings = latestRatings(log);
  const pages = Array.from(coveredPages(items)).sort((a, b) => a - b);
  const of = (r: Rating) => pages.filter((p) => ratings.get(p)?.rating === r);
  const difficile = of('difficile');
  const ok = of('ok').length, facile = of('facile').length;
  return { total: pages.length, difficile, ok, facile, unrated: pages.length - difficile.length - ok - facile };
}

/** Pages that were difficult and are now OK / easy, rated within the last `days` days. */
export function recoveredPages(items: RevisionItem[], log: ReadLog, today: string, days = 30): number {
  const hist = ratingHistory(log);
  const since = addDays(today, -days);
  let n = 0;
  coveredPages(items).forEach((p) => {
    const h = hist.get(p) ?? [];
    const last = h[h.length - 1];
    if (last && last.rating !== 'difficile' && last.date >= since && h.slice(0, -1).some((x) => x.rating === 'difficile')) n++;
  });
  return n;
}
