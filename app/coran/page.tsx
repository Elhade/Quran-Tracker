'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronLeft, ChevronRight, ChevronsLeft, ZoomIn, ZoomOut, Eye, EyeOff, Moon, FileText } from 'lucide-react';
import AppShell, { BRAND, BRAND_INK } from '@/components/AppShell';
import QuranPage from '@/components/QuranPage';
import InkLayer, { type Tool } from '@/components/InkLayer';
import InkToolbar, { MarksToggle } from '@/components/InkToolbar';
import InkFab from '@/components/InkFab';
import { useMarksStore } from '@/store/useMarksStore';
import { clampPage, TOTAL_PAGES, supportsNightPalette, type QpcPage } from '@/lib/quran/qpc';
import { useIsDark } from '@/lib/useIsDark';
import { SURAHS, RUBS } from '@/data/quran/quran-structure';
import { useRevisionStore } from '@/store/useRevisionStore';
import { useReadLogStore } from '@/store/useReadLogStore';
import { bundleMembers, bundleTitle, isRevisedToday, pageRange, scopeLabel, todayISO, type RevisionItem } from '@/lib/revision/schedule';

/** Members of the item still to read today (all surah segments of a juz/hizb, or the item alone) and the pages they need. */
function pendingOf(items: RevisionItem[], id: string | null) {
  const today = todayISO();
  const members = id ? bundleMembers(items, id) : [];
  const pending = members.filter((m) => !isRevisedToday(m, today));
  const pages = Array.from(new Set(pending.flatMap((m) => { const [a, b] = pageRange(m); return Array.from({ length: b - a + 1 }, (_, k) => a + k); }))).sort((x, y) => x - y);
  return { members, pending, pages };
}

const SESSION_KEY = 'qt:read-session';
/** Pages looked through today for a block. Sessions saved before the ratings were dropped hold `ratings` (page → rating) instead of `pages`. */
type Sessions = Record<string, { date: string; pages?: number[]; ratings?: Record<number, unknown> }>;
const loadSessions = (): Sessions => { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || '{}'); } catch { return {}; } };
const saveSessions = (s: Sessions) => localStorage.setItem(SESSION_KEY, JSON.stringify(s));
const seenIn = (sess: Sessions[string] | undefined): number[] =>
  !sess || sess.date !== todayISO() ? [] : sess.pages ?? Object.keys(sess.ratings ?? {}).map(Number);

const getSurahName = (n: number) => SURAHS.find((s) => s.number === n)?.name ?? '';
const WIDTHS = [460, 560, 680, 800];
const ZOOM_KEY = 'qt:coran-zoom';
const LAST_KEY = 'qt:coran-last-page';
const HIDE_KEY = 'qt:coran-hide';
/** « nuit » (palette sombre de la police) ou « papier » ; ne compte qu'en thème sombre. */
const PAGE_KEY = 'qt:coran-page';

export default function CoranPage() {
  const [page, setPage] = useState<number | null>(null);
  const [meta, setMeta] = useState<QpcPage | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [jump, setJump] = useState('');
  // stylet: the chosen colour / eraser (null = toolbar closed, reading), and whether past marks are shown
  const [tool, setTool] = useState<Tool | null>(null);
  const lastTool = useRef<Tool>('rouge');
  const [marksHidden, setMarksHidden] = useState(false);
  const strokeCount = useMarksStore((s) => (page != null ? s.marks[page]?.length ?? 0 : 0));
  const changeTool = (t: Tool | null) => { if (t) lastTool.current = t; setTool(t); };
  const openInk = () => { setMarksHidden(false); setTool(lastTool.current); };
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  useEffect(() => { setHidden(localStorage.getItem(HIDE_KEY) === '1'); }, []);
  const toggleHidden = () => setHidden((h) => { localStorage.setItem(HIDE_KEY, h ? '0' : '1'); return !h; });
  const dark = useIsDark();
  const [pageMode, setPageMode] = useState<'nuit' | 'papier'>('nuit');
  const [nightOk, setNightOk] = useState(true);
  useEffect(() => {
    setNightOk(supportsNightPalette());
    if (localStorage.getItem(PAGE_KEY) === 'papier') setPageMode('papier');
  }, []);
  const choosePageMode = (m: 'nuit' | 'papier') => { setPageMode(m); localStorage.setItem(PAGE_KEY, m); };
  // the page follows the theme: light page in the light theme, night page in the dark theme unless « Papier » is chosen
  const night = dark && pageMode === 'nuit' && nightOk;
  const pageClass = night ? 'night' : 'paper';
  const [zoom, setZoom] = useState(2);
  useEffect(() => { const z = Number(localStorage.getItem(ZOOM_KEY)); if (z >= 0 && z < WIDTHS.length && localStorage.getItem(ZOOM_KEY)) setZoom(z); }, []);
  const changeZoom = (d: number) => setZoom((z) => { const n = Math.min(WIDTHS.length - 1, Math.max(0, z + d)); localStorage.setItem(ZOOM_KEY, String(n)); return n; });
  const { items, markRevised } = useRevisionStore();
  const [itemId, setItemId] = useState<string | null>(null);
  // pages of the block looked through today (kept across a refresh in qt:read-session)
  const [seen, setSeen] = useState<number[]>([]);

  const item = useMemo(() => items.find((i) => i.id === itemId) ?? null, [items, itemId]);
  const { members, pending, pages: required } = useMemo(() => pendingOf(items, itemId), [items, itemId]);
  const reading = !!item && required.length > 0;
  const sessionKey = item?.bundleId ?? item?.id ?? '';
  const inBlock = (n: number) => required.includes(n);
  const lastRequired = required[required.length - 1];
  const nextRequired = page != null ? required.find((n) => n > page) : undefined;

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const id = sp.get('item');
    const q = Number(sp.get('page'));
    const saved = Number(localStorage.getItem(LAST_KEY));
    setItemId(id);
    if (id) {
      const st = useRevisionStore.getState().items;
      const it = st.find((i) => i.id === id);
      const { pages } = pendingOf(st, id);
      if (it && pages.length) {
        const done = seenIn(loadSessions()[it.bundleId ?? it.id]).filter((n) => pages.includes(n));
        setSeen(done);
        setPage(q && pages.includes(q) ? q : pages.find((n) => !done.includes(n)) ?? pages[0]);
        return;
      }
    }
    setPage(clampPage(q || saved || 1));
  }, []);

  // flicking through a page of the block counts as reading it
  useEffect(() => {
    if (!reading || page == null || !inBlock(page) || seen.includes(page)) return;
    const next = [...seen, page];
    setSeen(next);
    useReadLogStore.getState().record(todayISO(), page);
    saveSessions({ ...loadSessions(), [sessionKey]: { date: todayISO(), pages: next } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, reading, required]);

  const validate = () => {
    if (!reading) return;
    pending.forEach((m) => markRevised(m.id));
    const sessions = loadSessions();
    delete sessions[sessionKey];
    saveSessions(sessions);
    router.push('/');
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
      <div className={`mx-auto w-full ${tool ? 'pb-44' : ''}`} style={{ maxWidth: WIDTHS[zoom] }}>
        <div className="flex items-start justify-between gap-3 mb-3 min-h-[52px]">
          <div>
            <h1 className="text-[26px] font-bold leading-tight text-ink">{surah?.name ?? ' '}</h1>
            {meta && (
              <p className="text-[13px] text-ink-3">
                {sameSurah ? `Versets ${fv} – ${lv}` : `${fs}:${fv} → ${meta.lastVerse}`}
              </p>
            )}
          </div>
          {meta && (
            <div className="flex gap-2 shrink-0 text-[13px] font-semibold" style={{ color: BRAND_INK }}>
              <span className="px-3 py-1.5 rounded-full bg-brand-tint">Juz {meta.juz}</span>
              <span className="px-3 py-1.5 rounded-full bg-brand-tint">Hizb {meta.hizb}</span>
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
            className="min-w-0 flex-1 h-11 px-2 rounded-lg border border-line bg-surface text-[14px] font-semibold text-ink"
          >
            <option value="" disabled>Sourate…</option>
            {SURAHS.map((sr) => <option key={sr.number} value={sr.number}>{sr.number}. {sr.name}</option>)}
          </select>
          <select
            aria-label="Choisir un juz"
            value={meta?.juz ?? ''}
            onChange={(e) => go(RUBS[(Number(e.target.value) - 1) * 8].pageStart)}
            className="w-[88px] h-11 px-2 rounded-lg border border-line bg-surface text-[14px] font-semibold text-ink"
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
            className="w-[76px] h-11 rounded-lg border border-line bg-surface text-ink px-2 text-center text-[14px] font-semibold"
          />
          <button type="submit" aria-label="Aller à la page" className="h-11 px-3 rounded-lg text-on-brand text-[14px] font-bold" style={{ background: BRAND }}>OK</button>
        </form>

        <div className="flex flex-wrap items-center justify-end gap-2 mb-2">
          {dark && (
            <div role="group" aria-label="Page en thème sombre" className="mr-auto flex gap-1 p-1 rounded-xl bg-sunken">
              {([['nuit', 'Nuit', Moon], ['papier', 'Papier', FileText]] as const).map(([key, label, Icon]) => {
                const on = (key === 'nuit' ? night : !night);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={on}
                    disabled={key === 'nuit' && !nightOk}
                    onClick={() => choosePageMode(key)}
                    className={`min-h-[36px] px-3 rounded-lg flex items-center gap-1.5 text-[13px] font-semibold disabled:opacity-40 ${on ? 'bg-surface text-ink dark:bg-line' : 'text-ink-3'}`}
                  >
                    <Icon size={14} aria-hidden /> {label}
                  </button>
                );
              })}
            </div>
          )}
          {strokeCount > 0 && <MarksToggle hidden={marksHidden} setHidden={setMarksHidden} />}
          <button aria-label="Réduire le texte" disabled={zoom === 0} onClick={() => changeZoom(-1)} className="w-11 h-11 rounded-lg bg-surface border border-line-soft flex items-center justify-center disabled:opacity-40"><ZoomOut size={18} style={{ color: BRAND_INK }} /></button>
          <button aria-label="Agrandir le texte" disabled={zoom === WIDTHS.length - 1} onClick={() => changeZoom(1)} className="w-11 h-11 rounded-lg bg-surface border border-line-soft flex items-center justify-center disabled:opacity-40"><ZoomIn size={18} style={{ color: BRAND_INK }} /></button>
        </div>
        {dark && !nightOk && <p className="mb-2 text-[13px] text-ink-3">Mode Nuit indisponible sur ce navigateur : la page reste en papier.</p>}
        <div className={`${pageClass} bg-page text-page-ink rounded-2xl border border-page-frame px-1.5 sm:px-4 py-4 select-none`}>
          {page != null && (
            <InkLayer page={page} tool={tool} hidden={marksHidden}>
              <QuranPage page={page} onLoaded={setMeta} hideText={reading && hidden} night={night} />
            </InkLayer>
          )}
        </div>

        <div className="flex items-center justify-between mt-4">
          {/* sens de lecture du mushaf (droite → gauche) : la page suivante est à gauche */}
          <button aria-label={`Aller à la page ${(page ?? 0) + 1}`} disabled={page === TOTAL_PAGES} onClick={() => page && go(page + 1)} className="w-12 h-12 rounded-xl flex items-center justify-center text-on-brand disabled:opacity-40" style={{ background: BRAND }}>
            <ChevronLeft size={22} />
          </button>
          {editing ? (
            <form onSubmit={(e) => { e.preventDefault(); go(Number(draft)); setEditing(false); }} className="flex items-center gap-2">
              <input autoFocus type="number" min={1} max={TOTAL_PAGES} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => setEditing(false)} className="w-20 h-11 rounded-lg border border-line bg-surface text-ink text-center text-[16px] font-bold" />
              <span className="text-ink-3">/ {TOTAL_PAGES}</span>
            </form>
          ) : (
            <button onClick={() => { setDraft(String(page ?? 1)); setEditing(true); }} className="text-[18px] font-bold text-ink">
              Page {page ?? '…'} <span className="text-ink-3 font-semibold">/ {TOTAL_PAGES}</span>
            </button>
          )}
          <button aria-label={`Aller à la page ${(page ?? 2) - 1}`} disabled={page === 1} onClick={() => page && go(page - 1)} className="w-12 h-12 rounded-xl bg-surface border border-line-soft flex items-center justify-center disabled:opacity-40">
            <ChevronRight size={22} style={{ color: BRAND_INK }} />
          </button>
        </div>

        {/* marge basse : le bouton stylet posé en bas à droite ne doit pas masquer la flèche « page précédente » */}
        <div className="h-[72px]" aria-hidden />

        {reading && page != null && (
          <div className="sticky bottom-[calc(3.5rem+max(0.75rem,env(safe-area-inset-bottom)))] lg:bottom-0 z-30 pt-2 pb-2 bg-canvas">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-[13px] text-ink-3">
                {item!.bundleId
                  ? `${bundleTitle(item!)} · ${members.filter((m) => { const [a, b] = pageRange(m); return page >= a && page <= b; }).map((m) => getSurahName(m.surahNumber)).join(' / ') || '—'}`
                  : `${getSurahName(item!.surahNumber)} · ${scopeLabel(item!)}`} · {required.filter((n) => seen.includes(n)).length}/{required.length} pages lues
              </p>
              <button onClick={toggleHidden} className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-line-soft text-[13px] font-semibold" style={{ color: BRAND_INK }}>
                {hidden ? <Eye size={16} /> : <EyeOff size={16} />}{hidden ? 'Afficher les versets' : 'Cacher les versets'}
              </button>
            </div>
            {!inBlock(page) ? (
              <>
                <p className="mb-2 text-[13px] text-ink-3">Cette page est hors du bloc à réviser (pages {required[0]} à {lastRequired}).</p>
                <button onClick={() => go(required.find((n) => !seen.includes(n)) ?? required[0])} className="w-full rounded-xl font-bold text-[16px] py-3.5 bg-surface border-[1.5px]" style={{ color: BRAND_INK, borderColor: BRAND }}>
                  <ChevronsLeft size={18} className="inline -mt-0.5 mr-1.5" />Revenir au bloc
                </button>
              </>
            ) : nextRequired !== undefined ? (
              <button onClick={() => go(nextRequired)} className="w-full rounded-xl font-bold text-[17px] py-3.5 text-on-brand" style={{ background: BRAND }}>
                Page suivante
              </button>
            ) : (
              <button onClick={validate} className="w-full rounded-xl font-bold text-[17px] py-3.5 text-on-brand" style={{ background: BRAND }}>
                <Check size={19} className="inline -mt-0.5 mr-1.5" />Valider la révision
              </button>
            )}
          </div>
        )}
      </div>
      {page != null && (
        <>
          <InkFab count={strokeCount} hidden={!!tool} lift={reading ? 132 : 0} onOpen={openInk} />
          {tool && <div className={`${pageClass} contents`}><InkToolbar page={page} tool={tool} setTool={changeTool} /></div>}
        </>
      )}
    </AppShell>
  );
}
