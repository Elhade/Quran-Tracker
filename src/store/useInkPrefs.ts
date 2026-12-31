'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_FREE, DEFAULT_MODE, DEFAULT_USAGE, type InkMode, type InkUsage, type UsageMap } from '@/lib/coran/ink-usage';
import { DEFAULT_SHAPE, type Shape } from '@/lib/coran/recognize';
import type { MarkColor } from './useMarksStore';

interface InkPrefs {
  mode: InkMode;
  usage: UsageMap;
  /** the five colours of the free mode */
  free: MarkColor[];
  /** usage mode: does a tajwid mark count as a fault? */
  tajwidCounts: boolean;
  /** long press (450 ms) on a word opens the annotation bubble */
  longPress: boolean;
  /** highlight the words a stroke touches while it is being drawn */
  livePreview: boolean;
  /** colour of the surah banner above the basmala; null = the page's own gold */
  headerColor: MarkColor | null;
  /** form given to straight strokes and scribbles (loops are always round or square) */
  shape: Shape;
  /** replace a recognised stroke by a clean annotation; off = the raw stroke is kept */
  straighten: boolean;
  setShape: (s: Shape) => void;
  setStraighten: (v: boolean) => void;
  setMode: (m: InkMode) => void;
  setFreeColor: (slot: number, c: MarkColor) => void;
  setTajwidCounts: (v: boolean) => void;
  setLongPress: (v: boolean) => void;
  setLivePreview: (v: boolean) => void;
  setHeaderColor: (c: MarkColor | null) => void;
  setUsageColor: (u: InkUsage, c: MarkColor) => void;
}

/** Ink mode and the colour of each use (key `qt:ink-mode`, in the cloud snapshot). Changing mode never touches the strokes. */
export const useInkPrefs = create<InkPrefs>()(
  persist(
    (set) => ({
      mode: DEFAULT_MODE,
      usage: DEFAULT_USAGE,
      free: DEFAULT_FREE,
      tajwidCounts: false,
      longPress: true,
      livePreview: true,
      headerColor: null,
      shape: DEFAULT_SHAPE,
      straighten: true,
      setShape: (shape) => set({ shape }),
      setStraighten: (straighten) => set({ straighten }),
      setMode: (mode) => set({ mode }),
      setFreeColor: (slot, c) => set((s) => ({ free: s.free.map((x, i) => (i === slot ? c : x)) })),
      setTajwidCounts: (tajwidCounts) => set({ tajwidCounts }),
      setLongPress: (longPress) => set({ longPress }),
      setLivePreview: (livePreview) => set({ livePreview }),
      setHeaderColor: (headerColor) => set({ headerColor }),
      setUsageColor: (u, c) => set((s) => ({ usage: { ...s.usage, [u]: c } })),
    }),
    { name: 'qt:ink-mode', version: 1 }
  )
);
