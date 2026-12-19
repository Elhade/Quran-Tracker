import { SURAHS } from './surahs';
import { RUB_STARTS } from './rub-starts';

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

export { SURAHS };
