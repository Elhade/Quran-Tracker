'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Palette } from 'lucide-react';
import AppShell, { GREEN } from '@/components/AppShell';
import QuranPage from '@/components/QuranPage';
import { clampPage, TOTAL_PAGES, DEFAULT_COLORS, MONO_COLORS, PALETTE_LABELS, type QpcPage, type TajweedColors } from '@/lib/quran/qpc';
import { SURAHS } from '@/data/quran/surahs';
import { useRevisionStore } from '@/store/useRevisionStore';
import { isRevisedToday, pageRange, scopeLabel, todayISO } from '@/lib/revision/schedule';

type Rating = 'difficile' | 'ok' | 'facile';
const RATINGS: { key: Rating; label: string; style: React.CSSProperties }[] = [
  { key: 'difficile', label: 'Difficile', style: { background: '#fde8e8', color: '#b42318', border: '1.5px solid #f2a7a2' } },
  { key: 'ok', label: 'OK', style: { background: '#fef6e0', color: '#8a5a00', border: '1.5px solid #f0cf7a' } },
  { key: 'facile', label: 'Facile', style: { background: GREEN, color: '#fff', border: '1.5px solid ' + GREEN } },
];
const SESSION_KEY = 'qt:read-session';
type Sessions = Record<string, { date: string; ratings: Record<number, Rating> }>;
const loadSessions = (): Sessions => { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || '{}'); } catch { return {}; } };
const saveSessions = (s: Sessions) => localStorage.setItem(SESSION_KEY, JSON.stringify(s));

const getSurahName = (n: number) => SURAHS.find((s) => s.number === n)?.name ?? '';
const WIDTHS = [460, 560, 680, 800];
const BTN_FONT = [16, 18, 21, 24];
const BTN_PAD = [14, 17, 21, 26];
const ZOOM_KEY = 'qt:coran-zoom';
const LAST_KEY = 'qt:coran-last-page';

export default function CoranPage() {
  const [page, setPage] = useState<number | null>(null);
  const [meta, setMeta] = useState<QpcPage | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const router = useRouter();
  const [colors, setColors] = useState<TajweedColors>(DEFAULT_COLORS);
  const [showColors, setShowColors] = useState(false);
  useEffect(() => { try { const c = JSON.parse(localStorage.getItem('qt:coran-colors') || 'null'); if (Array.isArray(c) && c.length === 5) setColors(c as TajweedColors); } catch { /* ignore */ } }, []);
  const updateColors = (c: TajweedColors) => { setColors(c); localStorage.setItem('qt:coran-colors', JSON.stringify(c)); };
  const [zoom, setZoom] = useState(2);
  useEffect(() => { const z = Number(localStorage.getItem(ZOOM_KEY)); if (z >= 0 && z < WIDTHS.length && localStorage.getItem(ZOOM_KEY)) setZoom(z); }, []);
  const changeZoom = (d: number) => setZoom((z) => { const n = Math.min(WIDTHS.length - 1, Math.max(0, z + d)); localStorage.setItem(ZOOM_KEY, String(n)); return n; });
  const { items, markRevised } = useRevisionStore();
  const [itemId, setItemId] = useState<string | null>(null);
  const [ratings, setRatings] = useState<Record<number, Rating>>({});

  const item = useMemo(() => items.find((i) => i.id === itemId) ?? null, [items, itemId]);
  const range = useMemo<[number, number] | null>(() => (item ? pageRange(item) : null), [item]);
  const reading = !!item && !!range && !isRevisedToday(item, todayISO());

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const id = sp.get('item');
    const q = Number(sp.get('page'));
    const saved = Number(localStorage.getItem(LAST_KEY));
    setItemId(id);
    if (id) {
      const it = useRevisionStore.getState().items.find((i) => i.id === id);
      if (it) {
        const [a, b] = pageRange(it);
        const sess = loadSessions()[id];
        const r = sess && sess.date === todayISO() ? sess.ratings : {};
        setRatings(r);
        let first = a;
        while (first < b && r[first]) first++;
        setPage(q && q >= a && q <= b ? q : first);
        return;
      }
    }
    setPage(clampPage(q || saved || 1));
  }, []);

  const validate = (rating: Rating) => {
    if (!item || !range || page == null || page < range[0] || page > range[1]) return;
    const next = { ...ratings, [page]: rating };
    setRatings(next);
    const sessions = loadSessions();
    const [a, b] = range;
    const missing = Array.from({ length: b - a + 1 }, (_, k) => a + k).filter((n) => !next[n]);
    if (missing.length === 0) {
      markRevised(item.id);
      delete sessions[item.id];
      saveSessions(sessions);
      router.push('/');
      return;
    }
    sessions[item.id] = { date: todayISO(), ratings: next };
    saveSessions(sessions);
    go(missing.find((n) => n > page) ?? missing[0]);
  };

  useEffect(() => {
    if (page == null) return;
    localStorage.setItem(LAST_KEY, String(page));
    window.history.replaceState(null, '', `/coran?${itemId ? `item=${encodeURIComponent(itemId)}&` : ''}page=${page}`);
    window.scrollTo({ top: 0 });
  }, [page, itemId]);

  const go = (n: number) => { setMeta(null); setPage(clampPage(n)); };
  const surah = meta ? SURAHS.find((s) => s.number === meta.firstSurah) : undefined;
  const [fs, fv] = meta ? meta.firstVerse.split(':') : [];
  const [, lv] = meta ? meta.lastVerse.split(':') : [];
  const sameSurah = meta && meta.firstVerse.split(':')[0] === meta.lastVerse.split(':')[0];

  return (
    <AppShell>
      <div className="mx-auto w-full" style={{ maxWidth: WIDTHS[zoom] }}>
        <div className="flex items-start justify-between gap-3 mb-3 min-h-[52px]">
          <div>
            <h1 className="text-[26px] font-bold leading-tight text-[#14202b]">{surah?.name ?? ' '}</h1>
            {meta && (
              <p className="text-[13px] text-[#6b7683]">
                {sameSurah ? `Versets ${fv} – ${lv}` : `${fs}:${fv} → ${meta.lastVerse}`}
              </p>
            )}
          </div>
          {meta && (
            <div className="flex gap-2 shrink-0 text-[13px] font-semibold" style={{ color: GREEN }}>
              <span className="px-3 py-1.5 rounded-full bg-[#e6f1ec]">Juz {meta.juz}</span>
              <span className="px-3 py-1.5 rounded-full bg-[#e6f1ec]">Hizb {meta.hizb}</span>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 mb-2">
          <button aria-label="Couleurs du tajwid" onClick={() => setShowColors((v) => !v)} className="w-9 h-9 rounded-lg bg-white border border-[#ece8df] flex items-center justify-center"><Palette size={18} style={{ color: GREEN }} /></button>
          <button aria-label="Réduire le texte" disabled={zoom === 0} onClick={() => changeZoom(-1)} className="w-9 h-9 rounded-lg bg-white border border-[#ece8df] flex items-center justify-center disabled:opacity-40"><ZoomOut size={18} style={{ color: GREEN }} /></button>
          <button aria-label="Agrandir le texte" disabled={zoom === WIDTHS.length - 1} onClick={() => changeZoom(1)} className="w-9 h-9 rounded-lg bg-white border border-[#ece8df] flex items-center justify-center disabled:opacity-40"><ZoomIn size={18} style={{ color: GREEN }} /></button>
        </div>
        {showColors && (
          <div className="mb-2 bg-white rounded-2xl border border-[#ece8df] p-3">
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {PALETTE_LABELS.map((label, i) => (
                <label key={label} className="flex items-center gap-2 text-[13px] text-[#3b4654]">
                  <input type="color" value={colors[i]} onChange={(e) => { const c = [...colors] as TajweedColors; c[i] = e.target.value; updateColors(c); }} className="w-8 h-8 rounded border border-[#ece8df] p-0 bg-transparent" />
                  {label}
                </label>
              ))}
            </div>
            <div className="flex gap-2 mt-3">
              <button onClick={() => updateColors(DEFAULT_COLORS)} className="px-3 py-1.5 rounded-lg border border-[#ece8df] text-[13px] font-semibold" style={{ color: GREEN }}>Couleurs d’origine</button>
              <button onClick={() => updateColors(MONO_COLORS)} className="px-3 py-1.5 rounded-lg border border-[#ece8df] text-[13px] font-semibold" style={{ color: GREEN }}>Sans couleurs</button>
            </div>
          </div>
        )}
        <div className="bg-white rounded-2xl border border-[#ece8df] px-1.5 sm:px-4 py-4 select-none">
          {page != null && <QuranPage page={page} onLoaded={setMeta} colors={colors} />}
        </div>

        <div className="flex items-center justify-between mt-4">
          <button aria-label="Page précédente" disabled={page === 1} onClick={() => page && go(page - 1)} className="w-12 h-12 rounded-xl bg-white border border-[#ece8df] flex items-center justify-center disabled:opacity-40">
            <ChevronLeft size={22} style={{ color: GREEN }} />
          </button>
          {editing ? (
            <form onSubmit={(e) => { e.preventDefault(); go(Number(draft)); setEditing(false); }} className="flex items-center gap-2">
              <input autoFocus type="number" min={1} max={TOTAL_PAGES} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => setEditing(false)} className="w-20 h-10 rounded-lg border border-[#ece8df] text-center text-[16px] font-bold" />
              <span className="text-[#6b7683]">/ {TOTAL_PAGES}</span>
            </form>
          ) : (
            <button onClick={() => { setDraft(String(page ?? 1)); setEditing(true); }} className="text-[18px] font-bold text-[#14202b]">
              Page {page ?? '…'} <span className="text-[#6b7683] font-semibold">/ {TOTAL_PAGES}</span>
            </button>
          )}
          <button aria-label="Page suivante" disabled={page === TOTAL_PAGES} onClick={() => page && go(page + 1)} className="w-12 h-12 rounded-xl flex items-center justify-center text-white disabled:opacity-40" style={{ background: GREEN }}>
            <ChevronRight size={22} />
          </button>
        </div>

        {reading && page != null && range && (
          <div className="sticky bottom-[72px] lg:bottom-0 z-30 mt-3 pt-2 pb-2 bg-[#f6f4ef]">
            <p className="text-[13px] text-[#6b7683] mb-2">
              {getSurahName(item!.surahNumber)} · {scopeLabel(item!)} · {Object.keys(ratings).length}/{range[1] - range[0] + 1} pages validées
            </p>
            <p className="text-[15px] font-semibold mb-2">Comment était ta révision ?</p>
            <div className="grid grid-cols-3 gap-2">
              {RATINGS.map((r) => (
                <button key={r.key} onClick={() => validate(r.key)} disabled={page < range[0] || page > range[1]} className="disabled:opacity-40 rounded-xl font-bold" style={{ ...r.style, fontSize: BTN_FONT[zoom], paddingBlock: BTN_PAD[zoom] }}>
                  {r.label}
                  {ratings[page] === r.key && ' ✓'}
                </button>
              ))}
            </div>
            {page < range[0] || page > range[1] ? <p className="mt-2 text-[12px] text-[#a31d1d]">Cette page est hors du bloc à réviser.</p> : null}
          </div>
        )}
      </div>
    </AppShell>
  );
}
