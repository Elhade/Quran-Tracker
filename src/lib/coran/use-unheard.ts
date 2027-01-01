'use client';
import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useLiveTick } from '@/lib/cloud/live';
import { listUnheard } from '@/lib/cloud/audio';
import { supabase } from '@/lib/supabase';
import type { AudioMsg } from './audio-rules';

/** Audios received and not heard yet, kept up to date live. `linkId`: one relation only. null while loading. */
export function useUnheard(linkId?: string): AudioMsg[] | null {
  const user = useAuthStore((s) => s.user);
  const tick = useLiveTick();
  const [list, setList] = useState<AudioMsg[] | null>(null);
  useEffect(() => {
    if (!user || !supabase) { setList(null); return; }
    let live = true;
    listUnheard(user.id).then((l) => { if (live) setList(l); }).catch(() => {});
    return () => { live = false; };
  }, [user, tick]);
  return list && linkId ? list.filter((a) => a.link_id === linkId) : list;
}
