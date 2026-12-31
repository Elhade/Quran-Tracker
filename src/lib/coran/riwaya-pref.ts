'use client';
import { useSyncExternalStore } from 'react';
import { DEFAULT_RIWAYA, RIWAYA_KEY, parseRiwaya, type Riwaya } from '@/lib/quran/riwaya';

/** Chosen riwaya (key `qt:riwaya`). Warsh stays unavailable until the legal gate of spec § 9.1 is passed. */
const listeners = new Set<() => void>();
const read = (): Riwaya => { try { return parseRiwaya(localStorage.getItem(RIWAYA_KEY)); } catch { return DEFAULT_RIWAYA; } };

export function setRiwaya(r: Riwaya) {
  try { localStorage.setItem(RIWAYA_KEY, r); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  const onStorage = (ev: StorageEvent) => { if (ev.key === RIWAYA_KEY) cb(); };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(cb); window.removeEventListener('storage', onStorage); };
};

export const useRiwaya = (): Riwaya => useSyncExternalStore(subscribe, read, () => DEFAULT_RIWAYA);
