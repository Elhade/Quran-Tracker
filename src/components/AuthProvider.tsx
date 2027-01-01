'use client';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { startSync, stopSync } from '@/lib/cloud/sync';
import { flushRemoved } from '@/lib/cloud/removed';
import { REMOVED_EVENT } from '@/lib/coran/removed-queue';
import AuthModal from '@/components/AuthModal';
import { useAuthStore } from '@/store/useAuthStore';

/** Tracks the Supabase session and keeps local data and cloud in sync while signed in. */
export default function AuthProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const { setUser, setReady, setSync } = useAuthStore.getState();
    if (!supabase) { setReady(); return; }

    const apply = (user: import('@supabase/supabase-js').User | null) => {
      setUser(user);
      setReady();
      if (user) void startSync(user.id);
      else { stopSync(); setSync('idle'); }
    };

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // never await supabase calls inside this callback (deadlock): defer
      setTimeout(() => {
        apply(session?.user ?? null);
        if (event === 'PASSWORD_RECOVERY') useAuthStore.getState().openAuth('nouveau');
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // strokes erased anywhere in the app disappear from the teacher's view too
  const user = useAuthStore((s) => s.user);
  useEffect(() => {
    if (!user) return;
    let timer: number | undefined;
    const later = () => { window.clearTimeout(timer); timer = window.setTimeout(() => void flushRemoved(), 800); };
    later();
    window.addEventListener(REMOVED_EVENT, later);
    window.addEventListener('online', later);
    return () => { window.clearTimeout(timer); window.removeEventListener(REMOVED_EVENT, later); window.removeEventListener('online', later); };
  }, [user]);

  return <>{children}<AuthModal /></>;
}
