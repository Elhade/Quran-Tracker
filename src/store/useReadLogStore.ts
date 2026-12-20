'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Rating, ReadLog } from '@/lib/revision/stats';

interface ReadLogState {
  /** every page rating given in the reader, by day: powers "difficult pages" in /progression */
  log: ReadLog;
  record: (date: string, page: number, rating: Rating) => void;
}

export const useReadLogStore = create<ReadLogState>()(
  persist(
    (set) => ({
      log: {},
      record: (date, page, rating) =>
        set((s) => ({ log: { ...s.log, [date]: { ...(s.log[date] ?? {}), [page]: rating } } })),
    }),
    { name: 'qt:read-log', version: 1 }
  )
);
