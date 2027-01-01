import { doneRemoved, pendingRemoved } from '@/lib/coran/removed-queue';
import { removeShared } from './shared';
import { myTeachers } from './teaching';

/** Erases from my teachers' view the strokes I erased here. Kept for later when offline. */
export async function flushRemoved(): Promise<void> {
  const ids = pendingRemoved();
  if (!ids.length) return;
  try {
    const links = (await myTeachers()).filter((l) => l.status === 'active');
    for (const l of links) await removeShared(l.link_id, ids);
    doneRemoved(ids);
  } catch { /* offline: tried again at the next erasure or start */ }
}
