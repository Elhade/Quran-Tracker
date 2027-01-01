'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  loadPage, loadPageFont, loadSurahHeaderFont, loadWaqfFont, fontFamily, nightPalette, SURAH_HEADER_FAMILY, WAQF_FAMILY, type QpcPage, type QpcWord,
} from '@/lib/quran/qpc';
import { LAYOUT, surahHeaderGlyph } from '@/data/quran/layout';
import { SURAHS } from '@/data/quran/surahs';
import { useWaqfEdition } from '@/lib/coran/waqf-edition';
import { useInkPrefs } from '@/store/useInkPrefs';
import { markColor } from '@/store/useMarksStore';

/** Height of a mushaf row, in em of the page font size (all 15 rows have the same height). */
const ROW = 1.9;
/** Font size, as a share of the page width: a line of 16.2 em fills the page (pages 1 and 2 are set larger). */
const fontSize = (page: number) => (page <= 2 ? 7.35 : 6.05);
/** A line whose natural width is under this share of the page is centred instead of justified. */
const CENTER_UNDER = 0.7;

/**
 * One mushaf line. Words are justified over the page width. A line too wide for the page gets a smaller font size
 * (this line only: the spaces keep their size), a line much shorter than the page is centred.
 * Measured from the real width of the words, so it follows font loading, zoom and window resizes.
 */
function Line({ children, style }: { children: React.ReactNode; style: React.CSSProperties }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const current = useRef(1);
  const [fit, setFit] = useState({ f: 1, center: false });
  useLayoutEffect(() => {
    const o = outer.current, i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const room = o.clientWidth;
      if (!room) return;
      let sum = 0;
      Array.from(i.children).forEach((c) => { sum += (c as HTMLElement).offsetWidth; });
      const natural = sum / current.current;
      const f = natural > room ? (room * 0.995) / natural : 1;
      const center = natural < room * CENTER_UNDER;
      current.current = f;
      setFit((p) => (p.f === f && p.center === center ? p : { f, center }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => ro.disconnect();
  }, [children]);
  return (
    <div ref={outer} dir="rtl" style={{ ...style, height: `${ROW}em`, display: 'flex', alignItems: 'center' }}>
      <div
        ref={inner}
        className="flex whitespace-nowrap"
        style={{ width: '100%', justifyContent: fit.center ? 'center' : 'space-between', gap: fit.center ? '0.4em' : undefined, fontSize: fit.f < 1 ? `${fit.f}em` : undefined }}
      >
        {children}
      </div>
    </div>
  );
}

const rowBox = { height: `${ROW}em`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } as const;

/**
 * Mushaf page of 15 rows read from the generated layout (`data/quran/layout.ts`, 1405 H line breaks): text lines,
 * surah banners and basmalas are typed, never guessed. No fallback font: a glyph is drawn by the page font or not at all.
 * `night`: the words use the dark CPAL palette of the page font; the parent sets the ground and the ink.
 */
export default function QuranPage({ page, onLoaded, hideText = false, night = false }: { page: number; onLoaded?: (p: QpcPage) => void; hideText?: boolean; night?: boolean }) {
  const [data, setData] = useState<QpcPage | null>(null);
  const [basmala, setBasmala] = useState<QpcWord[] | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [bannerFont, setBannerFont] = useState(true);
  const [waqfFont, setWaqfFont] = useState(true);
  const edition = useWaqfEdition();
  const headerColor = useInkPrefs((s) => s.headerColor);
  // verses the reader uncovered by tapping them while the text is hidden
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  useEffect(() => { setRevealed(new Set()); }, [page, hideText]);
  const reveal = (key: string) => setRevealed((r) => new Set(r).add(key));

  const layout = LAYOUT[page];

  useEffect(() => {
    let cancelled = false;
    setError(false);
    setReady(false);
    setData(null);
    const rows = LAYOUT[page]?.[0] ?? [];
    const needBasmala = rows.includes(0) && page !== 1;
    Promise.all([
      loadPage(page), loadPageFont(page),
      needBasmala ? Promise.all([loadPage(1), loadPageFont(1)]) : Promise.resolve(null),
      rows.some((r) => r < 0) ? loadSurahHeaderFont().then(() => true, () => false) : Promise.resolve(true),
      LAYOUT[page]?.[1].some((o) => o[2]) ? loadWaqfFont().then(() => true, () => false) : Promise.resolve(true),
    ])
      // a few words of the page are drawn by the font of a neighbouring page
      .then(async (r) => { await Promise.all(Array.from(new Set(r[0].lines.flatMap((l) => l.words.map((w) => w.fontPage ?? page))), loadPageFont)); return r; })
      .then(([d, , b, banner, waqf]) => {
        if (cancelled) return;
        setBasmala(b ? b[0].lines.find((l) => l.line === 2)?.words.filter((w) => !w.isEnd) ?? null : null);
        setBannerFont(banner);
        setWaqfFont(waqf);
        setData(d);
        setReady(true);
        onLoaded?.(d);
        // warm up neighbours so that turning the page is instant
        [page + 1, page - 1].filter((n) => n >= 1 && n <= 604).forEach((n) => { loadPage(n).catch(() => {}); loadPageFont(n).catch(() => {}); });
      })
      .catch(() => !cancelled && setError(true));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, retry]);

  if (error) {
    return (
      <div className="py-20 text-center text-[14px] text-page-ink/70">
        <p>Page {page} à recharger. Vérifiez votre connexion.</p>
        <button type="button" onClick={() => setRetry((n) => n + 1)} className="mt-3 min-h-[44px] px-5 rounded-xl border border-page-frame font-semibold text-page-accent">Réessayer</button>
      </div>
    );
  }
  if (!data || !ready) return <div className="py-20 text-center text-[14px] text-page-ink/70">Chargement…</div>;

  const words = data.lines.flatMap((l) => l.words);
  const rows = layout?.[0] ?? [];
  // the generated layout must account for every word of the page; if not, the lines of the API are used (text only)
  const usable = !!layout && rows.reduce((n, r) => n + (r > 0 ? r : 0), 0) === words.length;
  const overrides = new Map<number, [number, string] | [number, string, string]>((usable ? layout[1] : []).map((o) => [o[0], o]));
  const use1405 = edition === '1405';
  const family = fontFamily(page);
  const paletteOf = (p: number): React.CSSProperties => (night ? ({ fontPalette: nightPalette(p) } as React.CSSProperties) : {});

  const wordSpan = (w: QpcWord, k: number) => {
    const ov = use1405 ? overrides.get(k) : undefined;
    const glyph = ov && (waqfFont || !ov[2]) ? ov[1] : w.glyph;
    const waqf = ov && waqfFont ? ov[2] : undefined;
    // hidden: the words are blurred (layout unchanged), the verse-end numbers stay sharp
    const hide = hideText && !w.isEnd && !revealed.has(w.verseKey);
    return (
      <span
        key={k}
        data-surah={w.verseKey.split(':')[0]}
        data-w={w.id}
        onClick={hideText ? () => reveal(w.verseKey) : undefined}
        style={{
          filter: hide ? 'blur(0.28em)' : undefined,
          cursor: hideText ? 'pointer' : undefined,
          ...(w.fontPage ? { fontFamily: fontFamily(w.fontPage), ...paletteOf(w.fontPage) } : {}),
        }}
      >
        {glyph}
        {waqf && <span style={{ fontFamily: WAQF_FAMILY }}>{waqf}</span>}
      </span>
    );
  };

  const out: React.ReactNode[] = [];
  if (usable) {
    let k = 0;
    rows.forEach((r, i) => {
      if (r > 0) {
        const start = k;
        k += r;
        out.push(<Line key={i} style={{ fontFamily: family, ...paletteOf(page) }}>{words.slice(start, k).map((w, j) => wordSpan(w, start + j))}</Line>);
      } else if (r === 0) {
        // basmala of a surah: the glyphs of the first verse of Al-Fatiha (page 1, line 2), without the verse-end medal
        const b = page === 1 ? [] : basmala ?? [];
        out.push(
          <div key={i} dir="rtl" style={{ ...rowBox, gap: '0.45em', fontFamily: fontFamily(1), ...paletteOf(1) }}>
            {b.map((w, j) => <span key={j}>{w.glyph}</span>)}
          </div>,
        );
      } else {
        const surah = SURAHS.find((s) => s.number === -r);
        out.push(
          <div key={i} data-surah={-r} style={headerColor ? { ...rowBox, color: markColor(headerColor) } : rowBox} className="text-page-cartouche">
            {bannerFont ? (
              <span aria-label={`Sourate ${surah?.name ?? -r}`} style={{ fontFamily: SURAH_HEADER_FAMILY, fontSize: `${(29 / fontSize(page)).toFixed(2)}em`, lineHeight: 1, whiteSpace: 'nowrap' }}>{surahHeaderGlyph(-r)}</span>
            ) : (
              <span className="font-bold" style={{ fontSize: '0.8em' }}>سورة {surah?.arabicName}</span>
            )}
          </div>,
        );
      }
    });
  } else {
    let k = 0;
    data.lines.forEach((l) => {
      const start = k;
      k += l.words.length;
      out.push(<Line key={l.line} style={{ fontFamily: family, ...paletteOf(page) }}>{l.words.map((w, j) => wordSpan(w, start + j))}</Line>);
    });
  }

  // pages 1 and 2 have 8 rows: they are spread over the height of a full page
  const short = out.length < 15;
  return (
    <div style={{ containerType: 'inline-size' }}>
      <div
        className="text-page-ink"
        style={{
          fontSize: `${fontSize(page)}cqw`,
          ...(short ? { minHeight: `${15 * ROW * 6.05}cqw`, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly' } : {}),
        }}
      >
        {out}
      </div>
    </div>
  );
}
