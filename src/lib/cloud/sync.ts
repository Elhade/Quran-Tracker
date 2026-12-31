'use client';
import { supabase } from '@/lib/supabase';
import { useRevisionStore } from '@/store/useRevisionStore';
import { useReadLogStore } from '@/store/useReadLogStore';
import { useMarksStore } from '@/store/useMarksStore';
import { useBookmarksStore } from '@/store/useBookmarksStore';
import { useSessionsStore } from '@/store/useSessionsStore';
import { useNotesStore } from '@/store/useNotesStore';
import { useReadingStore } from '@/store/useReadingStore';
import { useAuthStore } from '@/store/useAuthStore';

/** Other localStorage keys saved along with the revision store. */
const EXTRA_KEYS = ['qt:read-session', 'qt:coran-zoom-v4', 'qt:coran-last-page', 'qt:coran-hide', 'qt:waqf-edition', 'qt:riwaya', 'qt:ink-mode'];
const META_KEY = 'qt:sync-meta'; // { userId, at } — last time local and cloud were identical
const PUSH_DELAY = 1500;

interface Snapshot {
  v: 1;
  items: unknown[];
  levelDays: unknown;
  plan: unknown;
  readLog?: unknown;
  marks?: unknown;
  reading?: unknown;
  bookmarks?: unknown;
  favorites?: unknown;
  sessions?: unknown;
  notes?: unknown;
  extras: Record<string, string>;
}
interface Meta { userId: string; at: string }

const readMeta = (): Meta | null => { try { return JSON.parse(localStorage.getItem(META_KEY) || 'null'); } catch { return null; } };
const writeMeta = (m: Meta) => localStorage.setItem(META_KEY, JSON.stringify(m));

function snapshot(): Snapshot {
  const { items, levelDays, plan } = useRevisionStore.getState();
  const extras: Record<string, string> = {};
  EXTRA_KEYS.forEach((k) => { const v = localStorage.getItem(k); if (v !== null) extras[k] = v; });
  return { v: 1, items, levelDays, plan, readLog: useReadLogStore.getState().log, marks: useMarksStore.getState().marks, reading: useReadingStore.getState().plans, bookmarks: useBookmarksStore.getState().bookmarks, favorites: useBookmarksStore.getState().favorites, sessions: useSessionsStore.getState().sessions, notes: useNotesStore.getState().notes, extras };
}

function applySnapshot(s: Snapshot) {
  EXTRA_KEYS.forEach((k) => {
    if (s.extras?.[k] !== undefined) localStorage.setItem(k, s.extras[k]);
    else localStorage.removeItem(k);
  });
  useRevisionStore.setState({ items: s.items as never, levelDays: s.levelDays as never, plan: s.plan as never });
  // older cloud snapshots have no reading log: keep the local one
  if (s.readLog) useReadLogStore.setState({ log: s.readLog as never });
  if (s.marks) useMarksStore.setState({ marks: s.marks as never });
  // snapshots saved before reading programmes existed have no such key: keep the local plans
  if (Array.isArray(s.bookmarks)) useBookmarksStore.setState({ bookmarks: s.bookmarks as never });
  if (s.notes && typeof s.notes === 'object') useNotesStore.setState({ notes: s.notes as never });
  if (Array.isArray(s.sessions)) useSessionsStore.setState({ sessions: s.sessions as never });
  if (Array.isArray(s.favorites)) useBookmarksStore.setState({ favorites: s.favorites as never });
  if (Array.isArray(s.reading)) useReadingStore.setState({ plans: s.reading as never });
}

let userId: string | null = null;
let ready = false;      // initial pull/push done: store changes now go to the cloud
let applying = false;   // the change comes from the cloud, do not send it back
let dirty = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let unsubscribe: (() => void) | undefined;

const setStatus = useAuthStore.getState().setSync;

async function push(): Promise<void> {
  if (!supabase || !userId || !ready) return;
  clearTimeout(timer);
  setStatus('syncing');
  // updated_at is set by the server (trigger); we keep the value it returns so comparisons never depend on this device's clock
  const { data, error } = await supabase.from('user_state').upsert({ user_id: userId, data: snapshot() }).select('updated_at').single();
  if (error) { setStatus('error', error.message); return; }
  dirty = false;
  writeMeta({ userId, at: data.updated_at });
  setStatus('synced', undefined, data.updated_at);
}

const schedulePush = () => { dirty = true; clearTimeout(timer); timer = setTimeout(push, PUSH_DELAY); };
const onHide = () => { if (document.visibilityState === 'hidden' && dirty) void push(); };

const hasData = (s: Snapshot) => Array.isArray(s.items) && s.items.length > 0;

/** Reconcile this device with the cloud, then keep pushing changes. Call once per sign-in. */
export async function startSync(uid: string): Promise<void> {
  if (!supabase || userId === uid) return;
  stopSync();
  userId = uid;
  setStatus('syncing');
  const { data: row, error } = await supabase.from('user_state').select('data, updated_at').eq('user_id', uid).maybeSingle();
  if (userId !== uid) return; // signed out meanwhile
  if (error) { setStatus('error', error.message); return; }

  const local = snapshot();
  const meta = readMeta();
  let pull = false;
  let pushFirst = false;

  if (!row) {
    pushFirst = hasData(local);
  } else {
    const remote = row.data as Snapshot;
    if (!hasData(local)) pull = true;                                   // fresh or cleared device
    else if (!hasData(remote)) pushFirst = true;                        // cloud empty
    else if (meta?.userId === uid) pull = new Date(row.updated_at) > new Date(meta.at); // same account: newest wins
    else {
      // data on both sides and this device was never linked to this account
      pull = window.confirm(
        'Des données existent déjà sur ce compte et sur cet appareil.\n\nOK = récupérer celles du compte (écrase cet appareil)\nAnnuler = garder celles de cet appareil (écrase le compte)'
      );
    }
    if (!pull) pushFirst = true;
  }

  if (pull && row) {
    applying = true;
    try { applySnapshot(row.data as Snapshot); } finally { applying = false; }
    writeMeta({ userId: uid, at: row.updated_at });
    setStatus('synced', undefined, row.updated_at);
  } else if (pushFirst) {
    ready = true;
    await push();
  } else {
    setStatus('synced', undefined, row?.updated_at);
  }

  ready = true;
  const onChange = () => { if (!applying) schedulePush(); };
  const unsubItems = useRevisionStore.subscribe(onChange);
  const unsubLog = useReadLogStore.subscribe(onChange);
  const unsubMarks = useMarksStore.subscribe(onChange);
  const unsubReading = useReadingStore.subscribe(onChange);
  const unsubBookmarks = useBookmarksStore.subscribe(onChange);
  const unsubSessions = useSessionsStore.subscribe(onChange);
  const unsubNotes = useNotesStore.subscribe(onChange);
  unsubscribe = () => { unsubItems(); unsubLog(); unsubMarks(); unsubReading(); unsubBookmarks(); unsubSessions(); unsubNotes(); };
  document.addEventListener('visibilitychange', onHide);
}

export function stopSync(): void {
  clearTimeout(timer);
  unsubscribe?.();
  unsubscribe = undefined;
  document.removeEventListener('visibilitychange', onHide);
  userId = null;
  ready = false;
  dirty = false;
}

/** Force a manual save now. */
export const syncNow = () => { dirty = true; return push(); };
