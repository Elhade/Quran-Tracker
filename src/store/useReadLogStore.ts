'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * date (ISO) → mushaf page → mark that the page was read that day.
 * The value is never read: records saved before the ratings were dropped hold a rating string
 * ("difficile" / "ok" / "facile"), new ones hold 1. Both shapes load as they are, so older local data
 * and older cloud snapshots keep working.
 */
export type ReadLog = Record<string, Record<number, string | number>>;

interface ReadLogState {
  /** pages read in the reader, by day */
  log: ReadLog;
  record: (date: string, page: number) => void;
}

export const useReadLogStore = create<ReadLogState>()(
  persist(
    (set) => ({
      log: {},
      record: (date, page) =>
        set((s) => (s.log[date]?.[page] !== undefined ? s : { log: { ...s.log, [date]: { ...(s.log[date] ?? {}), [page]: 1 } } })),
    }),
    { name: 'qt:read-log', version: 1 }
  )
);
