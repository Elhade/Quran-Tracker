'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_MODE, DEFAULT_USAGE, type InkMode, type InkUsage, type UsageMap } from '@/lib/coran/ink-usage';
import { DEFAULT_SHAPE, type Shape } from '@/lib/coran/recognize';
import type { MarkColor } from './useMarksStore';

interface InkPrefs {
  mode: InkMode;
  usage: UsageMap;
  /** form given to straight strokes and scribbles (loops are always round or square) */
  shape: Shape;
  /** replace a recognised stroke by a clean annotation; off = the raw stroke is kept */
  straighten: boolean;
  setShape: (s: Shape) => void;
  setStraighten: (v: boolean) => void;
  setMode: (m: InkMode) => void;
  setUsageColor: (u: InkUsage, c: MarkColor) => void;
}

/** Ink mode and the colour of each use (key `qt:ink-mode`, in the cloud snapshot). Changing mode never touches the strokes. */
export const useInkPrefs = create<InkPrefs>()(
  persist(
    (set) => ({
      mode: DEFAULT_MODE,
      usage: DEFAULT_USAGE,
      shape: DEFAULT_SHAPE,
      straighten: true,
      setShape: (shape) => set({ shape }),
      setStraighten: (straighten) => set({ straighten }),
      setMode: (mode) => set({ mode }),
      setUsageColor: (u, c) => set((s) => ({ usage: { ...s.usage, [u]: c } })),
    }),
    { name: 'qt:ink-mode', version: 1 }
  )
);
