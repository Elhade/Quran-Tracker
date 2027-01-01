'use client';
import { useEffect, useState } from 'react';
import { loadPage, loadPageFont, loadSurahHeaderFont, fontFamily, SURAH_HEADER_FAMILY, type QpcPage, type QpcWord } from '@/lib/quran/qpc';
import { loadWarshFont, loadWarshIndex, loadWarshPage, warshFamily, warshJuz, warshMeta, warshWordId, type WarshPage } from '@/lib/quran/warsh';
import { surahHeaderGlyph } from '@/data/quran/layout';
import { SURAHS } from '@/data/quran/surahs';
import { useInkPrefs } from '@/store/useInkPrefs';
import { markColor } from '@/store/useMarksStore';

/** At-Tawba has no basmala. In Warsh it is not a verse of Al-Fatiha (whose text starts at « al-hamdu lillah »): it is drawn above it too. */
const NO_BASMALA = new Set([9]);

/**
 * Warsh page: the source has no line breaks, so the verses flow as one justified paragraph (no tajwid colours: the fonts have no palette).
 * Surah banners use the KFGQPC Surah Header font; the basmala reuses the Hafs glyphs of the Fatiha, as the Warsh data has none.
 */
export default function QuranPageWarsh({ page, onLoaded, hideText = false }: { page: number; onLoaded?: (p: QpcPage) => void; hideText?: boolean }) {
  const headerColor = useInkPrefs((st) => st.headerColor);
  const [data, setData] = useState<WarshPage | null>(null);
  const [basmala, setBasmala] = useState<QpcWord[]>([]);
  const [bannerFont, setBannerFont] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  useEffect(() => { setRevealed(new Set()); }, [page, hideText]);

  useEffect(() => {
    let off = false;
    setError(false); setData(null);
    (async () => {
      const [d, idx] = await Promise.all([loadWarshPage(page), loadWarshIndex()]);
      const ranges = Array.from(new Set(d.verses.map((v) => v.range)));
      const needBasmala = d.verses.some((v) => v.ayah === 1 && !NO_BASMALA.has(v.surah));
      const [, banner, b] = await Promise.all([
        Promise.all(ranges.map(loadWarshFont)),
        d.verses.some((v) => v.ayah === 1) ? loadSurahHeaderFont().then(() => true, () => false) : Promise.resolve(true),
        needBasmala ? Promise.all([loadPage(1), loadPageFont(1)]).then(([p1]) => p1.lines.find((l) => l.line === 2)?.words.filter((w) => !w.isEnd) ?? [], () => []) : Promise.resolve([] as QpcWord[]),
      ]);
      if (off) return;
      setBasmala(b); setBannerFont(banner); setData(d);
      onLoaded?.(warshMeta(d, warshJuz(idx, page)));
      // warm the next page
      if (page < 604) loadWarshPage(page + 1).then((n) => n.verses.forEach((v) => loadWarshFont(v.range).catch(() => {}))).catch(() => {});
    })().catch(() => !off && setError(true));
    return () => { off = true; };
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
  if (!data) return <div className="py-20 text-center text-[14px] text-page-ink/70">Chargement…</div>;

  // the verses of a surah that starts on the page are preceded by its banner (and basmala): the flow is cut into blocks at each surah start
  const blocks: { start?: number; verses: typeof data.verses }[] = [];
  data.verses.forEach((v) => {
    if (v.ayah === 1 || !blocks.length) blocks.push({ start: v.ayah === 1 ? v.surah : undefined, verses: [v] });
    else blocks[blocks.length - 1].verses.push(v);
  });

  return (
    <div style={{ containerType: 'inline-size' }}>
      <div className="text-page-ink" style={{ fontSize: '6cqw' }}>
        {blocks.map((b, i) => (
          <div key={i}>
            {b.start != null && (
              <div data-surah={b.start} className="text-page-cartouche" style={{ height: '1.9em', display: 'flex', alignItems: 'center', justifyContent: 'center', color: headerColor ? markColor(headerColor) : undefined }}>
                {bannerFont
                  ? <span aria-label={`Sourate ${SURAHS.find((s) => s.number === b.start)?.name}`} style={{ fontFamily: SURAH_HEADER_FAMILY, fontSize: `${(29 / 6).toFixed(2)}em`, lineHeight: 1, whiteSpace: 'nowrap', pointerEvents: 'none' }}>{surahHeaderGlyph(b.start)}</span>
                  : <span className="font-bold" style={{ fontSize: '0.8em' }}>سورة {SURAHS.find((s) => s.number === b.start)?.arabicName}</span>}
              </div>
            )}
            {b.start != null && !NO_BASMALA.has(b.start) && basmala.length > 0 && (
              <div dir="rtl" style={{ height: '1.9em', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.45em', fontFamily: fontFamily(1) }}>
                {basmala.map((w, j) => <span key={j}>{w.glyph}</span>)}
              </div>
            )}
            {/* the Warsh glyphs are private-use characters, read as left-to-right by the browser: the override keeps the words right to left */}
            <p dir="rtl" style={{ unicodeBidi: 'bidi-override', margin: 0, lineHeight: 1.9, textAlign: 'justify', textAlignLast: 'right', textJustify: 'inter-word' }}>
              {b.verses.map((v) => {
                const hide = hideText && !revealed.has(`${v.surah}:${v.ayah}`);
                return v.glyphs.map((g, j) => {
                  const isEnd = j === v.glyphs.length - 1;
                  return (
                    <span key={`${v.surah}:${v.ayah}:${j}`}>
                      <span
                        data-surah={v.surah}
                        data-w={isEnd ? undefined : warshWordId(v.surah, v.ayah, j + 1)}
                        onClick={hideText ? () => setRevealed((r) => new Set(r).add(`${v.surah}:${v.ayah}`)) : undefined}
                        style={{ fontFamily: warshFamily(v.range), filter: hide && !isEnd ? 'blur(0.28em)' : undefined, cursor: hideText ? 'pointer' : undefined }}
                      >{g}</span>{' '}
                    </span>
                  );
                });
              })}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
