'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Bookmark, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ZoomIn, ZoomOut, Eye, EyeOff, Moon, FileText, RefreshCw } from 'lucide-react';
import AppShell, { BRAND, BRAND_INK } from '@/components/AppShell';
import BottomSheet from '@/components/BottomSheet';
import ReadingPlanSheet from '@/components/ReadingPlanSheet';
import Toast, { useToast } from '@/components/Toast';
import QuranPage from '@/components/QuranPage';
import ZoomFrame from '@/components/ZoomFrame';
import { setWaqfEdition, useWaqfEdition } from '@/lib/coran/waqf-edition';
import { Z_MIN, ZOOM_STEPS, clampZoom, fitZoom, keyDirection, nearestStep, parseStoredZoom, stepLabel } from '@/lib/coran/zoom';
import InkLayer, { type Tool } from '@/components/InkLayer';
import InkToolbar, { MarksToggle } from '@/components/InkToolbar';
import InkFab from '@/components/InkFab';
import { HeaderColorPicker } from '@/components/HeaderColorCard';
import { useMarksStore } from '@/store/useMarksStore';
import { useBookmarksStore } from '@/store/useBookmarksStore';
import { isFavorite } from '@/lib/coran/bookmarks';
import PageAudioSheet, { usePeers } from '@/components/PageAudioSheet';
import { useUnheard } from '@/lib/coran/use-unheard';
import { useStudentSharing, useTeacherView } from '@/lib/coran/use-shared';
import QuranPageWarsh from '@/components/QuranPageWarsh';
import { useRiwaya } from '@/lib/coran/riwaya-pref';
import { setRiwaya } from '@/lib/coran/riwaya-pref';
import { loadWarshIndex, storagePage, type WarshIndex } from '@/lib/quran/warsh';
import { useSessionTracker } from '@/lib/coran/use-session-tracker';
import { clampPage, TOTAL_PAGES, supportsNightPalette, type QpcPage } from '@/lib/quran/qpc';
import { useIsDark } from '@/lib/useIsDark';
import { SURAHS, RUBS } from '@/data/quran/quran-structure';
import { useRevisionStore } from '@/store/useRevisionStore';
import { useReadLogStore } from '@/store/useReadLogStore';
import { useReadingStore } from '@/store/useReadingStore';
import { readingPages, readingStatus } from '@/lib/reading/plan';
import { nextPartPage, nextPlanPage, readingPlanName } from '@/lib/reading/view';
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
/** Width of the reading column; the zoom factor multiplies it (spec V4 § 4.1). */
const COLUMN = 720;
/** Space taken around the page on the web (title, controls, page navigation), for the « Ajusté » step. */
const CHROME = 260;
// the old key stored an index into absolute widths: a new key holds the zoom factor
const ZOOM_KEY = 'qt:coran-zoom-v4';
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
  const favorites = useBookmarksStore((st) => st.favorites);
  const changeTool = (t: Tool | null) => { if (t) lastTool.current = t; setTool(t); };
  const openInk = () => { setMarksHidden(false); setTool(lastTool.current); };
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  useEffect(() => { setHidden(localStorage.getItem(HIDE_KEY) === '1'); }, []);
  const toggleHidden = () => setHidden((h) => { localStorage.setItem(HIDE_KEY, h ? '0' : '1'); return !h; });
  const waqf = useWaqfEdition();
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
  const [zoom, setZoomState] = useState(1);
  const columnRef = useRef<HTMLDivElement>(null);
  const steps = ZOOM_STEPS as readonly number[];
  const stepIdx = nearestStep(zoom, steps);
  const minZoom = Z_MIN;
  const setZoom = (z: number) => {
    const n = clampZoom(z, minZoom);
    setZoomState(n);
    localStorage.setItem(ZOOM_KEY, String(n));
  };
  // stored choice first; otherwise, on the web, the page whose height fits the window
  useEffect(() => {
    const z = parseStoredZoom(localStorage.getItem(ZOOM_KEY));
    if (z) { setZoomState(z); return; }
    const col = columnRef.current;
    const f = col && window.innerWidth >= 1024 ? fitZoom(col.clientWidth, window.innerHeight, CHROME) : null;
    if (f != null) setZoomState(f);
  }, []);
  const changeZoom = (d: number) => setZoom(steps[Math.min(steps.length - 1, Math.max(0, stepIdx + d))]);
  const { items, markRevised } = useRevisionStore();
  const [itemId, setItemId] = useState<string | null>(null);
  // Reading mode (programme de lecture): separate from revision, it never touches the revision items
  const [lectureId, setLectureId] = useState<string | null>(null);
  const plans = useReadingStore((st) => st.plans);
  const { markPagesRead, advanceCycles } = useReadingStore();
  const { toast, show: showToast, hide: hideToast } = useToast();
  const [picker, setPicker] = useState(false);
  const [aa, setAa] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  // teacher opening a student's page: ?eleve=<link> (read-only book, annotations written to the student's book)
  const [studentLink, setStudentLink] = useState<string | null>(null);
  const [studentWarsh, setStudentWarsh] = useState(false);
  useEffect(() => { const sp = new URLSearchParams(window.location.search); const l = sp.get('eleve'); setStudentLink(l); setStudentView(!!l); setStudentWarsh(sp.get('riwaya') === 'warsh'); }, []);
  const riwayaPref = useRiwaya();
  const [studentView, setStudentView] = useState(false);
  const [warshIdx, setWarshIdx] = useState<WarshIndex | null>(null);
  useEffect(() => { if (riwayaPref === 'warsh') loadWarshIndex().then(setWarshIdx).catch(() => {}); }, [riwayaPref]);
  const [authors, setAuthors] = useState<'tout' | 'mes' | 'prof'>('tout');
  const peers = usePeers();
  const [planSheet, setPlanSheet] = useState(false);
  const aaRef = useRef<HTMLDivElement>(null);
  const aaButton = useRef<HTMLButtonElement>(null);
  const [aaShown, setAaShown] = useState(false);
  // pages of the block looked through today (kept across a refresh in qt:read-session)
  const [seen, setSeen] = useState<number[]>([]);

  const item = useMemo(() => items.find((i) => i.id === itemId) ?? null, [items, itemId]);
  const { members, pending, pages: required } = useMemo(() => pendingOf(items, itemId), [items, itemId]);
  const reading = !!item && required.length > 0;
  const sessionKey = item?.bundleId ?? item?.id ?? '';
  const inBlock = (n: number) => required.includes(n);
  const lastRequired = required[required.length - 1];
  const nextRequired = page != null ? required.find((n) => n > page) : undefined;

  const plan = useMemo(() => (lectureId && !itemId ? plans.find((x) => x.id === lectureId) ?? null : null), [plans, lectureId, itemId]);
  const lecture = useMemo(() => {
    if (!plan) return null;
    const status = readingStatus(plan, todayISO());
    return {
      plan, status, name: readingPlanName(plan.scope), planPages: readingPages(plan.scope), readSet: new Set(plan.pagesRead),
      partDone: status.todayPages.length > 0 && status.todayPagesLeft.length === 0,
    };
  }, [plan]);
  const barVisible = reading || !!lecture;
  // Warsh: free reading only (revision and the reading programme follow the Hafs pages, spec § 9.2); marks are stored apart (storagePage)
  // the teacher's view follows the link that was opened (?riwaya=warsh: a Warsh audio), not the teacher's own preference
  const warsh = studentView ? studentWarsh : riwayaPref === 'warsh' && !reading && !lecture;
  const riwaya = warsh ? 'warsh' : 'hafs';
  const inkPage = page != null ? storagePage(riwaya, page) : null;
  const strokeCount = useMarksStore((s) => (inkPage != null ? s.marks[inkPage]?.length ?? 0 : 0));

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const id = sp.get('item');
    const lec = sp.get('lecture');
    const q = Number(sp.get('page'));
    const saved = Number(localStorage.getItem(LAST_KEY));
    setItemId(id);
    if (!id && lec) {
      advanceCycles();
      const p = useReadingStore.getState().plans.find((x) => x.id === lec);
      if (p) {
        const st = readingStatus(p, todayISO());
        const all = readingPages(p.scope);
        setLectureId(lec);
        setPage(q && all.includes(q) ? q : st.todayPagesLeft[0] ?? st.todayPages[0] ?? all[0]);
        return;
      }
    }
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
    // read once, on arrival: the URL is then kept up to date from the state
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    // a student's page is not where the teacher stopped reading; the address keeps the view, so that a reload stays on the student's book
    const student = new URLSearchParams(window.location.search).get('eleve');
    if (!student) localStorage.setItem(LAST_KEY, String(page));
    const riw = new URLSearchParams(window.location.search).get('riwaya') === 'warsh' ? 'riwaya=warsh&' : '';
    const mode = student ? `eleve=${encodeURIComponent(student)}&${riw}` : itemId ? `item=${encodeURIComponent(itemId)}&` : lecture ? `lecture=${encodeURIComponent(lecture.plan.id)}&` : '';
    window.history.replaceState(null, '', `/coran?${mode}page=${page}`);
    window.scrollTo({ top: 0 });
    // the URL follows the page and the mode, not every change of the plan
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, itemId, lectureId]);

  const { foreign: studentShared, former: formerTeacher } = useStudentSharing(warsh ? null : page, !studentLink);
  // a new audio is announced while reading; the count stays on the microphone button
  const unheardAudios = useUnheard(studentLink ?? undefined);
  const heardBefore = useRef<number | null>(null);
  useEffect(() => {
    if (unheardAudios == null) return;
    if (heardBefore.current != null && unheardAudios.length > heardBefore.current) showToast({ text: `Nouvel audio reçu, page ${unheardAudios[0].page}` });
    heardBefore.current = unheardAudios.length;
  }, [unheardAudios, showToast]);
  const teacher = useTeacherView(studentLink, page, warsh);
  useSessionTracker(studentLink ? null : page, meta?.firstSurah ?? null, lecture ? 'lecture' : reading ? 'revision' : 'libre', riwaya);

  // automatic bookmark: where the reader stops in this surah, saved once the page has been looked at for a moment
  useEffect(() => {
    if (page == null || !meta || studentLink) return;
    const t = window.setTimeout(() => useBookmarksStore.getState().stop(meta.firstSurah, page, riwaya), 2500);
    return () => window.clearTimeout(t);
  }, [page, meta, studentLink, riwaya]);

  // the header data is dropped only when another page opens: the same page is not loaded again, so nothing would bring it back
  const go = (n: number) => { const next = clampPage(n); if (next === page) return; setMeta(null); setPage(next); };
  // mushaf order (right → left): « next » opens the following page, as the arrow on the left does
  const turn = (dir: 'next' | 'prev') => { if (page != null) go(dir === 'next' ? page + 1 : page - 1); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || t?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      const dir = keyDirection(e.key);
      if (dir) { e.preventDefault(); turn(dir); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const startLecture = (planId: string) => {
    const p = useReadingStore.getState().plans.find((x) => x.id === planId);
    if (!p) return;
    const st = readingStatus(p, todayISO());
    setItemId(null);
    setLectureId(planId);
    go(st.todayPagesLeft[0] ?? st.todayPages[0] ?? readingPages(p.scope)[0]);
  };

  /** « Page lue, suivante » of the reading mode: the page is validated, then the next page of the share of the day opens. */
  const markReadAndNext = () => {
    if (!lecture || page == null) return;
    const today = todayISO();
    markPagesRead(lecture.plan.id, [page]);
    useReadLogStore.getState().record(today, page);
    const after = useReadingStore.getState().plans.find((x) => x.id === lecture.plan.id);
    if (!after) return;
    const st = readingStatus(after, today);
    const done = new Set(after.pagesRead);
    if (st.finished) { showToast({ text: 'Programme terminé' }); return; }
    if (lecture.status.todayPages.includes(page)) {
      if (st.todayPagesLeft.length === 0) { showToast({ text: 'Part du jour lue' }); return; }
      const n = nextPartPage(st.todayPages, done, page);
      if (n != null) go(n);
      return;
    }
    const n = nextPlanPage(lecture.planPages, done, page);
    if (n != null) go(n); else showToast({ text: 'Fin des pages du programme' });
  };
  const resumeLecture = () => {
    if (!lecture) return;
    go(lecture.status.todayPagesLeft[0] ?? nextPlanPage(lecture.planPages, lecture.readSet, 0) ?? lecture.planPages[0]);
  };

  useEffect(() => {
    if (!aa) { setAaShown(false); return; }
    const frame = requestAnimationFrame(() => setAaShown(true));
    const onDown = (e: PointerEvent) => { if (!aaRef.current?.contains(e.target as Node)) setAa(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAa(false); aaButton.current?.focus(); } };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [aa]);
  const surah = meta ? SURAHS.find((s) => s.number === meta.firstSurah) : undefined;
  const [fs, fv] = meta ? meta.firstVerse.split(':') : [];
  const [, lv] = meta ? meta.lastVerse.split(':') : [];
  const sameSurah = meta && meta.firstVerse.split(':')[0] === meta.lastVerse.split(':')[0];

  const modeBanner = lecture ? (
    <div className="mb-3 flex items-center gap-2 rounded-xl border border-brand-line bg-brand-tint px-3 py-2 text-[14px] text-brand-ink">
      <BookOpen size={16} className="shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 truncate"><b>Mode Lecture</b> · {lecture.name}</span>
      <Link href="/programme#lecture" className="shrink-0 min-h-[44px] -my-2 px-2 flex items-center font-semibold underline">Programme</Link>
    </div>
  ) : reading ? (
    <div className="mb-3 flex items-center gap-2 rounded-xl border border-line bg-sunken px-3 py-2 text-[14px] text-ink-2">
      <RefreshCw size={16} className="shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 truncate"><b>Mode Révision</b> · {item!.bundleId ? bundleTitle(item!) : getSurahName(item!.surahNumber)}</span>
    </div>
  ) : null;

  const lectureBar = lecture && page != null && (() => {
    const { status, planPages, readSet, partDone } = lecture;
    const inPlan = planPages.includes(page);
    const unread = !readSet.has(page);
    const total = status.todayPages.length;
    const count = total - status.todayPagesLeft.length;
    const label = status.finished ? 'Programme terminé' : partDone ? `Part du jour terminée · ${count} / ${total}` : `Lecture · part du jour · ${count} / ${total}`;
    const primary = 'w-full rounded-xl font-bold text-[17px] py-3.5 text-on-brand';
    const secondary = 'w-full rounded-xl font-bold text-[16px] py-3 bg-surface border-[1.5px] flex items-center justify-center gap-1.5';
    return (
      <div className="sticky bottom-[calc(3.5rem+max(0.75rem,env(safe-area-inset-bottom)))] lg:bottom-0 z-30 pt-2 pb-2 bg-canvas">
        <p className="mb-2 text-[13px] text-ink-3 tabular-nums flex items-center gap-1.5">
          {(partDone || status.finished) && <Check size={14} className="text-brand-ink" aria-hidden />}{label}
        </p>
        {!inPlan ? (
          <>
            <p className="mb-2 text-[13px] text-ink-3">Cette page est hors du programme de lecture.</p>
            <button onClick={resumeLecture} className={secondary} style={{ color: BRAND_INK, borderColor: BRAND }}>
              <ChevronsLeft size={18} aria-hidden />Revenir à la lecture
            </button>
          </>
        ) : status.finished ? (
          <Link href="/programme#lecture" className={`${primary} block text-center`} style={{ background: BRAND }}>Retour au programme</Link>
        ) : unread ? (
          <>
            <button onClick={markReadAndNext} className={primary} style={{ background: BRAND }}>
              <Check size={19} className="inline -mt-0.5 mr-1.5" aria-hidden />Page lue, suivante
            </button>
            {partDone && <Link href="/programme#lecture" className="mt-2 block text-center min-h-[44px] leading-[44px] text-[15px] font-semibold" style={{ color: BRAND_INK }}>Retour au programme</Link>}
          </>
        ) : partDone ? (
          <>
            <Link href="/programme#lecture" className={`${primary} block text-center`} style={{ background: BRAND }}>Retour au programme</Link>
            {nextPlanPage(planPages, readSet, page) != null && (
              <button onClick={() => go(nextPlanPage(planPages, readSet, page)!)} className={`${secondary} mt-2`} style={{ color: BRAND_INK, borderColor: BRAND }}>Continuer à lire</button>
            )}
          </>
        ) : (
          <button onClick={resumeLecture} className={primary} style={{ background: BRAND }}>Page suivante à lire</button>
        )}
      </div>
    );
  })();

  const panelBtn = 'w-11 h-11 rounded-lg bg-surface border border-line flex items-center justify-center disabled:opacity-40';

  return (
    <AppShell>
      <div ref={columnRef} className={`mx-auto w-full ${tool ? 'pb-44' : ''}`} style={{ maxWidth: COLUMN }}>
        {studentLink && (
          <div className="mb-3 rounded-xl border border-line bg-sunken px-3 py-2 text-[14px] text-ink-2">
            {teacher.gone ? <b>Cet élève n’est plus lié à toi.</b> : <><b>Page de {teacher.name || 'ton élève'}</b> · {warsh ? 'en Warch, les tracés ne sont pas partagés : écoute et réponds avec le micro.' : 'ses tracés en traits pleins, les tiens en pointillés avec un « P ».'}</>}
            {!teacher.ready && !teacher.gone && !warsh && ' Chargement…'}
            <Link href={teacher.gone ? '/mes-eleves' : `/mes-eleves/eleve/?l=${encodeURIComponent(studentLink)}`} className="ml-2 font-semibold underline">{teacher.gone ? 'Mes élèves' : 'Retour à la fiche'}</Link>
          </div>
        )}
        {modeBanner}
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
              {meta.hizb > 0 && <span className="px-3 py-1.5 rounded-full bg-brand-tint">Hizb {meta.hizb}</span>}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 mb-3">
          <button
            type="button" onClick={() => setPicker(true)} aria-haspopup="dialog"
            className="mr-auto min-w-0 h-11 px-3 rounded-lg bg-surface border border-line-soft flex items-center gap-2 text-[14px] font-semibold text-ink"
          >
            <BookOpen size={17} aria-hidden style={{ color: BRAND_INK }} />
            <span className="truncate">Sourate, juz, page</span>
            <ChevronDown size={15} aria-hidden className="text-ink-3" />
          </button>
          {meta && (() => {
            const fav = isFavorite(favorites, riwaya, meta.firstSurah);
            return (
              <button
                type="button" onClick={() => useBookmarksStore.getState().toggleFavorite(meta.firstSurah, riwaya)} aria-pressed={fav}
                aria-label={fav ? `Retirer ${surah?.name ?? 'la sourate'} des favoris` : `Ajouter ${surah?.name ?? 'la sourate'} aux favoris`}
                className="w-11 h-11 rounded-lg bg-surface border border-line-soft flex items-center justify-center" style={{ color: BRAND_INK }}
              >
                <Bookmark size={18} fill={fav ? 'currentColor' : 'none'} />
              </button>
            );
          })()}
          {strokeCount > 0 && <MarksToggle hidden={marksHidden} setHidden={setMarksHidden} />}
          <div ref={aaRef} className="relative">
            <button
              ref={aaButton} type="button" onClick={() => setAa((v) => !v)}
              aria-label="Réglages d’affichage" aria-haspopup="dialog" aria-expanded={aa}
              className="w-11 h-11 rounded-lg bg-surface border border-line-soft text-[16px] font-bold text-ink"
            >
              Aa
            </button>
            {aa && (
              <div
                role="dialog" aria-label="Affichage de la page"
                className={`absolute right-0 top-full mt-2 z-30 w-[320px] max-w-[calc(100vw-2.5rem)] rounded-2xl bg-surface border border-line shadow-float p-5 origin-top-right transition duration-150 motion-reduce:transition-none ${aaShown ? 'scale-100 opacity-100' : 'scale-95 opacity-0'}`}
              >
                <div className="flex items-baseline justify-between mb-3">
                  <div className="text-[13px] font-bold text-ink">Taille du texte</div>
                  <b className="text-[13px]" style={{ color: BRAND_INK }}>{stepLabel(zoom)}</b>
                </div>
                <div className="flex items-center gap-3">
                  <button aria-label="Réduire le texte" disabled={stepIdx === 0} onClick={() => changeZoom(-1)} className={panelBtn}><ZoomOut size={18} style={{ color: BRAND_INK }} aria-hidden /></button>
                  <div className="flex-1 flex gap-2" role="group" aria-label="Taille du texte">
                    {steps.map((z, k) => (
                      <button key={k} type="button" aria-pressed={k === stepIdx} aria-label={stepLabel(z)} onClick={() => setZoom(z)} className="flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-1">
                        <span className={`h-1.5 w-full rounded-full ${k <= stepIdx ? 'bg-brand' : 'bg-sunken'}`} />
                        <span className={`h-3.5 flex items-center text-[10px] tabular-nums ${k === stepIdx ? 'font-bold text-ink' : 'text-ink-3'}`}>{Math.round(z * 100)}</span>
                      </button>
                    ))}
                  </div>
                  <button aria-label="Agrandir le texte" disabled={stepIdx === steps.length - 1} onClick={() => changeZoom(1)} className={panelBtn}><ZoomIn size={18} style={{ color: BRAND_INK }} aria-hidden /></button>
                </div>

                {!reading && !lecture && !studentLink && (
                  <div className="mt-5">
                    <div className="text-[13px] font-bold text-ink mb-2">Riwaya</div>
                    <div role="group" aria-label="Riwaya" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-sunken">
                      {([['hafs', 'Hafs'], ['warsh', 'Warch']] as const).map(([key, label]) => (
                        <button key={key} type="button" aria-pressed={riwayaPref === key} onClick={() => { if (key !== riwayaPref) { setMeta(null); setRiwaya(key); } }} className={`min-h-[44px] px-2 rounded-lg text-[13px] font-semibold ${riwayaPref === key ? 'bg-surface text-ink dark:bg-line' : 'text-ink-3'}`}>{label}</button>
                      ))}
                    </div>
                    {warsh && <p className="mt-2 text-[12px] text-ink-3">Texte Warch (Nafi‘) : mise en page en flux, sans couleurs de tajwid. Vérification du texte et des droits des polices en cours.</p>}
                  </div>
                )}

                {!warsh && <div className="mt-5">
                  <div className="text-[13px] font-bold text-ink mb-2">Signes d’arrêt</div>
                  <div role="group" aria-label="Signes d’arrêt" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-sunken">
                    {([['1405', '1405 H (défaut)'], ['1441', '1441 H']] as const).map(([key, label]) => (
                      <button
                        key={key} type="button" aria-pressed={waqf === key} onClick={() => setWaqfEdition(key)}
                        className={`min-h-[44px] px-2 rounded-lg text-[13px] font-semibold ${waqf === key ? 'bg-surface text-ink dark:bg-line' : 'text-ink-3'}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-[12px] text-ink-3">
                    {waqf === '1405' ? 'Signes de pause du mushaf 1405 H, avec les couleurs du tajwid.' : 'Signes de pause de l’édition 1441 H, tels que dans la police.'}
                  </p>
                </div>}

                <div className="mt-5">
                  <div className="text-[13px] font-bold text-ink mb-1">Cartouche des sourates</div>
                  <HeaderColorPicker borderTop={false} />
                </div>

                {!studentLink && studentShared.length > 0 && (
                  <div className="mt-5">
                    <div className="text-[13px] font-bold text-ink mb-2">Tracés affichés</div>
                    <div role="group" aria-label="Tracés affichés" className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-sunken">
                      {([['mes', 'Les miens'], ['prof', 'Prof'], ['tout', 'Tout']] as const).map(([key, label]) => (
                        <button key={key} type="button" aria-pressed={authors === key} onClick={() => setAuthors(key)} className={`min-h-[44px] px-2 rounded-lg text-[13px] font-semibold ${authors === key ? 'bg-surface text-ink dark:bg-line' : 'text-ink-3'}`}>{label}</button>
                      ))}
                    </div>
                  </div>
                )}

                {reading && (
                  <button type="button" aria-pressed={hidden} onClick={toggleHidden} className="mt-5 w-full min-h-[44px] px-3 rounded-lg border border-line flex items-center gap-2 text-[14px] font-semibold text-ink">
                    {hidden ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}
                    {hidden ? 'Afficher les versets' : 'Masquer les versets'}
                  </button>
                )}

                {dark && (
                  <div className="mt-5">
                    <div className="text-[13px] font-bold text-ink mb-2">Page en thème sombre</div>
                    <div role="group" aria-label="Page en thème sombre" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-sunken">
                      {([['nuit', 'Nuit', Moon], ['papier', 'Papier', FileText]] as const).map(([key, label, Icon]) => {
                        const on = (key === 'nuit' ? night : !night);
                        return (
                          <button
                            key={key} type="button" aria-pressed={on} disabled={key === 'nuit' && !nightOk} onClick={() => choosePageMode(key)}
                            className={`min-h-[44px] px-3 rounded-lg flex items-center justify-center gap-1.5 text-[13px] font-semibold disabled:opacity-40 ${on ? 'bg-surface text-ink dark:bg-line' : 'text-ink-3'}`}
                          >
                            <Icon size={14} aria-hidden /> {label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-2 text-[12px] text-ink-3">
                      {nightOk ? 'Papier garde la page claire, pour qui préfère le mushaf imprimé.' : 'Mode Nuit indisponible sur ce navigateur : la page reste en papier.'}
                    </p>
                  </div>
                )}

                <div className="mt-5 pt-3 border-t border-line-soft">
                  {lecture ? (
                    <Link href="/programme#lecture" className="min-h-[44px] flex items-center justify-between text-[14px] font-semibold" style={{ color: BRAND_INK }}>
                      <span className="flex items-center gap-2"><BookOpen size={16} aria-hidden /> Programme de lecture</span>
                      <span className="tabular-nums text-ink-3">{lecture.status.todayPages.length - lecture.status.todayPagesLeft.length} / {lecture.status.todayPages.length}</span>
                    </Link>
                  ) : plans[0] ? (
                    <button type="button" onClick={() => { setAa(false); startLecture(plans[0].id); }} className="w-full min-h-[44px] flex items-center justify-between text-[14px] font-semibold" style={{ color: BRAND_INK }}>
                      <span className="flex items-center gap-2"><BookOpen size={16} aria-hidden /> Part du jour</span>
                      <span className="tabular-nums text-ink-3">{(() => { const st = readingStatus(plans[0], todayISO()); return `${st.todayPages.length - st.todayPagesLeft.length} / ${st.todayPages.length}`; })()}</span>
                    </button>
                  ) : (
                    <button type="button" onClick={() => { setAa(false); setPlanSheet(true); }} className="w-full min-h-[44px] flex items-center gap-2 text-[14px] font-semibold" style={{ color: BRAND_INK }}>
                      <BookOpen size={16} aria-hidden /> Créer un programme de lecture
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        <ZoomFrame zoom={zoom} minZoom={minZoom} setZoom={setZoom} gestures={!tool} onSwipe={turn}>
          <div className={`${pageClass} bg-page text-page-ink rounded-2xl border border-page-frame px-1.5 sm:px-4 py-4 select-none`}>
            {page != null && (
              <InkLayer
                page={inkPage ?? page} tool={tool} selectable={!(reading && hidden)}
                hidden={marksHidden || (!studentLink && authors === 'prof')}
                foreign={studentLink ? teacher.foreign : authors === 'mes' ? [] : studentShared}
                sink={studentLink ? teacher.sink : undefined}
              >
                {warsh
                  ? <QuranPageWarsh page={page} onLoaded={setMeta} />
                  : <QuranPage page={page} onLoaded={setMeta} hideText={reading && hidden} night={night} />}
              </InkLayer>
            )}
          </div>
        </ZoomFrame>

        {formerTeacher && !marksHidden && authors !== 'mes' && <p className="mt-2 text-[12px] text-ink-3">Pointillés avec un « P » : annotations d’un prof, dont un ancien prof.</p>}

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

        {lectureBar}
        {reading && page != null && (
          <div className="sticky bottom-[calc(3.5rem+max(0.75rem,env(safe-area-inset-bottom)))] lg:bottom-0 z-30 pt-2 pb-2 bg-canvas">
            <p className="mb-2 text-[13px] text-ink-3">
              Révision · {item!.bundleId
                ? `${bundleTitle(item!)} · ${members.filter((m) => { const [a, b] = pageRange(m); return page >= a && page <= b; }).map((m) => getSurahName(m.surahNumber)).join(' / ') || '—'}`
                : `${getSurahName(item!.surahNumber)} · ${scopeLabel(item!)}`} · {required.filter((n) => seen.includes(n)).length}/{required.length} pages lues
            </p>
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
          <InkFab count={studentLink ? teacher.sink.strokes.length : strokeCount} hidden={!!tool || (!!studentLink && !teacher.ready)} lift={barVisible ? 132 : 0} onOpen={openInk} />
          <InkFab variant="mic" count={unheardAudios?.length ?? 0} hidden={!!tool || (!!studentLink && teacher.gone)} lift={barVisible ? 132 : 0} onOpen={() => setAudioOpen(true)} />
          {tool && <div className={`${pageClass} contents`}><InkToolbar page={inkPage ?? page} tool={tool} setTool={changeTool} sink={studentLink ? teacher.sink : undefined} /></div>}
        </>
      )}

      {page != null && <PageAudioSheet open={audioOpen} page={page} riwaya={riwaya} linkId={studentLink ?? undefined} onClose={() => setAudioOpen(false)} />}
      <BottomSheet open={picker} title="Sourate, juz, page" onClose={() => setPicker(false)}>
        <div className="overflow-y-auto px-5 pb-6 space-y-4">
          <label className="block">
            <span className="block text-[13px] text-ink-3 mb-1">Sourate</span>
            <select
              value={meta?.firstSurah ?? ''}
              onChange={(e) => { const sr = SURAHS.find((x) => x.number === Number(e.target.value)); if (sr) { go(warsh ? warshIdx?.starts[sr.number] ?? sr.pageStart : sr.pageStart); setPicker(false); } }}
              className="w-full min-h-[48px] px-3 rounded-xl border border-line bg-surface text-[15px] font-semibold text-ink"
            >
              <option value="" disabled>Choisir une sourate…</option>
              {SURAHS.map((sr) => <option key={sr.number} value={sr.number}>{sr.number}. {sr.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="block text-[13px] text-ink-3 mb-1">Juz</span>
            <select
              value={meta?.juz ?? ''}
              onChange={(e) => { go(warsh ? warshIdx?.juz[e.target.value] ?? 1 : RUBS[(Number(e.target.value) - 1) * 8].pageStart); setPicker(false); }}
              className="w-full min-h-[48px] px-3 rounded-xl border border-line bg-surface text-[15px] font-semibold text-ink"
            >
              <option value="" disabled>Choisir un juz…</option>
              {Array.from({ length: 30 }, (_, k) => <option key={k + 1} value={k + 1}>Juz {k + 1}</option>)}
            </select>
          </label>
          <form
            onSubmit={(e) => { e.preventDefault(); if (jump.trim()) { go(Number(jump)); setJump(''); setPicker(false); } }}
            className="flex items-end gap-2"
          >
            <label className="block flex-1">
              <span className="block text-[13px] text-ink-3 mb-1">Page (1 à {TOTAL_PAGES})</span>
              <input
                type="number" inputMode="numeric" min={1} max={TOTAL_PAGES} value={jump} onChange={(e) => setJump(e.target.value)} placeholder="Numéro de page"
                className="w-full min-h-[48px] rounded-xl border border-line bg-surface text-ink px-3 text-[15px] font-semibold"
              />
            </label>
            <button type="submit" disabled={!jump.trim()} className="min-h-[48px] px-5 rounded-xl text-on-brand text-[15px] font-bold disabled:opacity-40" style={{ background: BRAND }}>Aller</button>
          </form>
        </div>
      </BottomSheet>

      <ReadingPlanSheet
        open={planSheet}
        plan={null}
        prefill={meta ? { kind: 'juz', ids: [meta.juz] } : null}
        onClose={() => setPlanSheet(false)}
        onDone={(r) => { setPlanSheet(false); if (r.planId) startLecture(r.planId); showToast({ text: r.text }); }}
      />
      <Toast toast={toast} onClose={hideToast} top />
    </AppShell>
  );
}
