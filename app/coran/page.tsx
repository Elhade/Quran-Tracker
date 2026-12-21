'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Eye, EyeOff } from 'lucide-react';
import AppShell, { GREEN } from '@/components/AppShell';
import QuranPage from '@/components/QuranPage';
import InkLayer, { type Tool } from '@/components/InkLayer';
import InkToolbar from '@/components/InkToolbar';
import { clampPage, TOTAL_PAGES, type QpcPage } from '@/lib/quran/qpc';
import { SURAHS, RUBS } from '@/data/quran/quran-structure';
import { useRevisionStore } from '@/store/useRevisionStore';
import { useReadLogStore } from '@/store/useReadLogStore';
import { ratingHistory, ratingSummary, type Rating } from '@/lib/revision/stats';
import { bundleMembers, bundleTitle, isRevisedToday, pageRange, scopeLabel, todayISO, type RevisionItem } from '@/lib/revision/schedule';

/** Members of the item still to read today (all surah segments of a juz/hizb, or the item alone) and the pages they need. */
function pendingOf(items: RevisionItem[], id: string | null) {
  const today = todayISO();
  const members = id ? bundleMembers(items, id) : [];
  const pending = members.filter((m) => !isRevisedToday(m, today));
  const pages = Array.from(new Set(pending.flatMap((m) => { const [a, b] = pageRange(m); return Array.from({ length: b - a + 1 }, (_, k) => a + k); }))).sort((x, y) => x - y);
  return { members, pending, pages };
}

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
const HIDE_KEY = 'qt:coran-hide';

export default function CoranPage() {
  const [page, setPage] = useState<number | null>(null);
  const [meta, setMeta] = useState<QpcPage | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [jump, setJump] = useState('');
  // stylet: the chosen colour / eraser (null = reading), and whether past marks are shown
  const [tool, setTool] = useState<Tool | null>(null);
  const [marksHidden, setMarksHidden] = useState(false);
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  useEffect(() => { setHidden(localStorage.getItem(HIDE_KEY) === '1'); }, []);
  const toggleHidden = () => setHidden((h) => { localStorage.setItem(HIDE_KEY, h ? '0' : '1'); return !h; });
  const [zoom, setZoom] = useState(2);
  useEffect(() => { const z = Number(localStorage.getItem(ZOOM_KEY)); if (z >= 0 && z < WIDTHS.length && localStorage.getItem(ZOOM_KEY)) setZoom(z); }, []);
  const changeZoom = (d: number) => setZoom((z) => { const n = Math.min(WIDTHS.length - 1, Math.max(0, z + d)); localStorage.setItem(ZOOM_KEY, String(n)); return n; });
  const { items, markRevised } = useRevisionStore();
  const [itemId, setItemId] = useState<string | null>(null);
  const [ratings, setRatings] = useState<Record<number, Rating>>({});
  // "difficult pages" session: every tracked page last rated difficile, one after the other (no item validation)
  const [focus, setFocus] = useState<number[] | null>(null);
  const [focusDone, setFocusDone] = useState<Record<number, Rating>>({});
  const [focusQs, setFocusQs] = useState('focus=difficiles&'); // kept in the URL so a refresh resumes the same session
  const [focusLabel, setFocusLabel] = useState('');

  // warning when the page shown was last rated "difficile" (in a previous or the current session)
  const readLog = useReadLogStore((s) => s.log);
  const hist = useMemo(() => ratingHistory(readLog), [readLog]);
  const hard = useMemo(() => {
    const h = page != null ? hist.get(page) ?? [] : [];
    const last = h[h.length - 1];
    if (!last || last.rating !== 'difficile') return null;
    return { times: h.filter((x) => x.rating === 'difficile').length };
  }, [hist, page]);

  const item = useMemo(() => items.find((i) => i.id === itemId) ?? null, [items, itemId]);
  const { members, pending, pages: required } = useMemo(() => pendingOf(items, itemId), [items, itemId]);
  const range = useMemo<[number, number] | null>(() => (required.length ? [required[0], required[required.length - 1]] : null), [required]);
  const reading = !!item && required.length > 0;
  const sessionKey = item?.bundleId ?? item?.id ?? '';
  const inBlock = (n: number) => required.includes(n);
  const focusMode = !!focus && !item;

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const id = sp.get('item');
    const q = Number(sp.get('page'));
    const saved = Number(localStorage.getItem(LAST_KEY));
    setItemId(id);
    if (!id && sp.get('focus') === 'difficiles') {
      const st = useRevisionStore.getState();
      let list = ratingSummary(st.items, useReadLogStore.getState().log).difficile;
      // `pages` = only these pages, in this order (a card, or the "à retravailler" board); still-difficult ones only
      const rawPages = sp.get('pages');
      const label = sp.get('label') ?? '';
      if (rawPages) {
        const still = new Set(list);
        list = Array.from(new Set(rawPages.split(',').map(Number))).filter((n) => still.has(n));
      }
      if (list.length) {
        setFocusLabel(label);
        setFocusQs(`focus=difficiles&${rawPages ? `pages=${rawPages}&` : ''}${label ? `label=${encodeURIComponent(label)}&` : ''}`);
        setFocus(list);
        setPage(q && list.includes(q) ? q : list[0]);
        return;
      }
    }
    if (id) {
      const st = useRevisionStore.getState().items;
      const it = st.find((i) => i.id === id);
      const { pages } = pendingOf(st, id);
      if (it && pages.length) {
        const sess = loadSessions()[it.bundleId ?? it.id];
        const r = sess && sess.date === todayISO() ? sess.ratings : {};
        setRatings(r);
        setPage(q && pages.includes(q) ? q : pages.find((n) => !r[n]) ?? pages[0]);
        return;
      }
    }
    setPage(clampPage(q || saved || 1));
  }, []);

  const validate = (rating: Rating) => {
    if (!item || page == null || !inBlock(page)) return;
    const next = { ...ratings, [page]: rating };
    setRatings(next);
    useReadLogStore.getState().record(todayISO(), page, rating);
    const sessions = loadSessions();
    // a surah segment is read once all its pages are rated; a page shared by two segments counts for both
    const stillOpen = pending.filter((m) => {
      const [a, b] = pageRange(m);
      const done = Array.from({ length: b - a + 1 }, (_, k) => a + k).every((n) => next[n]);
      if (done) markRevised(m.id);
      return !done;
    });
    if (stillOpen.length === 0) {
      delete sessions[sessionKey];
      saveSessions(sessions);
      router.push('/');
      return;
    }
    sessions[sessionKey] = { date: todayISO(), ratings: next };
    saveSessions(sessions);
    const missing = stillOpen.flatMap((m) => { const [a, b] = pageRange(m); return Array.from({ length: b - a + 1 }, (_, k) => a + k); }).filter((n) => !next[n]).sort((x, y) => x - y);
    go(missing.find((n) => n > page) ?? missing[0]);
  };

  const validateFocus = (rating: Rating) => {
    if (!focus || page == null || !focus.includes(page)) return;
    useReadLogStore.getState().record(todayISO(), page, rating);
    setFocusDone((d) => ({ ...d, [page]: rating }));
    const next = focus[focus.indexOf(page) + 1];
    if (next === undefined) { router.push('/progression'); return; }
    go(next);
  };

  useEffect(() => {
    if (page == null) return;
    localStorage.setItem(LAST_KEY, String(page));
    window.history.replaceState(null, '', `/coran?${itemId ? `item=${encodeURIComponent(itemId)}&` : focus ? focusQs : ''}page=${page}`);
    window.scrollTo({ top: 0 });
  }, [page, itemId, focus, focusQs]);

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

        <form
          onSubmit={(e) => { e.preventDefault(); if (jump.trim()) { go(Number(jump)); setJump(''); (document.activeElement as HTMLElement | null)?.blur(); } }}
          className="flex gap-2 mb-3"
        >
          <select
            aria-label="Choisir une sourate"
            value={meta?.firstSurah ?? ''}
            onChange={(e) => { const sr = SURAHS.find((x) => x.number === Number(e.target.value)); if (sr) go(sr.pageStart); }}
            className="min-w-0 flex-1 h-10 px-2 rounded-lg border border-[#ece8df] bg-white text-[14px] font-semibold text-[#14202b]"
          >
            <option value="" disabled>Sourate…</option>
            {SURAHS.map((sr) => <option key={sr.number} value={sr.number}>{sr.number}. {sr.name}</option>)}
          </select>
          <select
            aria-label="Choisir un juz"
            value={meta?.juz ?? ''}
            onChange={(e) => go(RUBS[(Number(e.target.value) - 1) * 8].pageStart)}
            className="w-[88px] h-10 px-2 rounded-lg border border-[#ece8df] bg-white text-[14px] font-semibold text-[#14202b]"
          >
            <option value="" disabled>Juz…</option>
            {Array.from({ length: 30 }, (_, k) => <option key={k + 1} value={k + 1}>Juz {k + 1}</option>)}
          </select>
          <input
            aria-label="Aller à la page"
            type="number"
            inputMode="numeric"
            min={1}
            max={TOTAL_PAGES}
            value={jump}
            onChange={(e) => setJump(e.target.value)}
            placeholder="Page"
            className="w-[76px] h-10 rounded-lg border border-[#ece8df] bg-white px-2 text-center text-[14px] font-semibold"
          />
          <button type="submit" aria-label="Aller à la page" className="h-10 px-3 rounded-lg text-white text-[14px] font-bold" style={{ background: GREEN }}>OK</button>
        </form>

        <div className={`flex flex-wrap justify-end gap-2 mb-2 ${tool ? 'sticky top-0 z-30 py-2 bg-[#f6f4ef]' : ''}`}>
          {page != null && <InkToolbar page={page} tool={tool} setTool={setTool} hidden={marksHidden} setHidden={setMarksHidden} />}
          <button aria-label="Réduire le texte" disabled={zoom === 0} onClick={() => changeZoom(-1)} className="w-9 h-9 rounded-lg bg-white border border-[#ece8df] flex items-center justify-center disabled:opacity-40"><ZoomOut size={18} style={{ color: GREEN }} /></button>
          <button aria-label="Agrandir le texte" disabled={zoom === WIDTHS.length - 1} onClick={() => changeZoom(1)} className="w-9 h-9 rounded-lg bg-white border border-[#ece8df] flex items-center justify-center disabled:opacity-40"><ZoomIn size={18} style={{ color: GREEN }} /></button>
        </div>
        {hard && (
          <div role="status" className="mb-2 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[14px] font-semibold" style={{ background: '#fde8e8', color: '#b42318', border: '1.5px solid #f2a7a2' }}>
            <AlertTriangle size={18} className="shrink-0" />
            <span>{hard.times >= 2 ? 'Page très compliquée' : 'Page difficile'} · Fais attention.</span>
          </div>
        )}
        <div className="bg-white rounded-2xl border px-1.5 sm:px-4 py-4 select-none" style={{ borderColor: hard ? '#f2a7a2' : '#ece8df', borderWidth: hard ? 2 : 1 }}>
          {page != null && (
            <InkLayer page={page} tool={tool} hidden={marksHidden}>
              <QuranPage page={page} onLoaded={setMeta} hideText={(reading || focusMode) && hidden} />
            </InkLayer>
          )}
        </div>

        <div className="flex items-center justify-between mt-4">
          {/* sens de lecture du mushaf (droite → gauche) : la page suivante est à gauche */}
          <button aria-label="Page suivante" disabled={page === TOTAL_PAGES} onClick={() => page && go(page + 1)} className="w-12 h-12 rounded-xl flex items-center justify-center text-white disabled:opacity-40" style={{ background: GREEN }}>
            <ChevronLeft size={22} />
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
          <button aria-label="Page précédente" disabled={page === 1} onClick={() => page && go(page - 1)} className="w-12 h-12 rounded-xl bg-white border border-[#ece8df] flex items-center justify-center disabled:opacity-40">
            <ChevronRight size={22} style={{ color: GREEN }} />
          </button>
        </div>

        {focusMode && page != null && focus && (
          <div className="sticky bottom-[72px] lg:bottom-0 z-30 mt-3 pt-2 pb-2 bg-[#f6f4ef]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-[13px] text-[#6b7683]">
                Pages difficiles{focusLabel ? ` · ${focusLabel}` : ''} · {Object.keys(focusDone).length}/{focus.length} revues
                {focus.includes(page) ? '' : ' · cette page n’est pas dans la liste'}
              </p>
              <button onClick={toggleHidden} className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#ece8df] text-[13px] font-semibold" style={{ color: GREEN }}>
                {hidden ? <Eye size={16} /> : <EyeOff size={16} />}{hidden ? 'Afficher les versets' : 'Cacher les versets'}
              </button>
            </div>
            <p className="text-[15px] font-semibold mb-2">Où en es-tu sur cette page ?</p>
            <div className="grid grid-cols-3 gap-2">
              {RATINGS.map((r) => (
                <button key={r.key} onClick={() => validateFocus(r.key)} disabled={!focus.includes(page)} className="disabled:opacity-40 rounded-xl font-bold" style={{ ...r.style, fontSize: BTN_FONT[zoom], paddingBlock: BTN_PAD[zoom] }}>
                  {r.label}
                  {focusDone[page] === r.key && ' ✓'}
                </button>
              ))}
            </div>
          </div>
        )}

        {reading && page != null && range && (
          <div className="sticky bottom-[72px] lg:bottom-0 z-30 mt-3 pt-2 pb-2 bg-[#f6f4ef]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-[13px] text-[#6b7683]">
                {item!.bundleId
                  ? `${bundleTitle(item!)} · ${members.filter((m) => { const [a, b] = pageRange(m); return page >= a && page <= b; }).map((m) => getSurahName(m.surahNumber)).join(' / ') || '—'}`
                  : `${getSurahName(item!.surahNumber)} · ${scopeLabel(item!)}`} · {required.filter((n) => ratings[n]).length}/{required.length} pages validées
              </p>
              <button onClick={toggleHidden} className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#ece8df] text-[13px] font-semibold" style={{ color: GREEN }}>
                {hidden ? <Eye size={16} /> : <EyeOff size={16} />}{hidden ? 'Afficher les versets' : 'Cacher les versets'}
              </button>
            </div>
            <p className="text-[15px] font-semibold mb-2">Comment était ta révision ?</p>
            <div className="grid grid-cols-3 gap-2">
              {RATINGS.map((r) => (
                <button key={r.key} onClick={() => validate(r.key)} disabled={!inBlock(page)} className="disabled:opacity-40 rounded-xl font-bold" style={{ ...r.style, fontSize: BTN_FONT[zoom], paddingBlock: BTN_PAD[zoom] }}>
                  {r.label}
                  {ratings[page] === r.key && ' ✓'}
                </button>
              ))}
            </div>
            {!inBlock(page) ? <p className="mt-2 text-[12px] text-[#a31d1d]">Cette page est hors du bloc à réviser.</p> : null}
          </div>
        )}
      </div>
    </AppShell>
  );
}
