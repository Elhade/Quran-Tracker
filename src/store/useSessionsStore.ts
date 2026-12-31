'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ReadingSession } from '@/lib/coran/sessions';

interface SessionsState {
  sessions: ReadingSession[];
  /** insert or update (same id) */
  upsert: (s: ReadingSession) => void;
}

/** Reading sessions (key `qt:sessions`, in the cloud snapshot, never shared). */
export const useSessionsStore = create<SessionsState>()(
  persist(
    (set) => ({
      sessions: [],
      upsert: (s) => set((st) => ({ sessions: st.sessions.some((x) => x.id === s.id) ? st.sessions.map((x) => (x.id === s.id ? s : x)) : [...st.sessions, s] })),
    }),
    { name: 'qt:sessions', version: 1 }
  )
);
