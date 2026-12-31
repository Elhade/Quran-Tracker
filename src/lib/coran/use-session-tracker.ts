'use client';
import { useEffect, useRef } from 'react';
import { step, toSession, type Live, type SessionMode } from '@/lib/coran/sessions';
import { useSessionsStore } from '@/store/useSessionsStore';
import type { Riwaya } from '@/lib/quran/riwaya';

const SAVE_EVERY_MS = 10_000;

/** Tracks the reading session of /coran (spec V4 § 5 bis): starts at the first page shown, counts the visible time, ends after 5 min without activity. */
export function useSessionTracker(page: number | null, surah: number | null, mode: SessionMode, riwaya?: Riwaya) {
  const live = useRef<Live | null>(null);
  const savedAt = useRef(0);
  const ctx = useRef({ page, surah, mode, riwaya });
  ctx.current = { page, surah, mode, riwaya };

  useEffect(() => {
    const feed = (force: boolean) => {
      const c = ctx.current;
      if (c.page == null || c.surah == null) return;
      const now = Date.now();
      const r = step(live.current, { at: now, page: c.page, surah: c.surah, mode: c.mode, riwaya: c.riwaya, visible: document.visibilityState === 'visible' });
      live.current = r.live;
      const { upsert } = useSessionsStore.getState();
      if (r.closed) upsert(toSession(r.closed));
      if (r.closed || force || now - savedAt.current >= SAVE_EVERY_MS) { upsert(toSession(r.live)); savedAt.current = now; }
    };
    const gesture = () => feed(false);
    const hide = () => feed(true);
    window.addEventListener('pointerdown', gesture, { passive: true });
    window.addEventListener('keydown', gesture);
    window.addEventListener('scroll', gesture, { passive: true });
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', hide);
    return () => {
      hide();
      window.removeEventListener('pointerdown', gesture);
      window.removeEventListener('keydown', gesture);
      window.removeEventListener('scroll', gesture);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', hide);
    };
  }, []);

  // a page shown is an event of its own
  useEffect(() => {
    if (page == null || surah == null) return;
    const now = Date.now();
    const r = step(live.current, { at: now, page, surah, mode, riwaya, visible: document.visibilityState === 'visible' });
    live.current = r.live;
    const { upsert } = useSessionsStore.getState();
    if (r.closed) upsert(toSession(r.closed));
    upsert(toSession(r.live));
    savedAt.current = now;
  }, [page, surah, mode, riwaya]);
}
