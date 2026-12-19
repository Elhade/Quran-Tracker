'use client';
import { useEffect, useState } from 'react';
import { loadPage, loadPageFont, fontFamily, type QpcPage } from '@/lib/quran/qpc';
import { SURAHS } from '@/data/quran/surahs';

const NO_BASMALA = new Set([1, 9]);
// pages 1-2 are the short, centred opening pages of the mushaf
const CENTERED = (page: number) => page <= 2;

export default function QuranPage({ page, onLoaded, hideText = false }: { page: number; onLoaded?: (p: QpcPage) => void; hideText?: boolean }) {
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


  if (error) return <div className="py-20 text-center text-[14px] text-[#6b7683]">Impossible de charger la page {page}. Vérifiez votre connexion.</div>;
  if (!data || !ready) return <div className="py-20 text-center text-[14px] text-[#6b7683]">Chargement…</div>;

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
        <div key={n} className="flex items-center justify-center" style={{ height: '1.9em' }}>
          {surah && !lineMap.has(n + 1) && (
            <div className="w-full text-center rounded-md border border-[#d9b45f] bg-[#fbf6e8] text-[#0f4a3a] font-bold" style={{ fontFamily: 'var(--font-amiri)', fontSize: '0.8em' }}>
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
      <div
        key={n}
        dir="rtl"
        className="flex whitespace-nowrap"
        style={{ fontFamily: `${fontFamily(page)}, var(--font-amiri)`, lineHeight: 1.9, justifyContent: centered ? 'center' : 'space-between', gap: centered ? '0.4em' : undefined }}
      >
        {line.words.map((w, i) => {
          // hidden: the words are blurred (layout unchanged), the verse-end numbers stay sharp
          const hide = hideText && !w.isEnd && !revealed.has(w.verseKey);
          return (
            <span
              key={i}
              onClick={hideText ? () => reveal(w.verseKey) : undefined}
              style={{ filter: hide ? 'blur(0.28em)' : undefined, cursor: hideText ? 'pointer' : undefined }}
            >{w.glyph}</span>
          );
        })}
      </div>
    );
  }

  return (
    <div style={{ containerType: 'inline-size' }}>
      <div className="text-[#1b2430]" style={{ fontSize: '5.6cqw' }}>{rows}</div>
    </div>
  );
}
