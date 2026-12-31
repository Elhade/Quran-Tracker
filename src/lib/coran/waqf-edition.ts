'use client';
import { useSyncExternalStore } from 'react';

/** Edition of the pause signs (spec V4 § 4.7): the 1405 H signs (default) or those of the 1441 H fonts as they come. */
export type WaqfEdition = '1405' | '1441';
export const WAQF_KEY = 'qt:waqf-edition';
export const DEFAULT_WAQF: WaqfEdition = '1405';

export const parseWaqf = (raw: string | null): WaqfEdition => (raw === '1441' ? '1441' : DEFAULT_WAQF);

const listeners = new Set<() => void>();
const read = (): WaqfEdition => { try { return parseWaqf(localStorage.getItem(WAQF_KEY)); } catch { return DEFAULT_WAQF; } };

export function setWaqfEdition(e: WaqfEdition) {
  try { localStorage.setItem(WAQF_KEY, e); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  const onStorage = (ev: StorageEvent) => { if (ev.key === WAQF_KEY) cb(); };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(cb); window.removeEventListener('storage', onStorage); };
};

export const useWaqfEdition = (): WaqfEdition => useSyncExternalStore(subscribe, read, () => DEFAULT_WAQF);
