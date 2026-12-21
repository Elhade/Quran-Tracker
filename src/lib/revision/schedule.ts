import {
  SURAHS, RUBS, unitPageRange, unitSurahs, pageOfVerse, versePosition, firstVerseOnPage, lastVerseOnPage,
} from '@/data/quran/quran-structure';

export type Level = 'nouveau' | 'intermediaire' | 'ancien';
export type Split =
  | 'sourate' | 'juz' | 'hizb' | 'rub'
  | 'page' | 'verset' | 'moitie' | 'tiers' | 'quart';

export type VerseSpan = [number, number];
/** How a long block is revised (not how it was memorised). Absent = hizb by hizb above DEFAULT_SPLIT_HIZB. */
export type ReviewMode = 'hizb' | 'tout' | 'moitie' | 'tiers' | 'quart';
/** `spans`: parts fine-tuned by the user, replacing the proposed cut of `mode`. */
export interface Revise { mode: ReviewMode; spans?: VerseSpan[] }

export interface RevisionItem {
  revise?: Revise;
  id: string;
  surahNumber: number;
  level: Level;
  split: Split;
  from?: number;
  to?: number;
  part?: number;
  history: string[]; // ISO dates (YYYY-MM-DD) of completed revisions
  due: string; // next planned revision date
  lastMark?: { date: string; prevDue: string }; // lets today's validation be undone
  // set when a big block was cut into parts planned (and validated) separately
  groupId?: string;
  partIndex?: number;
  partCount?: number;
  origin?: { split: Split; from?: number; to?: number; part?: number };
  // a juz / hizb spanning several surahs is stored as one item per surah, sharing this id (same due date, one card)
  bundleId?: string;
  createdAt: string;
}

export type LevelDays = Record<Level, number>;
export const DEFAULT_LEVEL_DAYS: LevelDays = { nouveau: 1, intermediaire: 3, ancien: 7 };

/** Manual mode limits: the user decides, within these maximums. */
export const MAX_CYCLE: LevelDays = { nouveau: 10, intermediaire: 15, ancien: 30 };
/** Semi-auto mode limits: cycles are forced to stay under these. */
export const AUTO_MAX_CYCLE: LevelDays = { nouveau: 2, intermediaire: 7, ancien: 10 };

export const LEVELS: Level[] = ['nouveau', 'intermediaire', 'ancien'];
export const LEVEL_LABEL: Record<Level, string> = {
  nouveau: 'Nouveau',
  intermediaire: 'Intermédiaire',
  ancien: 'Ancien',
};
export const LEVEL_STYLE: Record<Level, { badgeBg: string; badgeText: string; dot: string; colBg: string; colBorder: string }> = {
  nouveau:       { badgeBg: '#dcf2e2', badgeText: '#1f6b3a', dot: '#2f9e57', colBg: '#eef8f0', colBorder: '#cfe8d5' },
  intermediaire: { badgeBg: '#fdeecb', badgeText: '#8a5a00', dot: '#e5a823', colBg: '#fff7e6', colBorder: '#f3dfae' },
  ancien:        { badgeBg: '#fde1df', badgeText: '#a31d1d', dot: '#d83a34', colBg: '#fff0ef', colBorder: '#f4c9c6' },
};

export const SPLITS: { key: Split; label: string }[] = [
  { key: 'sourate', label: 'Sourate' },
  { key: 'juz', label: 'Juz' },
  { key: 'hizb', label: 'Hizb' },
  { key: 'rub', label: "Rub'" },
  { key: 'page', label: 'Page' },
  { key: 'verset', label: 'Verset' },
  { key: 'moitie', label: 'Moitié' },
  { key: 'tiers', label: 'Tiers' },
  { key: 'quart', label: 'Quart' },
];

export const PART_COUNT: Partial<Record<Split, number>> = { moitie: 2, tiers: 3, quart: 4 };
export const RANGE_SPLITS: Split[] = ['juz', 'hizb', 'rub', 'page', 'verset'];

export function getSurah(n: number) {
  return SURAHS.find(s => s.number === n);
}

/** Default bounds of a range split for a given surah. */
export function rangeBounds(split: Split, surahNumber: number): [number, number] {
  const s = getSurah(surahNumber);
  switch (split) {
    case 'verset': return [1, s?.verseCount ?? 1];
    case 'page':   return [s?.pageStart ?? 1, s?.pageEnd ?? 604];
    case 'juz':    return [1, 30];
    case 'hizb':   return [1, 60];
    case 'rub':    return [1, 240];
    default:       return [1, 1];
  }
}

const ORD_F = ['', '1re', '2e', '3e', '4e'];
const ORD_M = ['', '1er', '2e', '3e', '4e'];

/** Title of a juz/hizb bundle, e.g. "Juz 4" or "Hizb 7 – 8". */
export function bundleTitle(item: RevisionItem): string {
  const word = item.split === 'hizb' ? 'Hizb' : 'Juz';
  const f = item.from ?? 1, t = item.to ?? f;
  return f === t ? `${word} ${f}` : `${word} ${f} – ${t}`;
}

/** Above this many surahs, a juz/hizb is shown as gauges of its hizb/rub' instead of surah by surah. */
export const MAX_NAMED_SURAHS = 5;

export interface SubUnit { label: string; surahs: number[]; pages: number }

/** Hizb of a juz (or rub' of a hizb) with the surahs each holds; null when the bundle is small enough to list its surahs. */
export function compactUnits(scope: { split: Split; from?: number; to?: number }): SubUnit[] | null {
  if (scope.split !== 'juz' && scope.split !== 'hizb') return null;
  const from = scope.from ?? 1, to = scope.to ?? from;
  if (unitSurahs(scope.split, from, to).length <= MAX_NAMED_SURAHS) return null;
  const sub = scope.split === 'juz' ? 'hizb' : 'rub';
  const k = scope.split === 'juz' ? 2 : 4;
  return Array.from({ length: (to - from + 1) * k }, (_, i) => {
    const n = (from - 1) * k + 1 + i;
    const [a, b] = unitPageRange(sub, n);
    return { label: sub === 'hizb' ? `Hizb ${n}` : `Rub' ${n}`, surahs: unitSurahs(sub, n).map((u) => u.surahNumber), pages: b - a + 1 };
  });
}

/** One line of a daily list: a plain item, or all the surah segments of a juz/hizb bundle together. */
export interface ProgramEntry { key: string; lead: RevisionItem; members: RevisionItem[] }

export function programEntries(list: RevisionItem[]): ProgramEntry[] {
  const seen = new Set<string>();
  return list.flatMap((i) => {
    if (!i.bundleId) return [{ key: i.id, lead: i, members: [i] }];
    if (seen.has(i.bundleId)) return [];
    seen.add(i.bundleId);
    const members = list.filter((m) => m.bundleId === i.bundleId).sort((a, b) => a.surahNumber - b.surahNumber);
    return [{ key: i.bundleId, lead: members[0], members }];
  });
}

export const entryTitle = (e: ProgramEntry): string =>
  e.lead.bundleId ? bundleTitle(e.lead) : getSurah(e.lead.surahNumber)?.name ?? `Sourate ${e.lead.surahNumber}`;

/** Sub-line of an entry: its portion, or the surahs of a bundle. */
export function entryScope(e: ProgramEntry): string {
  if (!e.lead.bundleId) return scopeLabel(e.lead);
  const names = e.members.length <= 3 ? e.members.map((m) => getSurah(m.surahNumber)?.name).join(' · ') : `${e.members.length} sourates`;
  return `${names} · ${e.members.reduce((n, m) => n + pagesCount(m), 0)} p`;
}

/** Every item of the same bundle (or the item alone). */
export const bundleMembers = (items: RevisionItem[], id: string): RevisionItem[] => {
  const it = items.find((i) => i.id === id);
  return it?.bundleId ? items.filter((i) => i.bundleId === it.bundleId) : it ? [it] : [];
};

export function scopeLabel(item: RevisionItem): string {
  const base = scopeBase(item);
  if (!item.groupId && item.split === 'sourate') return `${base} · ${pagesLabel(item)}`;
  const v = verseLabel(item);
  return item.split === 'verset' && !item.groupId ? `${base} · ${pagesLabel(item)}` : `${base} · ${v}`;
}

function scopeBase(item: RevisionItem): string {
  const { split, from, to, part } = item;
  if (item.groupId) return `Partie ${item.partIndex}/${item.partCount}`;
  const range = (word: string, plural: string) =>
    from != null && to != null && from !== to ? `${plural} ${from} – ${to}` : `${word} ${from ?? ''}`.trim();
  switch (split) {
    case 'sourate': return 'Sourate entière';
    case 'verset':  return range('Verset', 'Versets');
    case 'page':    return range('Page', 'Pages');
    case 'juz':     return range('Juz', 'Juz');
    case 'hizb':    return range('Hizb', 'Hizb');
    case 'rub':     return range("Rub'", "Rub'");
    case 'moitie':  return `${ORD_F[part ?? 1]} moitié`;
    case 'tiers':   return `${ORD_M[part ?? 1]} tiers`;
    case 'quart':   return `${ORD_M[part ?? 1]} quart`;
  }
}

/** Rub' starting inside a surah after its first verse (rank: 2 = juz start, 1 = hizb start, 0 = rub'). */
const innerBounds = (surahNumber: number) =>
  RUBS.filter((r) => r.startSurah === surahNumber && r.startAyah > 1)
    .map((r) => ({ ayah: r.startAyah, rank: (r.number - 1) % 8 === 0 ? 2 : (r.number - 1) % 4 === 0 ? 1 : 0 }));

/**
 * Cut a surah (or the verses `first`…`last` of it) into `n` halves / thirds / quarters. Each cut is the juz / hizb / rub' start closest to the
 * ideal point (a hizb or juz wins if at most one page further); without any nearby, the closest verse.
 */
export function cutVerses(surahNumber: number, n: number, first = 1, last = getSurah(surahNumber)?.verseCount ?? 1): VerseSpan[] {
  const start = versePosition(surahNumber, first);
  const length = versePosition(surahNumber, last + 1) - start;
  const bounds = innerBounds(surahNumber);
  const starts = [first];
  for (let k = 1; k < n; k++) {
    const target = start + (k / n) * length;
    const prev = starts[k - 1];
    const dist = (ayah: number) => Math.abs(versePosition(surahNumber, ayah) - target);
    const near = bounds.filter((b) => b.ayah > prev && b.ayah <= last && dist(b.ayah) <= length / (2 * n));
    let cut: number;
    if (near.length) {
      const best = Math.min(...near.map((b) => dist(b.ayah)));
      cut = near.filter((b) => dist(b.ayah) <= best + 1).sort((x, y) => y.rank - x.rank || dist(x.ayah) - dist(y.ayah))[0].ayah;
    } else {
      cut = Math.min(last, prev + 1);
      while (cut < last && dist(cut + 1) <= dist(cut)) cut++;
    }
    starts.push(cut);
  }
  return starts.map((f, k) => [f, Math.max(f, k + 1 < starts.length ? starts[k + 1] - 1 : last)]);
}

/** Cut a verse span hizb by hizb; a leftover of one rub' or less is read with its neighbour. */
export function cutByHizb(surahNumber: number, first: number, last: number): VerseSpan[] {
  const inner = innerBounds(surahNumber).filter((b) => b.ayah > first && b.ayah <= last);
  const starts = [first, ...inner.filter((b) => b.rank > 0).map((b) => b.ayah)];
  const spans: VerseSpan[] = starts.map((f, k) => [f, k + 1 < starts.length ? starts[k + 1] - 1 : last]);
  const rubs = ([f, t]: VerseSpan) => 1 + inner.filter((b) => b.ayah > f && b.ayah <= t).length;
  for (let k = 0; k < spans.length && spans.length > 1; ) {
    if (rubs(spans[k]) > 1) { k++; continue; }
    const at = k === 0 ? 0 : k - 1;
    spans.splice(at, 2, [spans[at][0], spans[at + 1][1]]);
    k = at;
  }
  return spans;
}

/** First and last verse covered by a block. */
export function verseRange(scope: { surahNumber: number; split: Split; from?: number; to?: number; part?: number }): VerseSpan {
  const sr = getSurah(scope.surahNumber);
  const count = sr?.verseCount ?? 1;
  const clamp = (from: number, to: number): VerseSpan => {
    const f = Math.min(count, Math.max(1, from));
    return [f, Math.min(count, Math.max(f, to))];
  };
  switch (scope.split) {
    case 'sourate': return [1, count];
    case 'verset': return clamp(scope.from ?? 1, scope.to ?? scope.from ?? 1);
    case 'page': {
      const [p0, p1] = pageRange(scope);
      return clamp(firstVerseOnPage(scope.surahNumber, p0), lastVerseOnPage(scope.surahNumber, p1));
    }
    case 'juz':
    case 'hizb':
    case 'rub': {
      const hit = unitSurahs(scope.split, scope.from ?? 1, scope.to ?? scope.from ?? 1).find((u) => u.surahNumber === scope.surahNumber);
      return hit ? [hit.fromAyah, hit.toAyah] : [1, 1];
    }
    default: {
      // moitié / tiers / quart: the bounds chosen by the user, else the nearest Quranic cut
      if (scope.from != null && scope.to != null) return clamp(scope.from, scope.to);
      return cutVerses(scope.surahNumber, PART_COUNT[scope.split]!)[(scope.part ?? 1) - 1];
    }
  }
}

/** Number of mushaf pages a block covers. */
export function pagesCount(scope: { surahNumber: number; split: Split; from?: number; to?: number; part?: number }): number {
  const [a, b] = pageRange(scope);
  return b - a + 1;
}

/** e.g. "15 p" */
export function pagesLabel(scope: { surahNumber: number; split: Split; from?: number; to?: number; part?: number }): string {
  return `${pagesCount(scope)} p`;
}

/** e.g. "v. 152 – 170 · 4 p" */
export function verseLabel(scope: { surahNumber: number; split: Split; from?: number; to?: number; part?: number }): string {
  const [a, b] = verseRange(scope);
  const verses = a === b ? `v. ${a}` : `v. ${a} – ${b}`;
  return `${verses} · ${pagesLabel(scope)}`;
}

export function frequencyLabel(days: number): string {
  return days <= 1 ? 'Chaque jour' : `Tous les ${days} jours`;
}

// ---- dates ----
const pad = (n: number) => String(n).padStart(2, '0');
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => toISO(new Date());
const parse = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
export function addDays(iso: string, n: number): string {
  const d = parse(iso); d.setDate(d.getDate() + n); return toISO(d);
}
export function diffDays(from: string, to: string): number {
  return Math.round((parse(to).getTime() - parse(from).getTime()) / 86400000);
}
export function formatLong(iso: string): string {
  const s = parse(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function formatShort(iso: string): string {
  return parse(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
export function formatFull(iso: string): string {
  return parse(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
export function relativeDays(n: number): string {
  if (n <= 0) return "aujourd'hui";
  if (n === 1) return 'demain';
  return `dans ${n} jours`;
}

// ---- scheduling ----
export const lastRevision = (item: RevisionItem): string | null =>
  item.history.length ? Array.from(item.history).sort().slice(-1)[0] : null;

export function isRevisedToday(item: RevisionItem, today: string): boolean {
  return item.history.includes(today);
}

/** Due date as planned before any validation done today (so validating doesn't reshuffle today's list). */
export function plannedDue(item: RevisionItem, today: string): string {
  return item.lastMark?.date === today ? item.lastMark.prevDue : item.due;
}

export function sortProgram(items: RevisionItem[]): RevisionItem[] {
  return [...items].sort((a, b) => {
    const l = LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level);
    if (l !== 0) return l;
    return a.createdAt.localeCompare(b.createdAt) || a.surahNumber - b.surahNumber;
  });
}

/** Items planned for tomorrow: they can be validated today to get ahead. */
export function tomorrowsItems(items: RevisionItem[], today: string): RevisionItem[] {
  const tomorrow = addDays(today, 1);
  return sortProgram(items.filter((i) => plannedDue(i, today) === tomorrow));
}

/** Share of the last `window` days (since first activity) with at least one revision. */
export function regularity(items: RevisionItem[], today: string, window = 14): number {
  const all = new Set(items.flatMap((i) => i.history));
  if (all.size === 0) return 0;
  const first = Array.from(all).sort()[0];
  const span = Math.min(window, diffDays(first, today) + 1);
  let active = 0;
  for (let i = 0; i < span; i++) if (all.has(addDays(today, -i))) active++;
  return Math.round((active / span) * 100);
}

export function currentStreak(items: RevisionItem[], today: string): number {
  const all = new Set(items.flatMap((i) => i.history));
  let d = all.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (all.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

// ---- workload (in pages / hizb / juz) ----
const TOTAL_PAGES = 604;
/** Unit of workload: 1 hizb = 1/60 of the mushaf (not the real page count of a given hizb, which varies 9–14). */
export const PAGES_PER_HIZB = TOTAL_PAGES / 60;
export const PAGES_PER_JUZ = TOTAL_PAGES / 30;

/**
 * Workload of an item, in "page-equivalents". A hizb is by definition 1/60 of the Quran (PAGES_PER_HIZB),
 * so a juz/hizb/rub' item weighs exactly 2 / 1 / 0.25 hizb whatever its real page count. The real pages to
 * read are given by pageRange().
 */
const bundleWeights = new Map<string, number>();
/** Weight of one surah segment of a juz/hizb bundle: the unit's nominal size shared out by real pages. */
function bundleSegmentPages(item: RevisionItem): number {
  const split = item.split as 'juz' | 'hizb';
  const from = item.from ?? 1, to = item.to ?? from;
  const key = `${split}:${from}:${to}:${item.surahNumber}`;
  const hit = bundleWeights.get(key);
  if (hit != null) return hit;
  const nominal = (to - from + 1) * (split === 'juz' ? PAGES_PER_JUZ : PAGES_PER_HIZB);
  const pagesOf = (n: number) => { const [a, b] = pageRange({ surahNumber: n, split, from, to }); return b - a + 1; };
  const total = unitSurahs(split, from, to).reduce((n, u) => n + pagesOf(u.surahNumber), 0);
  const w = total > 0 ? (nominal * pagesOf(item.surahNumber)) / total : nominal;
  bundleWeights.set(key, w);
  return w;
}

export function itemPages(item: RevisionItem): number {
  if (item.bundleId && (item.split === 'juz' || item.split === 'hizb')) return bundleSegmentPages(item);
  const s = getSurah(item.surahNumber);
  const surahPages = s ? s.pageEnd - s.pageStart + 1 : 1;
  const span = (item.to ?? 0) - (item.from ?? 0) + 1;
  switch (item.split) {
    case 'sourate': return surahPages;
    case 'page':    return span;
    case 'juz':     return span * PAGES_PER_JUZ;
    case 'hizb':    return span * PAGES_PER_HIZB;
    case 'rub':     return span * (PAGES_PER_HIZB / 4);
    case 'verset':
    case 'moitie':
    case 'tiers':
    case 'quart': {
      // share of the surah really covered by those verses, so the parts of a surah add up to the surah
      const [f, t] = verseRange(item);
      const n = item.surahNumber;
      const length = versePosition(n, (s?.verseCount ?? 1) + 1) - versePosition(n, 1);
      return (surahPages * (versePosition(n, t + 1) - versePosition(n, f))) / length;
    }
  }
}

export const sumPages = (items: RevisionItem[]) => items.reduce((n, i) => n + itemPages(i), 0);
export const toHizb = (pages: number) => pages / PAGES_PER_HIZB;
const toPages = (hizb: number) => hizb * PAGES_PER_HIZB;

/** French-formatted quantity with at most one decimal, e.g. 1,5 / 12 / <0,1 */
export function fmtQty(n: number): string {
  if (n <= 0) return '0';
  if (n < 0.1) return '<0,1';
  return (Math.round(n * 10) / 10).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
}

export const workloadLabel = (pages: number) =>
  `${fmtQty(pages / PAGES_PER_HIZB)} hizb · ${fmtQty(pages / PAGES_PER_JUZ)} juz`;

// ---- cycle planning: each board is autonomous ----
export interface LevelLoad {
  level: Level;
  count: number;
  hizb: number;   // total size of the board
  cycle: number;  // days
  perDay: number; // hizb to read per day to complete the cycle
}

export function levelLoads(items: RevisionItem[], days: LevelDays): LevelLoad[] {
  return LEVELS.map((level) => {
    const list = items.filter((i) => i.level === level);
    const hizb = toHizb(sumPages(list));
    const cycle = Math.max(1, days[level]);
    return { level, count: list.length, hizb, cycle, perDay: hizb / cycle };
  });
}

export const totalPerDay = (items: RevisionItem[], days: LevelDays) =>
  levelLoads(items, days).reduce((n, l) => n + l.perDay, 0);

const offsetOf = (due: string, today: string, cycle: number) => {
  const diff = diffDays(today, due);
  return ((Math.max(diff, 0) % cycle) + cycle) % cycle;
};

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** Length of the repeating pattern formed by the three cycles (capped at 90 days). */
export function hyperperiod(days: LevelDays, cap = 90): number {
  let l = 1;
  for (const lv of LEVELS) {
    const c = Math.max(1, days[lv]);
    l = (l / gcd(l, c)) * c;
    if (l > cap) return cap;
  }
  return l;
}

/** Pages to read on each day of the repeating pattern, all boards combined. */
function loadArray(items: RevisionItem[], days: LevelDays, today: string, horizon: number, skipId?: string): number[] {
  const loads = new Array(horizon).fill(0);
  items.forEach((i) => {
    if (i.id === skipId) return;
    const c = Math.max(1, days[i.level]);
    const p = itemPages(i);
    for (let t = offsetOf(i.due, today, c); t < horizon; t += c) loads[t] += p;
  });
  return loads;
}

/** Offset (0..cycle-1) that adds the least to the squared daily loads, i.e. keeps days even. */
function bestOffset(loads: number[], cycle: number, pages: number): number {
  let best = 0;
  let bestCost = Infinity;
  for (let o = 0; o < cycle; o++) {
    let cost = 0;
    for (let t = o; t < loads.length; t += cycle) cost += 2 * loads[t] * pages + pages * pages;
    if (cost < bestCost - 1e-9) { bestCost = cost; best = o; }
  }
  return best;
}

/** Date for one more item, chosen so the combined daily load across all boards stays even. */
export function pickSlot(items: RevisionItem[], level: Level, days: LevelDays, today: string, skipId?: string, pages = PAGES_PER_HIZB): string {
  const horizon = hyperperiod(days);
  const loads = loadArray(items, days, today, horizon, skipId);
  return addDays(today, bestOffset(loads, Math.max(1, days[level]), pages));
}

/** Day offsets of the parts of a cut-up block inside one cycle: consecutive days (part 1 today, part 2 tomorrow...). */
export function partOffsets(n: number, cycle: number): number[] {
  const c = Math.max(1, cycle);
  return Array.from({ length: n }, (_, k) => (n <= c ? k : Math.floor((k * c) / n)));
}

/** Start offset (0..cycle-1) for a unit (single item or consecutive parts) that keeps the daily loads even. */
function bestStart(loads: number[], cycle: number, pages: number[], po: number[]): number {
  let best = 0;
  let bestCost = Infinity;
  for (let o = 0; o < cycle; o++) {
    let cost = 0;
    pages.forEach((p, k) => {
      for (let t = (o + po[k]) % cycle; t < loads.length; t += cycle) cost += 2 * loads[t] * p + p * p;
    });
    if (cost < bestCost - 1e-9) { bestCost = cost; best = o; }
  }
  return best;
}

/** Give each part of a cut-up block its consecutive-day due date. */
export function placeGroup(existing: RevisionItem[], parts: RevisionItem[], days: LevelDays, today: string): RevisionItem[] {
  const level = parts[0].level;
  const c = Math.max(1, days[level]);
  const po = partOffsets(parts.length, c);
  const loads = loadArray(existing, days, today, hyperperiod(days));
  const o = bestStart(loads, c, parts.map(itemPages), po);
  // no wrap-around: part 1 is always read first, then part 2 the next day...
  return parts.map((p, k) => ({ ...p, due: addDays(today, o + po[k]) }));
}

/**
 * Re-spread every board at once so the total pages per day are as even as possible:
 * heaviest units first onto the lightest days, then a few refinement passes.
 * The parts of a cut-up block move together and stay on consecutive days.
 */
export function rebalanceAll(items: RevisionItem[], days: LevelDays, today: string): RevisionItem[] {
  const horizon = hyperperiod(days);
  const lockedGroups = new Set(items.filter((i) => i.groupId && i.lastMark?.date === today).map((i) => i.groupId!));
  const lockedBundles = new Set(items.filter((i) => i.bundleId && i.lastMark?.date === today).map((i) => i.bundleId!));
  const isFixed = (i: RevisionItem) => i.lastMark?.date === today || (!!i.groupId && lockedGroups.has(i.groupId)) || (!!i.bundleId && lockedBundles.has(i.bundleId));
  const fixed = items.filter(isFixed);

  interface Unit { items: RevisionItem[]; c: number; po: number[]; pages: number[] }
  const byGroup = new Map<string, RevisionItem[]>();
  const byBundle = new Map<string, RevisionItem[]>();
  const units: Unit[] = [];
  items.filter((i) => !isFixed(i)).forEach((i) => {
    if (i.bundleId && !i.groupId) {
      const list = byBundle.get(i.bundleId) ?? [];
      list.push(i);
      byBundle.set(i.bundleId, list);
    } else if (i.groupId) {
      const list = byGroup.get(i.groupId) ?? [];
      list.push(i);
      byGroup.set(i.groupId, list);
    } else units.push({ items: [i], c: Math.max(1, days[i.level]), po: [0], pages: [itemPages(i)] });
  });
  // the surah segments of a juz/hizb are read together: same offset, same day
  byBundle.forEach((list) => {
    units.push({ items: list, c: Math.max(1, days[list[0].level]), po: list.map(() => 0), pages: list.map(itemPages) });
  });
  byGroup.forEach((list) => {
    list.sort((x, y) => (x.partIndex ?? 0) - (y.partIndex ?? 0));
    const c = Math.max(1, days[list[0].level]);
    units.push({ items: list, c, po: partOffsets(list.length, c), pages: list.map(itemPages) });
  });
  units.sort((a, b) => b.pages.reduce((n, x) => n + x, 0) - a.pages.reduce((n, x) => n + x, 0));

  const loads = loadArray(fixed, days, today, horizon);
  const off = new Map<Unit, number>();
  const add = (u: Unit, o: number, sign: 1 | -1) =>
    u.pages.forEach((p, k) => { for (let t = (o + u.po[k]) % u.c; t < horizon; t += u.c) loads[t] += p * sign; });
  const cost = (u: Unit, o: number) => {
    let k = 0;
    u.pages.forEach((_, j) => { for (let t = (o + u.po[j]) % u.c; t < horizon; t += u.c) k += loads[t]; });
    return k;
  };

  units.forEach((u) => {
    const o = bestStart(loads, u.c, u.pages, u.po);
    off.set(u, o);
    add(u, o, 1);
  });
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    units.forEach((u) => {
      const cur = off.get(u)!;
      add(u, cur, -1);
      const o = bestStart(loads, u.c, u.pages, u.po);
      const next = cost(u, o) < cost(u, cur) - 1e-9 ? o : cur;
      if (next !== cur) moved = true;
      off.set(u, next);
      add(u, next, 1);
    });
    if (!moved) break;
  }
  const due = new Map<string, string>();
  units.forEach((u) => u.items.forEach((p, k) => due.set(p.id, u.items.length > 1 ? addDays(today, off.get(u)! + u.po[k]) : addDays(today, off.get(u)! % u.c))));
  return items.map((i) => (due.has(i.id) ? { ...i, due: due.get(i.id)! } : i));
}

export interface LoadProfile { perDay: number[]; min: number; max: number; avg: number; spread: number }

/** Hizb to read each day of the repeating pattern, so you can see how even the schedule is. */
export function loadProfile(items: RevisionItem[], days: LevelDays, today: string): LoadProfile {
  const horizon = hyperperiod(days);
  return profileOf(loadArray(items, days, today, horizon).map(toHizb));
}

function profileOf(perDay: number[]): LoadProfile {
  const min = Math.min(...perDay);
  const max = Math.max(...perDay);
  return { perDay, min, max, avg: perDay.reduce((n, x) => n + x, 0) / perDay.length, spread: max - min };
}

// ---- filling light days ----
/** A day may exceed the maximum by 25 % (6 hizb → 7,5), at most twice in any week. */
export const OVER_TOLERANCE = 0.25;
export const OVER_DAYS_PER_WEEK = 2;

export interface Overload { days: number; worst: number; ok: boolean }

/** How the busiest week of a repeating pattern goes over `cap`: days above it and biggest excess (hizb). */
export function overload(perDay: number[], cap: number): Overload {
  const n = perDay.length;
  let days = 0;
  for (let start = 0; start < n; start++) {
    let over = 0;
    for (let k = 0; k < 7; k++) if (perDay[(start + k) % n] > cap + 1e-6) over++;
    days = Math.max(days, over);
  }
  const worst = Math.max(0, ...perDay.map((v) => v - cap));
  return { days, worst, ok: days <= OVER_DAYS_PER_WEEK && worst <= cap * OVER_TOLERANCE + 1e-6 };
}

export interface PlanDay { date: string; items: RevisionItem[]; advanced: Set<string>; caughtUp: Set<string> }

/**
 * A late block waits for a light day, but never longer than two of its own cycles counted from today:
 * from one cycle on (`lateForcedDay`) it takes the first day it fits under the maximum, even a busy one
 * (or an empty one, when it is bigger than the maximum); at two cycles (`lateHardDay`) it is placed whatever the day.
 * Daily blocks (cycle of 1) are never made to wait.
 */
export const lateForcedDay = (cycle: number) => Math.max(0, cycle - 1);
export const lateHardDay = (cycle: number) => 2 * Math.max(0, cycle - 1);

/**
 * The days ahead, as they will really go if each one is completed.
 * - Blocks due on a day are read that day. A block planned before today is late: it does not pile up on today.
 * - On a day lighter than the average, the late blocks still waiting are put back, the most late first (the segments
 *   of a juz / hizb together, the parts of a block in order), without going over `cap` — the chosen maximum,
 *   or else the busiest day of the plan (never less than its daily average nor the biggest late block). They are listed in `caughtUp`.
 * - Only when no late block is left waiting, the light day is filled with « intermédiaire » blocks due soon, read
 *   early (`advanced`). Whatever is read on a day, its cycle restarts from that day.
 * - Anti-famine: see `lateForcedDay` / `lateHardDay`.
 */
export function simulate(items: RevisionItem[], days: LevelDays, today: string, cap?: number, horizon = 28): PlanDay[] {
  const asPlanned = items.map((i) => ({ ...i, due: plannedDue(i, today) }));
  const base = loadProfile(asPlanned, days, today);
  // late blocks have no real place in the pattern: they must not inflate the maximum (a pile on day 0)
  const onTime = loadProfile(asPlanned.filter((i) => i.due >= today), days, today);
  const cycle = (i: RevisionItem) => Math.max(1, days[i.level]);
  // as planned this morning: validating today's blocks doesn't change today's list
  const due = new Map(items.map((i) => [i.id, diffDays(today, plannedDue(i, today))]));
  const waiting = new Set(items.filter((i) => due.get(i.id)! < 0).map((i) => i.id));

  // the late blocks, the most late first; the segments of a juz / hizb move together
  const lateOrder = new Map(sortProgram(items).map((i, k) => [i.id, k]));
  const lateEntries = programEntries(items.filter((i) => waiting.has(i.id)))
    .sort((a, b) =>
      Math.min(...a.members.map((m) => due.get(m.id)!)) - Math.min(...b.members.map((m) => due.get(m.id)!))
      || (a.lead.partIndex ?? 0) - (b.lead.partIndex ?? 0)
      || lateOrder.get(a.lead.id)! - lateOrder.get(b.lead.id)!);
  // without a chosen maximum, a day must at least be able to hold the biggest late block
  const ceiling = cap != null
    ? toPages(cap)
    : Math.max(toPages(Math.max(onTime.max, base.avg)), ...lateEntries.map((e) => sumPages(e.members)));
  const target = Math.min(toPages(base.avg), ceiling);
  const isWaiting = (e: ProgramEntry) => waiting.has(e.lead.id);
  // the parts of a cut-up block are caught up in order
  const behindEarlierPart = (e: ProgramEntry) =>
    !!e.lead.groupId && lateEntries.some((o) => isWaiting(o) && o.lead.groupId === e.lead.groupId && (o.lead.partIndex ?? 0) < (e.lead.partIndex ?? 0));

  return Array.from({ length: horizon }, (_, d) => {
    const list = items.filter((i) => !waiting.has(i.id) && due.get(i.id)! <= d);
    let load = sumPages(list);
    const advanced = new Set<string>();
    const caughtUp = new Set<string>();

    for (const e of lateEntries) {
      if (!isWaiting(e) || behindEarlierPart(e)) continue;
      const pages = sumPages(e.members);
      const c = cycle(e.lead);
      const fits = load + pages <= ceiling + 1e-6;
      const forced = d >= lateForcedDay(c);
      const place = d >= lateHardDay(c)
        || (fits && (load < target - 1e-6 || forced))
        || (forced && load < 1e-6);
      if (!place) continue;
      load += pages;
      e.members.forEach((m) => { waiting.delete(m.id); caughtUp.add(m.id); list.push(m); });
    }

    // a light day is only filled early once nothing late is left waiting
    if (waiting.size === 0) {
      // the surah segments of a juz / hizb move together
      const early = programEntries(items.filter((i) => {
        const lead = due.get(i.id)! - d;
        return i.level === 'intermediaire' && lead > 0 && lead <= Math.max(1, cycle(i) - 2);
      })).sort((a, b) => due.get(a.lead.id)! - due.get(b.lead.id)! || (a.lead.partIndex ?? 0) - (b.lead.partIndex ?? 0));
      for (const e of early) {
        const pages = sumPages(e.members);
        if (load >= target - 1e-6) break;
        if (load + pages > ceiling + 1e-6) continue;
        load += pages;
        e.members.forEach((m) => { advanced.add(m.id); list.push(m); });
      }
    }
    list.forEach((i) => due.set(i.id, d + cycle(i)));
    if (d === 0) {
      // a late block already read today, though the plan had it later: its cycle restarted today
      items.forEach((i) => {
        if (waiting.has(i.id) && i.history.includes(today)) { waiting.delete(i.id); due.set(i.id, diffDays(today, i.due)); }
      });
    }
    return { date: addDays(today, d), items: sortProgram(list), advanced, caughtUp };
  });
}

/** Like loadProfile, with the light days filled: what is really read each day. */
export function smoothedProfile(items: RevisionItem[], days: LevelDays, today: string, cap?: number): LoadProfile {
  return profileOf(simulate(items, days, today, cap).map((d) => toHizb(sumPages(d.items))));
}

/** Base cycles (nouveau : intermédiaire : ancien) the semi-auto mode starts from. */
const BASE_CYCLES: LevelDays = { nouveau: 1, intermediaire: 3, ancien: 5 };

export interface AutoPlan { days: LevelDays; perDay: number; fits: boolean }

/** How much each board resists a longer cycle (nouveau must stay short, ancien can stretch). */
const STRETCH_WEIGHT: LevelDays = { nouveau: 4, intermediaire: 2, ancien: 1 };


/**
 * Semi-auto: among all cycle triples (nouveau <= intermédiaire <= ancien, never shorter than the
 * base cycles) whose daily load stays under `maxHizbPerDay`, pick the one that stretches the
 * boards the least (weighted log-distance from the base cycles). Exhaustive, ~25k cheap evaluations.
 */
export function autoCycles(
  items: RevisionItem[],
  maxHizbPerDay: number,
  /** Whether the days really obtained with these cycles hold the cap (rare small overruns allowed), not just the average. */
  holds?: (days: LevelDays) => boolean
): AutoPlan {
  const hizb = LEVELS.map((l) => toHizb(sumPages(items.filter((i) => i.level === l))));
  const cost = (c: number, l: Level) => STRETCH_WEIGHT[l] * Math.log(c / BASE_CYCLES[l]);
  const cands: { days: LevelDays; perDay: number; cost: number }[] = [];

  for (let n = BASE_CYCLES.nouveau; n <= AUTO_MAX_CYCLE.nouveau; n++) {
    for (let i = Math.max(n, BASE_CYCLES.intermediaire); i <= AUTO_MAX_CYCLE.intermediaire; i++) {
      for (let a = Math.max(i, BASE_CYCLES.ancien); a <= AUTO_MAX_CYCLE.ancien; a++) {
        const perDay = hizb[0] / n + hizb[1] / i + hizb[2] / a;
        if (perDay <= maxHizbPerDay + 1e-9) {
          cands.push({ days: { nouveau: n, intermediaire: i, ancien: a }, perDay, cost: cost(n, 'nouveau') + cost(i, 'intermediaire') + cost(a, 'ancien') });
        }
      }
    }
  }
  cands.sort((x, y) => x.cost - y.cost);
  if (cands.length) {
    if (!holds) return { days: cands[0].days, perDay: cands[0].perDay, fits: true };
    for (const c of cands.slice(0, 40)) {
      if (holds(c.days)) return { days: c.days, perDay: c.perDay, fits: true };
    }
  }
  const days = { ...AUTO_MAX_CYCLE };
  return { days, perDay: totalPerDay(items, days), fits: false };
}

// ---- one place per surah ----
/** The scope the user chose (cut-up parts count as the single block they came from). */
const chosenScope = (i: RevisionItem) => (i.origin ? { ...i, ...i.origin } : i);

/**
 * Why `cand` cannot be added to / moved into its board, or null when it is fine.
 * - one block per surah in a board;
 * - a whole surah lives in a single board (nothing else of it anywhere);
 * - partial blocks of a surah may sit in different boards as long as they do not overlap.
 * `ignoreGroupOrId` is the item being edited/moved (its own parts are not conflicts).
 */
export function placementConflict(
  items: RevisionItem[],
  cand: { surahNumber: number; level: Level; split: Split; from?: number; to?: number; part?: number; bundleId?: string },
  ignoreId?: string
): string | null {
  const ignored = ignoreId ? items.find((i) => i.id === ignoreId) : undefined;
  const others = items
    .filter((i) => i.id !== ignoreId && !(ignored?.groupId && i.groupId === ignored.groupId))
    .map(chosenScope)
    .filter((i) => i.surahNumber === cand.surahNumber);
  if (others.length === 0) return null;
  const name = getSurah(cand.surahNumber)?.name ?? `Sourate ${cand.surahNumber}`;
  // two segments of juz/hizb bundles may share a surah (juz 3 and 4 both hold Al-Imran) as long as the juz/hizb differ
  const bundlePair = (o: RevisionItem) => !!cand.bundleId && !!o.bundleId && o.bundleId !== cand.bundleId;
  const sameLevel = others.filter((o) => o.level === cand.level);
  if (sameLevel.some((o) => !bundlePair(o))) return `${name} est déjà dans le tableau « ${LEVEL_LABEL[cand.level]} ».`;
  const full = others.find((o) => o.split === 'sourate');
  if (full) return `${name} est déjà entière dans « ${LEVEL_LABEL[full.level]} ». Retirez-la avant de la découper.`;
  if (cand.split === 'sourate') return `${name} est déjà découpée dans un autre tableau : une sourate entière ne peut être que dans un seul tableau.`;
  const [c0, c1] = verseRange(cand);
  const clash = others.find((o) => {
    if (bundlePair(o)) return rubSpansOverlap(cand, o); // exact: the page shared by two consecutive juz is not an overlap
    const [a, b] = verseRange(o);
    return a <= c1 && c0 <= b;
  });
  if (clash) return `Cette partie de ${name} chevauche celle déjà dans « ${LEVEL_LABEL[clash.level]} ».`;
  return null;
}

/** Rub' range (1–240) covered by a juz / hizb scope. */
function rubSpan(s: { split: Split; from?: number; to?: number }): [number, number] {
  const k = s.split === 'juz' ? 8 : s.split === 'hizb' ? 4 : 1;
  const f = s.from ?? 1, t = s.to ?? f;
  return [(f - 1) * k + 1, t * k];
}
function rubSpansOverlap(a: { split: Split; from?: number; to?: number }, b: { split: Split; from?: number; to?: number }): boolean {
  const [a0, a1] = rubSpan(a), [b0, b1] = rubSpan(b);
  return a0 <= b1 && b0 <= a1;
}

/** The block of the same surah already sitting in `level`, if it can be regrouped with `sourceId` (touching or overlapping verses). */
export function mergeCandidate(items: RevisionItem[], sourceId: string, level: Level): RevisionItem | null {
  const src = items.find((i) => i.id === sourceId);
  if (!src) return null;
  const a = chosenScope(src);
  const target = items.find((i) => i.id !== src.id && !(src.groupId && i.groupId === src.groupId) && i.level === level && i.surahNumber === src.surahNumber);
  if (!target) return null;
  const [a0, a1] = verseRange(a);
  const [b0, b1] = verseRange(chosenScope(target));
  return a0 <= b1 + 1 && b0 <= a1 + 1 ? target : null;
}

/** Same as mergeCandidate, for a block not saved yet (add form / edit form). */
export function mergeTargetFor(
  items: RevisionItem[],
  cand: { surahNumber: number; level: Level; split: Split; from?: number; to?: number; part?: number },
  ignoreId?: string
): RevisionItem | null {
  const ignored = ignoreId ? items.find((i) => i.id === ignoreId) : undefined;
  const target = items.find((i) =>
    i.id !== ignoreId && !(ignored?.groupId && i.groupId === ignored.groupId) && i.level === cand.level && i.surahNumber === cand.surahNumber);
  if (!target) return null;
  const [a0, a1] = verseRange(cand);
  const [b0, b1] = verseRange(chosenScope(target));
  return a0 <= b1 + 1 && b0 <= a1 + 1 ? target : null;
}

/** Union of two verse spans of one surah as a single scope (whole surah when it covers it all). */
export function unionScope(surahNumber: number, r1: VerseSpan, r2: VerseSpan): { split: Split; from?: number; to?: number } {
  const lo = Math.min(r1[0], r2[0]);
  const hi = Math.max(r1[1], r2[1]);
  const sr = getSurah(surahNumber);
  if (sr && lo <= 1 && hi >= sr.verseCount) return { split: 'sourate' };
  return { split: 'verset', from: lo, to: hi };
}

// ---- cutting big blocks into parts ----
export const DEFAULT_SPLIT_HIZB = 2;

/** First and last mushaf page covered by an item's scope. */
export function pageRange(scope: { surahNumber: number; split: Split; from?: number; to?: number; part?: number }): [number, number] {
  const s = getSurah(scope.surahNumber);
  const ps = s?.pageStart ?? 1;
  const pe = s?.pageEnd ?? ps;
  const from = scope.from ?? 1;
  const to = scope.to ?? from;
  const clamp = (a: number, b: number): [number, number] => {
    const lo = Math.min(604, Math.max(1, Math.round(a)));
    return [lo, Math.min(604, Math.max(lo, Math.round(b)))];
  };
  switch (scope.split) {
    case 'sourate': return [ps, pe];
    case 'page':    return clamp(from, to);
    case 'juz':
    case 'hizb':
    case 'rub': {
      // a juz/hizb/rub' of a surah only covers the pages of that surah (not the neighbouring surahs sharing the unit)
      const [a, b] = unitPageRange(scope.split, from, to);
      const lo = Math.max(a, ps), hi = Math.min(b, pe);
      if (lo <= hi) return [lo, hi];
      return b < ps ? [ps, ps] : [pe, pe]; // unit entirely outside the surah: nearest page of the surah
    }
    case 'verset':
    case 'moitie':
    case 'tiers':
    case 'quart': {
      const [f, t] = verseRange(scope);
      return [pageOfVerse(scope.surahNumber, f), pageOfVerse(scope.surahNumber, t)];
    }
  }
}

const hasScopeOrigin = (i: RevisionItem) => i.origin ?? { split: i.split, from: i.from, to: i.to, part: i.part };

/** The parts an item is revised in: the user's own if they still cover the block, else the cut proposed by `mode`. */
export function reviewSpans(item: RevisionItem, revise: Revise = item.revise ?? { mode: 'hizb' }): VerseSpan[] {
  const [first, last] = verseRange(item);
  if (revise.mode === 'tout') return [[first, last]];
  const own = revise.spans;
  const covers = own?.length && own[0][0] === first && own[own.length - 1][1] === last
    && own.every(([f, t], k) => f <= t && (k === 0 || f === own[k - 1][1] + 1));
  if (covers) return own!;
  return revise.mode === 'hizb' ? cutByHizb(item.surahNumber, first, last) : cutVerses(item.surahNumber, PART_COUNT[revise.mode]!, first, last);
}

/** Cut one item into the parts it is revised in (the item itself when there is nothing to cut). */
function cutIntoParts(item: RevisionItem): RevisionItem[] {
  const spans = reviewSpans(item);
  if (spans.length < 2) return [item];
  const groupId = `grp-${item.id}`;
  return spans.map(([from, to], k) => ({
    ...item,
    id: `${item.id}-p${k + 1}`,
    split: 'verset' as Split, from, to, part: undefined,
    groupId, partIndex: k + 1, partCount: spans.length, origin: hasScopeOrigin(item),
    history: [...item.history],
  }));
}

/** Put a cut-up block back together as the single item the user chose. */
export function mergeGroup(items: RevisionItem[], groupId: string): RevisionItem[] {
  const parts = items.filter((i) => i.groupId === groupId);
  if (parts.length === 0) return items;
  const first = parts[0];
  const o = first.origin!;
  const merged: RevisionItem = {
    ...first,
    id: first.id.replace(/-p\d+$/, ''),
    split: o.split, from: o.from, to: o.to, part: o.part,
    groupId: undefined, partIndex: undefined, partCount: undefined, origin: undefined,
    history: Array.from(new Set(parts.flatMap((p) => p.history))).sort(),
    due: parts.map((p) => p.due).sort()[0],
    lastMark: undefined,
  };
  const out: RevisionItem[] = [];
  let placed = false;
  items.forEach((i) => {
    if (i.groupId !== groupId) out.push(i);
    else if (!placed) { out.push(merged); placed = true; }
  });
  return out;
}

/**
 * Keep blocks bigger than `thresholdHizb` cut into parts (spread over their board's cycle),
 * and put them back together when cutting no longer applies (cut-up disabled, daily board, smaller scope).
 * A way of revising chosen by the user (`revise`) always wins over that default.
 */
export function normalizeSplits(items: RevisionItem[], days: LevelDays, today: string, enabled: boolean, thresholdHizb: number): RevisionItem[] {
  const wanted = (i: RevisionItem) => {
    if (!enabled || i.revise?.mode === 'tout') return false;
    if (i.revise && (i.revise.mode !== 'hizb' || i.revise.spans)) return true;
    return days[i.level] > 1 && toHizb(itemPages(i)) > thresholdHizb;
  };
  let out = items;

  Array.from(new Set(out.filter((i) => i.groupId).map((i) => i.groupId!))).forEach((g) => {
    const first = out.find((i) => i.groupId === g)!;
    if (!wanted({ ...first, ...first.origin! })) out = mergeGroup(out, g);
  });

  out.filter((i) => !i.groupId && !i.bundleId && wanted(i)).forEach((item) => {
    const parts = cutIntoParts(item);
    if (parts.length < 2) return;
    const doneToday = item.lastMark?.date === today;
    const rest = out.filter((i) => i.id !== item.id);
    const placed = doneToday
      ? parts.map((p) => ({ ...p, due: item.due, lastMark: item.lastMark }))
      : placeGroup(rest, parts, days, today);
    out = out.flatMap((i) => (i.id === item.id ? placed : [i]));
  });
  return out;
}

// ---- late items ----
export interface LateItem { item: RevisionItem; lateDays: number }

/** Items planned before today and not revised today, the most late first (then the usual order of the program). */
export function lateItems(items: RevisionItem[], today: string): LateItem[] {
  const late = items
    .filter((i) => !isRevisedToday(i, today) && plannedDue(i, today) < today)
    .map((item) => ({ item, lateDays: diffDays(plannedDue(item, today), today) }));
  const order = new Map(sortProgram(late.map((l) => l.item)).map((i, k) => [i.id, k]));
  return late.sort((a, b) => b.lateDays - a.lateDays || order.get(a.item.id)! - order.get(b.item.id)!);
}

export interface LateProjection { lateDays: number; plannedOn: string }

/**
 * Where `simulate` puts each late block (the day it is caught up on), with how late it is today.
 * Same inputs as `simulate` (pass the same `cap`): this is its placement, not a second algorithm.
 */
export function lateProjection(items: RevisionItem[], days: LevelDays, today: string, cap?: number): Map<string, LateProjection> {
  const late = lateItems(items, today);
  const out = new Map<string, LateProjection>();
  if (late.length === 0) return out;
  const wait = Math.max(...late.map((l) => lateHardDay(Math.max(1, days[l.item.level]))));
  const lateDays = new Map(late.map((l) => [l.item.id, l.lateDays]));
  simulate(items, days, today, cap, wait + 2).forEach((day) => {
    day.caughtUp.forEach((id) => {
      if (lateDays.has(id)) out.set(id, { lateDays: lateDays.get(id)!, plannedOn: day.date });
    });
  });
  return out;
}

export interface ReschedulePlan {
  levelDays: LevelDays;
  /** Daily maximum, in hizb (semi-auto mode). Absent: the busiest day of the plan as it stands (never less than its average). */
  maxHizbPerDay?: number;
}

export interface RescheduleResult {
  items: RevisionItem[];
  /** Blocks moved (a juz / hizb counts once). */
  moved: number;
  /** Distinct surahs among the blocks moved. */
  surahs: number;
  /** Last date a moved block was put on, null when nothing moved. */
  until: string | null;
  /** Due date of each moved item before the move, to take it back. */
  previous: Record<string, string>;
}

/**
 * Freeze the placement `simulate` projects for the late items (`lateProjection`): each one gets the date of the day
 * it is caught up on as its due date. Items that are not late are not touched. Daily items (cycle of 1 day) are
 * due again every day: nothing to spread.
 * Only called on the user's request: without it the plan stays a projection and moves with the days.
 */
export function rescheduleLate(items: RevisionItem[], plan: ReschedulePlan, today: string): RescheduleResult {
  const { levelDays: days } = plan;
  const projection = lateProjection(items, days, today, plan.maxHizbPerDay);
  const movable = lateItems(items, today).filter((l) => days[l.item.level] > 1 && projection.has(l.item.id));
  if (movable.length === 0) return { items, moved: 0, surahs: 0, until: null, previous: {} };

  const due = new Map(movable.map((l) => [l.item.id, projection.get(l.item.id)!.plannedOn]));
  const previous: Record<string, string> = {};
  movable.forEach((l) => { previous[l.item.id] = l.item.due; });
  const dates = Array.from(due.values()).sort();
  const moved = new Set(movable.map((l) => l.item.bundleId ?? l.item.groupId ?? l.item.id)).size;
  const surahs = new Set(movable.map((l) => l.item.surahNumber)).size;
  return {
    items: items.map((i) => (due.has(i.id) ? { ...i, due: due.get(i.id)! } : i)),
    moved, surahs, until: dates[dates.length - 1], previous,
  };
}
