import { SURAHS } from './surahs';
import { RUB_STARTS } from './rub-starts';
import { PAGE_STARTS } from './page-starts';

/** Début d'un rub' (1–240). Hizb et juz se déduisent du numéro de rub'. */
export interface Rub {
  number: number;
  hizbNumber: number;
  juzNumber: number;
  pageStart: number;
  startSurah: number;
  startAyah: number;
  /** true si le rub' commence au tout début d'une page (sinon la page est partagée avec le rub' précédent). */
  startsPageTop: boolean;
}

export const RUBS: Rub[] = RUB_STARTS.map(([pageStart, startSurah, startAyah, top], i) => ({
  number: i + 1,
  hizbNumber: Math.ceil((i + 1) / 4),
  juzNumber: Math.ceil((i + 1) / 8),
  pageStart,
  startSurah,
  startAyah,
  startsPageTop: top === 1,
}));

export const hizbOfRub = (rub: number) => Math.ceil(rub / 4);
export const juzOfRub = (rub: number) => Math.ceil(rub / 8);

export type RubUnit = 'juz' | 'hizb' | 'rub';
const RUBS_PER_UNIT: Record<RubUnit, number> = { juz: 8, hizb: 4, rub: 1 };
const TOTAL_PAGES = 604;

function unitBounds(unit: RubUnit, from: number, to: number) {
  const k = RUBS_PER_UNIT[unit];
  const max = 240 / k;
  const a = Math.min(max, Math.max(1, Math.round(from)));
  const b = Math.min(max, Math.max(a, Math.round(to)));
  return { startIdx: (a - 1) * k, endIdx: b * k }; // endIdx = index of the first rub' after the range (240 = end of the Quran)
}

/** Pages à lire pour les juz / hizb / rub' `from`…`to` (la page partagée avec l'unité suivante est incluse). */
export function unitPageRange(unit: RubUnit, from: number, to: number = from): [number, number] {
  const { startIdx, endIdx } = unitBounds(unit, from, to);
  const first = RUBS[startIdx].pageStart;
  if (endIdx >= 240) return [first, TOTAL_PAGES];
  const next = RUBS[endIdx];
  return [first, next.startsPageTop ? next.pageStart - 1 : next.pageStart];
}

export interface UnitSurah { surahNumber: number; fromAyah: number; toAyah: number }

/** Sourates (et versets) couverts par les juz / hizb / rub' `from`…`to`, dans l'ordre du mushaf. */
export function unitSurahs(unit: RubUnit, from: number, to: number = from): UnitSurah[] {
  const { startIdx, endIdx } = unitBounds(unit, from, to);
  const first = RUBS[startIdx];
  let lastSurah = 114;
  let lastAyah = SURAHS[113].verseCount;
  if (endIdx < 240) {
    const n = RUBS[endIdx];
    if (n.startAyah === 1) { lastSurah = n.startSurah - 1; lastAyah = SURAHS[lastSurah - 1].verseCount; }
    else { lastSurah = n.startSurah; lastAyah = n.startAyah - 1; }
  }
  const out: UnitSurah[] = [];
  for (let s = first.startSurah; s <= lastSurah; s++) {
    out.push({
      surahNumber: s,
      fromAyah: s === first.startSurah ? first.startAyah : 1,
      toAyah: s === lastSurah ? lastAyah : SURAHS[s - 1].verseCount,
    });
  }
  return out;
}

// ---- versets <-> pages ----
/** SURAH_OFFSET[s - 1] = nombre de versets avant la sourate s. */
const SURAH_OFFSET = SURAHS.reduce<number[]>((acc, s) => [...acc, acc[acc.length - 1] + s.verseCount], [0]);
const ayahIndex = (surah: number, ayah: number) => SURAH_OFFSET[surah - 1] + ayah - 1;
const PAGE_INDEX = [...PAGE_STARTS.map(([s, a]) => ayahIndex(s, a)), SURAH_OFFSET[114]];

function pageOfIndex(i: number): number {
  let lo = 0, hi = TOTAL_PAGES - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (PAGE_INDEX[mid] <= i) lo = mid; else hi = mid - 1;
  }
  return lo + 1;
}

/** Page du mushaf où commence un verset. */
export const pageOfVerse = (surah: number, ayah: number) => pageOfIndex(ayahIndex(surah, ayah));

/** Position d'un verset dans le mushaf, en pages (fraction = part des versets de la page). `ayah` peut valoir verseCount + 1. */
export function versePosition(surah: number, ayah: number): number {
  const i = ayahIndex(surah, ayah);
  if (i >= PAGE_INDEX[TOTAL_PAGES]) return TOTAL_PAGES;
  const p = pageOfIndex(i);
  return p - 1 + (i - PAGE_INDEX[p - 1]) / (PAGE_INDEX[p] - PAGE_INDEX[p - 1]);
}

/** Premier / dernier verset de la sourate présent sur la page (bornés à la sourate). */
const inSurah = (surah: number, i: number) => Math.min(SURAHS[surah - 1].verseCount, Math.max(1, i - SURAH_OFFSET[surah - 1] + 1));
export const firstVerseOnPage = (surah: number, page: number) => inSurah(surah, PAGE_INDEX[Math.min(TOTAL_PAGES, Math.max(1, page)) - 1]);
export const lastVerseOnPage = (surah: number, page: number) => inSurah(surah, PAGE_INDEX[Math.min(TOTAL_PAGES, Math.max(1, page))] - 1);

export { SURAHS };

/** Nombre de versets qui commencent sur la page (les pages du mushaf de Médine finissent sur une fin de verset : c'est aussi le nombre de fins de verset). */
export const versesOnPage = (page: number) => {
  const p = Math.min(TOTAL_PAGES, Math.max(1, page));
  return PAGE_INDEX[p] - PAGE_INDEX[p - 1];
};
