'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_MODE, DEFAULT_USAGE, type InkMode, type InkUsage, type UsageMap } from '@/lib/coran/ink-usage';
import type { MarkColor } from './useMarksStore';

interface InkPrefs {
  mode: InkMode;
  usage: UsageMap;
  setMode: (m: InkMode) => void;
  setUsageColor: (u: InkUsage, c: MarkColor) => void;
}

/** Ink mode and the colour of each use (key `qt:ink-mode`, in the cloud snapshot). Changing mode never touches the strokes. */
export const useInkPrefs = create<InkPrefs>()(
  persist(
    (set) => ({
      mode: DEFAULT_MODE,
      usage: DEFAULT_USAGE,
      setMode: (mode) => set({ mode }),
      setUsageColor: (u, c) => set((s) => ({ usage: { ...s.usage, [u]: c } })),
    }),
    { name: 'qt:ink-mode', version: 1 }
  )
);
