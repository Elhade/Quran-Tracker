// QPC v4 (King Fahd Complex, tajweed-coloured, one font per mushaf page) helpers.
// Glyph codes come from the quran.com API (`code_v2` is the code layout used by the v4 fonts),
// fonts from the Quran Foundation CDN. Both are cached in memory; page data also in localStorage.

export const TOTAL_PAGES = 604;
const FONT_BASE = 'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2';
const API = 'https://api.quran.com/api/v4/verses/by_page';

export interface QpcWord { glyph: string; verseKey: string; isEnd: boolean }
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

const fontPromises = new Map<number, Promise<void>>();
export function loadPageFont(page: number): Promise<void> {
  let p = fontPromises.get(page);
  if (!p) {
    const face = new FontFace(fontFamily(page), `url(${FONT_BASE}/p${page}.woff2) format('woff2')`, { display: 'block' });
    p = face.load().then((f) => { document.fonts.add(f); });
    p.catch(() => fontPromises.delete(page));
    fontPromises.set(page, p);
  }
  return p;
}

const pagePromises = new Map<number, Promise<QpcPage>>();
const LS_KEY = (n: number) => `qt:qpc-v4:${n}`;

interface ApiWord { code_v2: string; line_number: number; char_type_name: string }
interface ApiVerse { verse_key: string; verse_number: number; juz_number: number; hizb_number: number; words: ApiWord[] }

function build(page: number, verses: ApiVerse[]): QpcPage {
  const byLine = new Map<number, QpcWord[]>();
  const surahStarts: QpcPage['surahStarts'] = [];
  for (const v of verses) {
    v.words.forEach((w, i) => {
      const arr = byLine.get(w.line_number) ?? [];
      arr.push({ glyph: w.code_v2, verseKey: v.verse_key, isEnd: w.char_type_name === 'end' });
      byLine.set(w.line_number, arr);
      if (i === 0 && v.verse_number === 1) surahStarts.push({ surah: Number(v.verse_key.split(':')[0]), line: w.line_number });
    });
  }
  const lines = Array.from(byLine.entries()).sort((a, b) => a[0] - b[0]).map(([line, words]) => ({ line, words }));
  return {
    page, lines, surahStarts,
    firstSurah: Number(verses[0].verse_key.split(':')[0]),
    juz: verses[0].juz_number,
    hizb: verses[0].hizb_number,
    firstVerse: verses[0].verse_key,
    lastVerse: verses[verses.length - 1].verse_key,
  };
}

export function loadPage(page: number): Promise<QpcPage> {
  let p = pagePromises.get(page);
  if (p) return p;
  p = (async () => {
    try {
      const cached = localStorage.getItem(LS_KEY(page));
      if (cached) return JSON.parse(cached) as QpcPage;
    } catch { /* ignore */ }
    const res = await fetch(`${API}/${page}?words=true&word_fields=code_v2,line_number&per_page=300`);
    if (!res.ok) throw new Error(`API ${res.status}`);
    const data = await res.json();
    const result = build(page, data.verses as ApiVerse[]);
    try { localStorage.setItem(LS_KEY(page), JSON.stringify(result)); } catch { /* quota */ }
    return result;
  })();
  p.catch(() => pagePromises.delete(page));
  pagePromises.set(page, p);
  return p;
}

export const clampPage = (n: number) => Math.min(TOTAL_PAGES, Math.max(1, Math.round(n) || 1));

// ---- tajweed colours: the v4 fonts carry a 6-entry COLR palette, overridable with @font-palette-values ----
export const PALETTE_LABELS = ['Texte', 'Lettres muettes', 'Rouge', 'Orange', 'Doré'] as const;
// palette entries 1 and 2 are two near-identical greys: we expose them as one setting
export type TajweedColors = [string, string, string, string, string];
export const DEFAULT_COLORS: TajweedColors = ['#000000', '#a5a5a5', '#b50000', '#ff7b00', '#ce9e00'];
export const MONO_COLORS: TajweedColors = ['#000000', '#000000', '#000000', '#000000', '#000000'];

const paletteName = (page: number) => `--qpc-p${page}`;
export const paletteOf = (page: number) => paletteName(page);

const registered = new Map<number, TajweedColors>();
let styleEl: HTMLStyleElement | null = null;

export function registerPalette(page: number, c: TajweedColors) {
  registered.set(page, c);
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'qpc-palettes';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = Array.from(registered.entries())
    .map(([n, k]) => `@font-palette-values ${paletteName(n)} { font-family: ${fontFamily(n)}; override-colors: 0 ${k[0]}, 1 ${k[1]}, 2 ${k[1]}, 3 ${k[2]}, 4 ${k[3]}, 5 ${k[4]}; }`)
    .join('\n');
}
