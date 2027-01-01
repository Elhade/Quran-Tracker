// Strokes erased on this device, kept until the copies shared with a teacher are erased too (works offline and from any screen).
export const REMOVED_KEY = 'qt:shared-removed';
export const REMOVED_EVENT = 'qt:strokes-removed';
const MAX = 2000;

const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(REMOVED_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (ids: string[]) => { try { localStorage.setItem(REMOVED_KEY, JSON.stringify(ids.slice(-MAX))); } catch { /* private mode */ } };

export function queueRemoved(ids: string[]) {
  if (!ids.length || typeof window === 'undefined') return;
  write([...read(), ...ids]);
  window.dispatchEvent(new Event(REMOVED_EVENT));
}
export const pendingRemoved = () => read();
export const doneRemoved = (ids: string[]) => { const done = new Set(ids); write(read().filter((id) => !done.has(id))); };
