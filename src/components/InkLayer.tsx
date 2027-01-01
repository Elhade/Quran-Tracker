'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMarksStore, markColor, type MarkColor, type Stroke } from '@/store/useMarksStore';
import { useInkPrefs } from '@/store/useInkPrefs';
import { todayISO } from '@/lib/revision/schedule';
import { rectDistance, strokeWords, type WordRect } from '@/lib/coran/stroke-words';
import { pieces, recognize, SHAPES, type Piece } from '@/lib/coran/recognize';
import NoteSheet from './NoteSheet';
import { useNotesStore } from '@/store/useNotesStore';
import { notesOf } from '@/lib/coran/notes';
import { Volume2 } from 'lucide-react';
import AnnotateBubble from './AnnotateBubble';

export type Tool = MarkColor | 'gomme';

/** Annotation of someone else (teacher on the student's book, or the student's shared copy), drawn apart: dotted + « P » badge for a teacher. */
export type Foreign = Stroke & { role: 'eleve' | 'prof' };
/** Where this layer writes when it is not the user's own book (teacher view of a student's page). */
export interface Sink { strokes: Stroke[]; add: (s: Stroke) => void; remove: (ids: string[]) => void }

const ERASE_RADIUS = 14; // screen px
const LONG_PRESS_MS = 450;
const MOVE_TOLERANCE = 8; // px
const path = (p: number[]) => p.reduce((d, v, i) => d + (i % 2 ? ` ${v}` : `${i ? ' L' : 'M'}${v}`), '') + (p.length === 2 ? ' l0.1 0' : '');

/** Distance from (x, y) to the polyline. */
function distance(p: number[], x: number, y: number): number {
  if (p.length < 2) return Infinity;
  let best = Math.hypot(p[0] - x, p[1] - y);
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, ay, dx, dy] = [p[i], p[i + 1], p[i + 2] - p[i], p[i + 3] - p[i + 1]];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
  }
  return best;
}

/** Surah of a word id « surah:verse:position ». */
const surahOfWord = (id: string) => Number(id.split(':')[0]);

/** Surah under the middle of a stroke: that of the closest word or title of the page. */
function surahAt(page: HTMLElement, points: number[]): number | undefined {
  const box = page.getBoundingClientRect();
  const middle = (odd: number) => {
    const v = points.filter((_, i) => i % 2 === odd);
    return ((Math.min(...v) + Math.max(...v)) / 2) * (box.width / 1000);
  };
  const x = box.left + middle(0), y = box.top + middle(1);
  let best: { dy: number; dx: number; surah: number } | undefined;
  page.querySelectorAll<HTMLElement>('[data-surah]').forEach((el) => {
    const r = el.getBoundingClientRect();
    const dy = Math.max(r.top - y, 0, y - r.bottom), dx = Math.max(r.left - x, 0, x - r.right);
    // the line first, then the position along it
    if (!best || dy < best.dy || (dy === best.dy && dx < best.dx)) best = { dy, dx, surah: Number(el.dataset.surah) };
  });
  return best?.surah;
}

/** Rectangles of the words of the page, in thousandths of the page width. */
function measure(page: HTMLElement): WordRect[] {
  const box = page.getBoundingClientRect();
  if (!box.width) return [];
  const k = 1000 / box.width;
  return Array.from(page.querySelectorAll<HTMLElement>('[data-w]')).map((el) => {
    const r = el.getBoundingClientRect();
    return { id: el.dataset.w!, left: (r.left - box.left) * k, top: (r.top - box.top) * k, width: r.width * k, height: r.height * k };
  });
}

const isAnnotation = (s: Stroke) => !!s.words?.length && !!s.shape && s.shape !== 'trait' && SHAPES.includes(s.shape);

/** Drawing and annotation surface laid over a mushaf page. With a tool: draw (recognised into clean shapes on the words). Without: long press on a word to select and annotate. */
export default function InkLayer({ page, tool, hidden, selectable = true, foreign = [], sink, children }: { page: number; tool: Tool | null; hidden: boolean; selectable?: boolean; foreign?: Foreign[]; sink?: Sink; children: React.ReactNode }) {
  const stored = useMarksStore((s) => s.marks[page]);
  const strokes = sink ? sink.strokes : stored;
  const add = (_p: number, s: Stroke) => (sink ? sink.add(s) : useMarksStore.getState().add(page, s));
  const remove = (_p: number, ids: string[]) => (sink ? sink.remove(ids) : useMarksStore.getState().remove(page, ids));
  const prefs = useInkPrefs();
  const wrap = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(1000);
  const [rects, setRects] = useState<WordRect[]>([]);
  const [live, setLive] = useState<number[] | null>(null);
  const [sel, setSel] = useState<{ a: number; b: number; done: boolean } | null>(null);
  const points = useRef<number[] | null>(null);
  const pointer = useRef<number | null>(null);
  const penSeen = useRef(false); // once a stylus is used, a resting palm must not draw
  const press = useRef<{ x: number; y: number; id: number; timer: number; idx: number } | null>(null);
  const [noteWord, setNoteWord] = useState<string | null>(null);
  const notes = useNotesStore((s) => notesOf(s.notes, undefined, page));
  const rectMap = useMemo(() => new Map(rects.map((r) => [r.id, r])), [rects]);

  const remeasure = useCallback(() => { if (wrap.current) setRects(measure(wrap.current)); }, []);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let raf = 0;
    const queue = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { setHeight(el.clientWidth ? (el.clientHeight / el.clientWidth) * 1000 : 1000); remeasure(); }); };
    const ro = new ResizeObserver(queue);
    ro.observe(el);
    const mo = new MutationObserver(queue);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    document.fonts?.addEventListener?.('loadingdone', queue);
    queue();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); document.fonts?.removeEventListener?.('loadingdone', queue); };
  }, [remeasure]);

  // one-off anchoring of old free strokes to words, once the page text is laid out (idempotent, the points are kept)
  useEffect(() => {
    if (sink || !rects.length || !strokes?.some((m) => !m.words)) return;
    const found: Record<string, string[]> = {};
    strokes.filter((m) => !m.words).forEach((m) => { found[m.id] = strokeWords(m.points, rects); });
    useMarksStore.getState().setWords(page, found);
  }, [page, strokes, rects, sink]);

  useEffect(() => { points.current = null; pointer.current = null; setLive(null); setSel(null); }, [page, tool]);

  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const box = wrap.current!.getBoundingClientRect();
    const k = 1000 / box.width;
    return [Math.round((e.clientX - box.left) * k * 10) / 10, Math.round((e.clientY - box.top) * k * 10) / 10];
  };
  const px = () => 1000 / (wrap.current?.clientWidth || 1000);

  const erase = (x: number, y: number) => {
    const radius = ERASE_RADIUS * px();
    const hit = (strokes ?? []).filter((s) =>
      isAnnotation(s) ? s.words!.some((w) => { const r = rectMap.get(w); return r && rectDistance(r, x, y) <= radius; }) : distance(s.points, x, y) <= radius).map((s) => s.id);
    if (hit.length) remove(page, hit);
  };

  const commit = (color: MarkColor, shape: NonNullable<Stroke['shape']>, words: string[]) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    add(page, { id, color, points: [], date: todayISO(), surah: surahOfWord(words[0]), words, shape });
    return id;
  };
  // « Annoter » bubble: the colour applies the mark and the bubble stays open; the note is enabled only once a mark is on the words
  const [applied, setApplied] = useState<{ id: string; color: MarkColor } | null>(null);
  const applyMark = (color: MarkColor, shape: NonNullable<Stroke['shape']>) => {
    if (applied) remove(page, [applied.id]);
    setApplied({ id: commit(color, shape, selIds), color });
  };
  const closeBubble = () => { setSel(null); setApplied(null); };
  // changing the form after a colour was chosen redraws the same mark in the new form
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (applied && sel?.done) applyMark(applied.color, prefs.shape); }, [prefs.shape]);

  // ---- drawing (a tool is active) ----
  const down = (e: React.PointerEvent) => {
    if (!tool) return;
    if (e.pointerType === 'pen') penSeen.current = true;
    else if (e.pointerType === 'touch' && penSeen.current) return;
    if (pointer.current !== null) return;
    pointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = at(e);
    points.current = [x, y];
    if (tool === 'gomme') erase(x, y); else setLive([x, y]);
  };
  const move = (e: React.PointerEvent) => {
    if (!tool || e.pointerId !== pointer.current || !points.current) return;
    // every sample the stylus produced since the last event, not just the last one: smoother and more exact lines
    const evs = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? [];
    const samples = evs.length ? evs : [e];
    for (const ev of samples) {
      const [x, y] = at(ev);
      if (tool === 'gomme') erase(x, y);
      else points.current.push(x, y);
    }
    if (tool !== 'gomme') setLive([...points.current]);
  };
  const up = (e: React.PointerEvent) => {
    if (e.pointerId !== pointer.current) return;
    const p = points.current;
    pointer.current = null;
    points.current = null;
    setLive(null);
    if (!p || !tool || tool === 'gomme' || e.type === 'pointercancel') return;
    const r = prefs.straighten ? recognize(p, rects, prefs.shape, px()) : null;
    if (r) {
      commit(tool, r.shape, r.words);
    } else {
      add(page, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, color: tool, points: p, date: todayISO(), surah: surahAt(wrap.current!, p) });
    }
  };

  // ---- long press on a word (no tool): select one or several words, then annotate ----
  const wordIndexAt = (x: number, y: number): number => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-w]');
    return el ? rects.findIndex((r) => r.id === el.dataset.w) : -1;
  };
  const cancelPress = () => { if (press.current) window.clearTimeout(press.current.timer); press.current = null; };
  const wrapDown = (e: React.PointerEvent) => {
    if (tool || !selectable || !prefs.longPress || sel?.done) return;
    const idx = wordIndexAt(e.clientX, e.clientY);
    if (idx < 0) return;
    cancelPress();
    const timer = window.setTimeout(() => { navigator.vibrate?.(10); setSel({ a: idx, b: idx, done: false }); }, LONG_PRESS_MS);
    press.current = { x: e.clientX, y: e.clientY, id: e.pointerId, timer, idx };
  };
  const wrapMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p || e.pointerId !== p.id) return;
    if (sel && !sel.done) {
      const i = wordIndexAt(e.clientX, e.clientY);
      if (i >= 0 && i !== sel.b) setSel({ ...sel, b: i });
    } else if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > MOVE_TOLERANCE) cancelPress();
  };
  const wrapUp = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p || e.pointerId !== p.id) return;
    cancelPress();
    if (sel && !sel.done) setSel({ ...sel, done: true });
  };
  // while a selection is being dragged the page must not scroll
  useEffect(() => {
    if (!sel || sel.done) return;
    const stop = (ev: TouchEvent) => ev.preventDefault();
    document.addEventListener('touchmove', stop, { passive: false });
    return () => document.removeEventListener('touchmove', stop);
  }, [sel]);
  useEffect(() => {
    if (sel) document.body.dataset.selecting = '1'; else delete document.body.dataset.selecting;
    return () => { delete document.body.dataset.selecting; };
  }, [sel]);
  useEffect(() => () => cancelPress(), []);

  const selIds = sel ? rects.slice(Math.min(sel.a, sel.b), Math.max(sel.a, sel.b) + 1).map((r) => r.id) : [];
  const selPieces = sel ? pieces('surligne', selIds, rectMap) : [];
  // preview: the words the stroke being drawn touches are highlighted before the finger is lifted
  const liveWords = prefs.livePreview && live && tool && tool !== 'gomme' && live.length > 3
    ? (prefs.straighten ? recognize(live, rects, prefs.shape, px())?.words ?? [] : strokeWords(live, rects)) : [];
  const livePieces = liveWords.length ? pieces('surligne', liveWords, rectMap) : [];
  const selBox = (() => {
    if (!sel?.done || !wrap.current || !selPieces.length) return null;
    const b = wrap.current.getBoundingClientRect(), k = b.width / 1000;
    return {
      top: b.top + Math.min(...selPieces.map((q) => q.y)) * k, bottom: b.top + Math.max(...selPieces.map((q) => q.y + q.h)) * k,
      left: b.left + Math.min(...selPieces.map((q) => q.x)) * k, right: b.left + Math.max(...selPieces.map((q) => q.x + q.w)) * k,
    };
  })();

  const free = (p: number[], color: string, key: string) => (
    <path key={key} d={path(p)} fill="none" style={{ stroke: color }} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" opacity={0.8} />
  );
  const shapeEl = (s: Stroke, q: Piece, i: number) => {
    const key = `${s.id}-${i}`, color = markColor(s.color);
    const pad = 6;
    switch (s.shape) {
      case 'rond': return <ellipse key={key} cx={q.x + q.w / 2} cy={q.y + q.h / 2} rx={q.w / 2 + pad} ry={q.h * 0.5} fill="none" style={{ stroke: color }} strokeWidth={4} opacity={0.85} />;
      case 'carre': return <rect key={key} x={q.x - pad} y={q.y + q.h * 0.08} width={q.w + 2 * pad} height={q.h * 0.84} rx={10} fill="none" style={{ stroke: color }} strokeWidth={4} opacity={0.85} />;
      case 'souligne': return <line key={key} x1={q.x} x2={q.x + q.w} y1={q.y + q.h * 0.86} y2={q.y + q.h * 0.86} style={{ stroke: color }} strokeWidth={5} strokeLinecap="round" opacity={0.9} />;
      default: return <rect key={key} x={q.x - 2} y={q.y + q.h * 0.12} width={q.w + 4} height={q.h * 0.76} rx={6} style={{ fill: color, mixBlendMode: 'var(--qt-mk-blend)' as never }} opacity={0.4} />;
    }
  };

  const badge = (x: number, y: number, color: MarkColor) => (
    <g>
      <circle cx={x} cy={y} r={13} style={{ fill: markColor(color) }} />
      <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={15} fontWeight={700} style={{ fill: 'rgb(var(--qt-on-brand))' }}>P</text>
    </g>
  );
  // a teacher's annotation is dotted and signed « P » on both sides: on the student's page and in the teacher's view
  const draw = (s: Stroke, teacher: boolean) => {
    if (!isAnnotation(s)) {
      if (!s.points.length) return null;
      if (!teacher) return free(s.points, markColor(s.color), s.id);
      return <g key={s.id}><g strokeDasharray="10 7">{free(s.points, markColor(s.color), s.id)}</g>{badge(s.points[0], s.points[1], s.color)}</g>;
    }
    return pieces(s.shape!, s.words!, rectMap).map((q, i) => (!teacher ? shapeEl(s, q, i) : (
      <g key={`${s.id}-${i}`} strokeDasharray="10 7">
        {shapeEl(s, q, i)}
        {/* a highlight is a fill: its outline carries the dots */}
        {s.shape === 'surligne' && <rect x={q.x - 2} y={q.y + q.h * 0.12} width={q.w + 4} height={q.h * 0.76} rx={6} fill="none" style={{ stroke: markColor(s.color) }} strokeWidth={3} />}
        {i === 0 && badge(q.x, q.y + 8, s.color)}
      </g>
    )));
  };

  return (
    <div
      ref={wrap} className="relative"
      onPointerDown={wrapDown} onPointerMove={wrapMove} onPointerUp={wrapUp} onPointerCancel={wrapUp}
      onContextMenu={(e) => { if (selectable && !tool) e.preventDefault(); }}
      style={selectable && !tool ? { WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' } : undefined}
    >
      {children}
      <svg
        viewBox={`0 0 1000 ${height}`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute inset-0 w-full h-full"
        // without a tool the page scrolls and verses can be tapped as usual
        style={tool ? { touchAction: 'none', cursor: 'crosshair' } : { pointerEvents: 'none' }}
        aria-hidden
      >
        {/* in the teacher's view (sink) the layer's own strokes are the teacher's */}
        {!hidden && strokes?.map((x) => draw(x, !!sink))}
        {!hidden && foreign.map((x) => draw(x, x.role === 'prof'))}
        {live && tool && tool !== 'gomme' && free(live, markColor(tool), 'live')}
        {livePieces.map((q, i) => <rect key={`lv${i}`} x={q.x - 2} y={q.y + q.h * 0.1} width={q.w + 4} height={q.h * 0.8} rx={6} style={{ fill: 'rgb(var(--qt-mk-bleu))' }} opacity={0.22} />)}
        {selPieces.map((q, i) => <rect key={`sel${i}`} x={q.x - 2} y={q.y + q.h * 0.1} width={q.w + 4} height={q.h * 0.8} rx={6} style={{ fill: 'rgb(var(--qt-mk-bleu))' }} opacity={0.28} />)}
      </svg>
      {selBox && sel?.done && (
        <AnnotateBubble
          box={selBox}
          onClose={closeBubble}
          current={applied?.color}
          canNote={!!applied || selIds.some((w) => strokes?.some((s) => s.words?.includes(w)))}
          onNote={() => { setNoteWord(selIds[0]); closeBubble(); }}
          onColor={(c) => applyMark(c, prefs.shape)}
          onRemove={() => {
            const ids = new Set(selIds);
            const gone = (strokes ?? []).filter((s) => s.words?.some((w) => ids.has(w))).map((s) => s.id);
            if (gone.length) remove(page, gone);
            closeBubble();
          }}
        />
      )}
      {/* a dot on every noted word; a tap opens its note */}
      {!hidden && !tool && notes.map((n) => {
        const r = rectMap.get(n.word);
        if (!r || !wrap.current) return null;
        const w = 1000;
        return (
          <button key={n.id} onClick={() => setNoteWord(n.word)} aria-label="Ouvrir la note du mot"
            className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center"
            style={{ left: `${((r.left + r.width / 2) / w) * 100}%`, top: `${(r.top / (height || 1000)) * 100}%` }}>
            <span className="w-[18px] h-[18px] rounded-full bg-brand text-on-brand flex items-center justify-center" style={{ boxShadow: '0 0 0 2px rgb(var(--qt-page))' }}><Volume2 size={11} aria-hidden /></span>
          </button>
        );
      })}
      <NoteSheet page={page} word={noteWord} onClose={() => setNoteWord(null)} />
    </div>
  );
}
