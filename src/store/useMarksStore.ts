'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Riwaya } from '@/lib/quran/riwaya';
import { SURAHS } from '@/data/quran/surahs';
import { queueRemoved } from '@/lib/coran/removed-queue';

/** The 32 colours of the palette (spec V4 § 3.1): 8 hues in vif / foncé / clair, then 8 neutrals and earthy tones. Old strokes keep their key (rouge … jaune = the vif shade). */
export type MarkColor =
  | 'rouge' | 'orange' | 'jaune' | 'vert' | 'turquoise' | 'bleu' | 'violet' | 'rose' | 'rouge-fonce' | 'orange-fonce' | 'jaune-fonce' | 'vert-fonce' | 'turquoise-fonce' | 'bleu-fonce' | 'violet-fonce' | 'rose-fonce' | 'rouge-clair' | 'orange-clair' | 'jaune-clair' | 'vert-clair' | 'turquoise-clair' | 'bleu-clair' | 'violet-clair' | 'rose-clair' | 'noir' | 'anthracite' | 'gris' | 'gris-clair' | 'brun' | 'sable' | 'olive' | 'lime';
/** No imposed meaning: each user decides what a colour stands for. The shade itself is a theme token (--qt-mk-<key>), set by the page it is drawn on. */
export const MARK_COLORS: { key: MarkColor; label: string }[] = [
  { key: 'rouge', label: 'Rouge vif' },
  { key: 'orange', label: 'Orange vif' },
  { key: 'jaune', label: 'Jaune vif' },
  { key: 'vert', label: 'Vert vif' },
  { key: 'turquoise', label: 'Turquoise vif' },
  { key: 'bleu', label: 'Bleu vif' },
  { key: 'violet', label: 'Violet vif' },
  { key: 'rose', label: 'Rose vif' },
  { key: 'rouge-fonce', label: 'Rouge foncé' },
  { key: 'orange-fonce', label: 'Orange foncé' },
  { key: 'jaune-fonce', label: 'Jaune foncé' },
  { key: 'vert-fonce', label: 'Vert foncé' },
  { key: 'turquoise-fonce', label: 'Turquoise foncé' },
  { key: 'bleu-fonce', label: 'Bleu foncé' },
  { key: 'violet-fonce', label: 'Violet foncé' },
  { key: 'rose-fonce', label: 'Rose foncé' },
  { key: 'rouge-clair', label: 'Rouge clair' },
  { key: 'orange-clair', label: 'Orange clair' },
  { key: 'jaune-clair', label: 'Jaune clair' },
  { key: 'vert-clair', label: 'Vert clair' },
  { key: 'turquoise-clair', label: 'Turquoise clair' },
  { key: 'bleu-clair', label: 'Bleu clair' },
  { key: 'violet-clair', label: 'Violet clair' },
  { key: 'rose-clair', label: 'Rose clair' },
  { key: 'noir', label: 'Noir' },
  { key: 'anthracite', label: 'Anthracite' },
  { key: 'gris', label: 'Gris' },
  { key: 'gris-clair', label: 'Gris clair' },
  { key: 'brun', label: 'Brun' },
  { key: 'sable', label: 'Sable' },
  { key: 'olive', label: 'Olive' },
  { key: 'lime', label: 'Lime' },
];

/** Colour keys of the palette in display order (8 per row). */
export const MARK_KEYS: MarkColor[] = MARK_COLORS.map((c) => c.key);
export const markLabel = (key: MarkColor) => MARK_COLORS.find((c) => c.key === key)?.label ?? key;

/** CSS colour of an ink, for the page (or the panel) it appears on. */
export const markColor = (key: MarkColor) => `rgb(var(--qt-mk-${key}))`;

/** One hand-drawn stroke on a mushaf page. */
export interface Stroke {
  id: string;
  color: MarkColor;
  /** x1,y1,x2,y2… in thousandths of the page width, so the stroke follows the page at any size */
  points: number[];
  date: string;
  /** surah it was drawn on (absent on the first strokes saved: they count for every surah of their page) */
  surah?: number;
  /** words the stroke touches (« surah:verse:position »), set when the page is opened (spec V4 § 3.2). The points are never deleted: a stroke with no word stays a free stroke. */
  words?: string[];
  /** absent = hafs */
  riwaya?: Riwaya;
  /** form of an annotation drawn on its words (rond, carré, souligné, surligné); absent or `trait` = free hand stroke drawn with `points` */
  shape?: 'rond' | 'carre' | 'souligne' | 'surligne' | 'trait';
}

interface MarksState {
  marks: Record<number, Stroke[]>;
  add: (page: number, stroke: Stroke) => void;
  /** Record the words of strokes (idempotent: strokes already anchored are left alone). */
  setWords: (page: number, words: Record<string, string[]>) => void;
  remove: (page: number, ids: string[]) => void;
  /** Erase every stroke of these pages. */
  clear: (pages: number[]) => void;
}

export const useMarksStore = create<MarksState>()(
  persist(
    (set) => ({
      marks: {},
      add: (page, stroke) => set((s) => ({ marks: { ...s.marks, [page]: [...(s.marks[page] ?? []), stroke] } })),
      setWords: (page, words) =>
        set((s) => {
          const list = s.marks[page];
          if (!list?.some((m) => !m.words && words[m.id])) return s;
          return { marks: { ...s.marks, [page]: list.map((m) => (!m.words && words[m.id] ? { ...m, words: words[m.id] } : m)) } };
        }),
      remove: (page, ids) =>
        set((s) => {
          queueRemoved((s.marks[page] ?? []).filter((m) => ids.includes(m.id)).map((m) => m.id));
          const left = (s.marks[page] ?? []).filter((m) => !ids.includes(m.id));
          const marks = { ...s.marks, [page]: left };
          if (!left.length) delete marks[page];
          return { marks };
        }),
      clear: (pages) =>
        set((s) => {
          const marks = { ...s.marks };
          queueRemoved(pages.flatMap((p) => (s.marks[p] ?? []).map((m) => m.id)));
          pages.forEach((p) => delete marks[p]);
          return { marks };
        }),
    }),
    {
      name: 'qt:marks',
      version: 2,
      // v1 → v2: nothing to rewrite, `riwaya` absent = hafs and `words` absent = not anchored yet
      migrate: (state) => state as MarksState,
    }
  )
);

/** Strokes of a surah, page by page. */
export function marksOfSurah(marks: Record<number, Stroke[]>, surah: number) {
  const s = SURAHS.find((x) => x.number === surah);
  const pages = Object.keys(marks).map(Number).sort((a, b) => a - b).flatMap((page) => {
    if (!s || page < s.pageStart || page > s.pageEnd) return [];
    const ids = marks[page].filter((m) => (m.surah ?? surah) === surah).map((m) => m.id);
    return ids.length ? [{ page, ids }] : [];
  });
  return { pages, count: pages.reduce((n, p) => n + p.ids.length, 0) };
}
