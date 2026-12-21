'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { loadPage, loadPageFont, fontFamily, nightPalette, type QpcPage } from '@/lib/quran/qpc';
import { SURAHS } from '@/data/quran/surahs';

const NO_BASMALA = new Set([1, 9]);
// pages 1-2 are the short, centred opening pages of the mushaf
const CENTERED = (page: number) => page <= 2;

/**
 * One mushaf line. The glyphs sit on a single line at a font size tuned to the page width, and the line is at least
 * as wide as the page (justified). A line whose glyphs are naturally wider than the page is shrunk, from the right
 * edge, to fit exactly; every other line keeps scale 1. The scale is always recomputed from the real width of the
 * line, so it follows font loading, zoom and window resizes (it never stays stuck at a stale value).
 */
function Line({ children, style, centered }: { children: React.ReactNode; style: React.CSSProperties; centered: boolean }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const o = outer.current, i = inner.current;
    if (!o || !i) return;
    const fit = () => {
      const room = o.clientWidth, natural = i.offsetWidth;
      setScale(room > 0 && natural > room + 1 ? room / natural : 1);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(o);
    ro.observe(i);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={outer} dir="rtl" style={{ ...style, display: 'block' }}>
      <div
        ref={inner}
        className="flex whitespace-nowrap"
        style={{
          width: 'max-content', minWidth: '100%',
          justifyContent: centered ? 'center' : 'space-between',
          gap: centered ? '0.4em' : undefined,
          transform: scale < 1 ? `scale(${scale})` : undefined, transformOrigin: 'right center',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * `night`: the words use the dark CPAL palette of the page font (tajweed colours lightened for a dark ground);
 * the parent sets the ground and the ink with the `.night` / `.paper` classes.
 */
export default function QuranPage({ page, onLoaded, hideText = false, night = false }: { page: number; onLoaded?: (p: QpcPage) => void; hideText?: boolean; night?: boolean }) {
  const [data, setData] = useState<QpcPage | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  // verses the reader uncovered by tapping them while the text is hidden
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  useEffect(() => { setRevealed(new Set()); }, [page, hideText]);
  const reveal = (key: string) => setRevealed((r) => new Set(r).add(key));

  useEffect(() => {
    let cancelled = false;
    setError(false);
    setReady(false);
    setData(null);
    Promise.all([loadPage(page), loadPageFont(page)])
      .then(([d]) => {
        if (cancelled) return;
        setData(d);
        setReady(true);
        onLoaded?.(d);
        // warm up neighbours so that turning the page is instant
        [page + 1, page - 1].filter((n) => n >= 1 && n <= 604).forEach((n) => { loadPage(n).catch(() => {}); loadPageFont(n).catch(() => {}); });
      })
      .catch(() => !cancelled && setError(true));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);


  if (error) return <div className="py-20 text-center text-[14px] text-page-ink/70">Impossible de charger la page {page}. Vérifiez votre connexion.</div>;
  if (!data || !ready) return <div className="py-20 text-center text-[14px] text-page-ink/70">Chargement…</div>;

  const lineMap = new Map(data.lines.map((l) => [l.line, l]));
  const starts = new Map(data.surahStarts.map((s) => [s.line, s.surah]));
  const centered = CENTERED(page);

  // Surah title lines have no words: show a banner on the line just before a surah's first verse.
  const rows: React.ReactNode[] = [];
  for (let n = 1; n <= 15; n++) {
    const line = lineMap.get(n);
    if (!line) {
      const banner = starts.get(n + 1) ?? (!lineMap.has(n + 1) ? starts.get(n + 2) : undefined);
      const basmalaFor = starts.get(n + 1);
      const surah = banner ? SURAHS.find((x) => x.number === banner) : undefined;
      const isBasmala = basmalaFor !== undefined && !NO_BASMALA.has(basmalaFor) && !lineMap.has(n - 1) && n > 1 && !starts.get(n);
      rows.push(
        <div key={n} data-surah={basmalaFor ?? banner} className="flex items-center justify-center" style={{ height: '1.9em' }}>
          {surah && !lineMap.has(n + 1) && (
            <div className="w-full text-center rounded-md border border-gold bg-gold/[0.12] text-page-accent font-bold" style={{ fontFamily: 'var(--font-amiri)', fontSize: '0.8em' }}>
              سورة {surah.arabicName}
            </div>
          )}
          {surah && lineMap.has(n + 1) && isBasmala && (
            <div dir="rtl" style={{ fontFamily: 'var(--font-amiri)', fontSize: '0.85em' }}>بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>
          )}
        </div>
      );
      continue;
    }
    rows.push(
      <Line
        key={n}
        centered={centered}
        style={{ fontFamily: `${fontFamily(page)}, var(--font-amiri)`, lineHeight: 1.9, ...(night ? ({ fontPalette: nightPalette(page) } as React.CSSProperties) : {}) }}
      >
        {line.words.map((w, i) => {
          // hidden: the words are blurred (layout unchanged), the verse-end numbers stay sharp
          const hide = hideText && !w.isEnd && !revealed.has(w.verseKey);
          return (
            <span
              key={i}
              data-surah={w.verseKey.split(':')[0]}
              onClick={hideText ? () => reveal(w.verseKey) : undefined}
              style={{ filter: hide ? 'blur(0.28em)' : undefined, cursor: hideText ? 'pointer' : undefined }}
            >{w.glyph}</span>
          );
        })}
      </Line>
    );
  }

  return (
    <div style={{ containerType: 'inline-size' }}>
      <div className="text-page-ink" style={{ fontSize: '5.6cqw' }}>{rows}</div>
    </div>
  );
}
