// QPC v4 (King Fahd Complex, tajweed-coloured, one font per mushaf page) helpers.
// Glyph codes come from the quran.com API (`code_v2` is the code layout used by the v4 fonts),
// fonts from the Quran Foundation CDN. Both are cached in memory; page data also in localStorage.

export const TOTAL_PAGES = 604;
const FONT_BASE = 'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2';
const API = 'https://api.quran.com/api/v4/verses/by_page';

import { DEFAULT_RIWAYA, wordId, type Riwaya } from './riwaya';

/** `position` = rank of the word in its verse (1-based); `id` = « surah:verse:position », specific to the riwaya. */
/** `fontPage`: set when the glyph is drawn by the font of another page than the one shown. */
export interface QpcWord { glyph: string; verseKey: string; isEnd: boolean; position: number; id: string; fontPage?: number }
export interface QpcLine { line: number; words: QpcWord[] }
export interface QpcPage {
  page: number;
  lines: QpcLine[];
  /** surah numbers whose first verse starts on this page, with the line they start on */
  surahStarts: { surah: number; line: number }[];
  firstSurah: number;
  juz: number;
  hizb: number;
  firstVerse: string;
  lastVerse: string;
}

export const fontFamily = (page: number) => `qpc-v4-p${page}`;

/** The v4 fonts carry 6 CPAL palettes: 0 tajweed on light, 1 tajweed on dark (white text), 2 sepia, 3-5 without tajweed. */
const NIGHT_PALETTE = 1;
export const nightPalette = (page: number) => `--qpc-nuit-p${page}`;
/** font-palette is missing from older browsers: the « Nuit » page is then unavailable and « Papier » is used. */
export const supportsNightPalette = () => typeof CSS !== 'undefined' && CSS.supports('font-palette', 'normal');

/** One @font-palette-values rule per page, in a single <style>, so that the dark palette can be picked with font-palette. */
function registerNightPalette(page: number) {
  let el = document.getElementById('qpc-palettes') as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = 'qpc-palettes';
    document.head.appendChild(el);
  }
  el.appendChild(document.createTextNode(`@font-palette-values ${nightPalette(page)} { font-family: ${fontFamily(page)}; base-palette: ${NIGHT_PALETTE}; }\n`));
}

const fontPromises = new Map<number, Promise<void>>();
export function loadPageFont(page: number): Promise<void> {
  let p = fontPromises.get(page);
  if (!p) {
    const face = new FontFace(fontFamily(page), `url(${FONT_BASE}/p${page}.woff2) format('woff2')`, { display: 'block' });
    p = face.load().then((f) => { document.fonts.add(f); registerNightPalette(page); });
    p.catch(() => fontPromises.delete(page));
    fontPromises.set(page, p);
  }
  return p;
}

/** Font of the 1405 H pause signs (self-hosted, spec V4 § 4.7) and KFGQPC « Surah Header » (114 title banners, one glyph per surah). */
export const WAQF_FAMILY = 'qt-waqf';
export const SURAH_HEADER_FAMILY = 'qt-surah-header';
const WAQF_URL = '/fonts/waqf.ttf';
const SURAH_HEADER_URL = 'https://fonts.quran.ws/assets/fonts/surah-header.ttf';
const extraFont = new Map<string, Promise<void>>();
function loadExtraFont(family: string, url: string): Promise<void> {
  let p = extraFont.get(family);
  if (!p) {
    p = new FontFace(family, `url(${url}) format('truetype')`, { display: 'block' }).load().then((f) => { document.fonts.add(f); });
    p.catch(() => extraFont.delete(family));
    extraFont.set(family, p);
  }
  return p;
}
export const loadWaqfFont = () => loadExtraFont(WAQF_FAMILY, WAQF_URL);
export const loadSurahHeaderFont = () => loadExtraFont(SURAH_HEADER_FAMILY, SURAH_HEADER_URL);

const pagePromises = new Map<string, Promise<QpcPage>>();
/** Cache key: versioned and per riwaya. Entries written by older versions (`qt:qpc-v4:<N>`) are ignored and purged. */
export const CACHE_VERSION = 3;
export const cacheKey = (riwaya: Riwaya, n: number) => `qt:qpc-v4:${riwaya}:${n}:v${CACHE_VERSION}`;
const LEGACY_KEY = /^qt:qpc-v4:\d+$/;
const PAGE_KEY = /^qt:qpc-v4:[a-z]+:\d+:v\d+$/;
/**
 * Pages kept in localStorage. A page weighs about 10 000 characters and the browser gives 5 million for everything:
 * without a limit, reading the whole mushaf filled the storage and nothing else could be saved (marks, sessions, revisions).
 */
export const MAX_CACHED_PAGES = 100;
const ORDER_KEY = 'qt:qpc-order';

/** Which page entries to drop: the oldest first (unknown ones count as oldest), so that at most `max` stay. */
export function pagesToEvict(cached: string[], order: string[], max = MAX_CACHED_PAGES): string[] {
  const rank = new Map(order.map((k, i) => [k, i]));
  return [...cached].sort((a, b) => (rank.get(a) ?? -1) - (rank.get(b) ?? -1)).slice(0, Math.max(0, cached.length - max));
}

/** Drops the page entries beyond the limit; `latest` is the page just read. */
function trimPageCache(latest?: string) {
  try {
    const order: string[] = JSON.parse(localStorage.getItem(ORDER_KEY) || '[]');
    const next = latest ? [...order.filter((k) => k !== latest), latest] : order;
    const drop = new Set(pagesToEvict(Object.keys(localStorage).filter((k) => PAGE_KEY.test(k)), next));
    drop.forEach((k) => localStorage.removeItem(k));
    localStorage.setItem(ORDER_KEY, JSON.stringify(next.filter((k) => !drop.has(k)).slice(-MAX_CACHED_PAGES)));
  } catch { /* private mode, or storage already full: the next read tries again */ }
}
let purged = false;
function purgeLegacy() {
  if (purged) return;
  purged = true;
  try {
    Object.keys(localStorage).filter((k) => LEGACY_KEY.test(k)).forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
  trimPageCache(); // frees a storage already filled by an older version
}

interface ApiWord { code_v2: string; v2_page?: number; line_number: number; char_type_name: string; position: number }
interface ApiVerse { verse_key: string; verse_number: number; juz_number: number; hizb_number: number; words: ApiWord[] }

/**
 * The API cuts the pages as the app does (1405 H), but the glyph and the line number of a word belong to the edition of the
 * v4 fonts, where some verses sit on the previous or next page. So the words stay in verse order (never sorted by line
 * number) and each one remembers the font that draws it.
 */
export function build(page: number, verses: ApiVerse[]): QpcPage {
  const lines: QpcLine[] = [];
  const surahStarts: QpcPage['surahStarts'] = [];
  let lineKey = '';
  for (const v of verses) {
    v.words.forEach((w, i) => {
      const fontPage = w.v2_page ?? page;
      const key = `${fontPage}:${w.line_number}`;
      if (key !== lineKey) { lines.push({ line: w.line_number, words: [] }); lineKey = key; }
      const position = w.position ?? i + 1;
      const [sn, vn] = v.verse_key.split(':').map(Number);
      lines[lines.length - 1].words.push({
        glyph: w.code_v2, verseKey: v.verse_key, isEnd: w.char_type_name === 'end', position, id: wordId(sn, vn, position),
        ...(fontPage === page ? {} : { fontPage }),
      });
      if (i === 0 && v.verse_number === 1) surahStarts.push({ surah: sn, line: w.line_number });
    });
  }
  return {
    page, lines, surahStarts,
    firstSurah: Number(verses[0].verse_key.split(':')[0]),
    juz: verses[0].juz_number,
    hizb: verses[0].hizb_number,
    firstVerse: verses[0].verse_key,
    lastVerse: verses[verses.length - 1].verse_key,
  };
}

export function loadPage(page: number, riwaya: Riwaya = DEFAULT_RIWAYA): Promise<QpcPage> {
  purgeLegacy();
  const key = cacheKey(riwaya, page);
  let p = pagePromises.get(key);
  if (p) return p;
  p = (async () => {
    try {
      const cached = localStorage.getItem(key);
      if (cached) { trimPageCache(key); return JSON.parse(cached) as QpcPage; }
    } catch { /* ignore */ }
    const res = await fetch(`${API}/${page}?words=true&word_fields=code_v2,v2_page,line_number,position&per_page=300`);
    if (!res.ok) throw new Error(`API ${res.status}`);
    const data = await res.json();
    const result = build(page, data.verses as ApiVerse[]);
    try { localStorage.setItem(key, JSON.stringify(result)); } catch { /* quota */ }
    trimPageCache(key);
    return result;
  })();
  p.catch(() => pagePromises.delete(key));
  pagePromises.set(key, p);
  return p;
}

export const clampPage = (n: number) => Math.min(TOTAL_PAGES, Math.max(1, Math.round(n) || 1));
