'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/useAuthStore';

/** A burst of changes (a page of strokes) is read again once. */
const DELAY_MS = 300;
const listeners = new Set<() => void>();
let stop: (() => void) | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

const ping = () => { clearTimeout(timer); timer = setTimeout(() => listeners.forEach((l) => l()), DELAY_MS); };

function start() {
  const sb = supabase!;
  // what happened while the subscription was opening, or while the app was in the background, is read at once
  const channel = sb.channel('link-activity')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'link_activity' }, ping)
    .subscribe((status) => { if (status === 'SUBSCRIBED') ping(); });
  const back = () => { if (document.visibilityState === 'visible') ping(); };
  document.addEventListener('visibilitychange', back);
  window.addEventListener('online', ping);
  return () => { document.removeEventListener('visibilitychange', back); window.removeEventListener('online', ping); void sb.removeChannel(channel); };
}

/** Number that changes each time something moved in one of my teacher / student relations: add it to the dependencies of a load. */
export function useLiveTick(): number {
  const user = useAuthStore((s) => s.user);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!user || !supabase) return;
    const listener = () => setTick((n) => n + 1);
    listeners.add(listener);
    stop ??= start();
    return () => {
      listeners.delete(listener);
      if (!listeners.size) { stop?.(); stop = undefined; }
    };
  }, [user]);
  return tick;
}
