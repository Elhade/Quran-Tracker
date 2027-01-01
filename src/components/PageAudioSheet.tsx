'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Mic, Play, Send, Square, Trash2 } from 'lucide-react';
import BottomSheet from './BottomSheet';
import ConfirmModal from './ConfirmModal';
import { BRAND } from './AppShell';
import { useAuthStore } from '@/store/useAuthStore';
import { myStudents, myTeachers } from '@/lib/cloud/teaching';
import { audioUrl, deleteAudio, listAudios, markHeard, sendAudio } from '@/lib/cloud/audio';
import { AUDIO_KINDS, SPEEDS, mmss, nextSpeed, type AudioKind, type AudioMsg } from '@/lib/coran/audio-rules';
import { peerNames, sharingAllowed } from '@/lib/teaching';
import { MAX_AUDIO_S } from '@/lib/coran/notes';
import { useRecorder } from '@/lib/coran/use-recorder';
import { supabase } from '@/lib/supabase';
import { useLiveTick } from '@/lib/cloud/live';
import { useUnheard } from '@/lib/coran/use-unheard';
import { setRiwaya } from '@/lib/coran/riwaya-pref';

interface Peer { linkId: string; otherId: string; label: string }

/** Counterparts the user can send audio to: active relations only (a minor needs the parent's confirmation first). */
export function usePeers(): Peer[] {
  const user = useAuthStore((s) => s.user);
  const tick = useLiveTick();
  const [peers, setPeers] = useState<Peer[]>([]);
  useEffect(() => {
    if (!user || !supabase) { setPeers([]); return; }
    let live = true;
    Promise.all([myTeachers().catch(() => []), myStudents().catch(() => [])]).then(([t, s]) => {
      if (!live) return;
      const teachers = t.filter((l) => sharingAllowed({ status: l.status, studentMinor: l.student_minor, parentConfirmed: l.parent_confirmed }));
      const students = s.filter((l) => l.status === 'active' && l.student_id);
      const tn = peerNames(teachers.map((l) => l.teacher_name), 'Mon prof');
      const sn = peerNames(students.map((l) => l.student_name), 'Élève');
      setPeers([
        ...teachers.map((l, i) => ({ linkId: l.link_id, otherId: l.teacher_id, label: tn[i] })),
        ...students.map((l, i) => ({ linkId: l.link_id, otherId: l.student_id!, label: sn[i] })),
      ]);
    });
    return () => { live = false; };
  }, [user, tick]);
  return peers;
}

/** « Audio de la page »: record (1 min), choose Lecture or Correctif global, send; and listen to what was received for this page. */
export default function PageAudioSheet({ open, page, riwaya, linkId, onClose }: { open: boolean; page: number; riwaya: 'hafs' | 'warsh'; linkId?: string; onClose: () => void }) {
  const user = useAuthStore((s) => s.user);
  const all = usePeers();
  // teacher on a student's page: only this relation
  const peers = linkId ? all.filter((p) => p.linkId === linkId) : all;
  const r = useRecorder();
  const [peer, setPeer] = useState('');
  const [kind, setKind] = useState<AudioKind>('lecture');
  const [list, setList] = useState<AudioMsg[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [del, setDel] = useState<AudioMsg | null>(null);
  const load = useCallback(() => { if (user) listAudios(riwaya, page, linkId).then(setList).catch((e) => setMsg(e.message)); }, [user, riwaya, page, linkId]);
  const tick = useLiveTick();
  useEffect(() => { if (open) load(); }, [open, load, tick]);
  // received and not heard, on the other pages (in the teacher's view: this student only, in the riwaya of the view)
  const elsewhere = (useUnheard(linkId) ?? []).filter((a) => (a.page !== page || a.riwaya !== riwaya) && (!linkId || a.riwaya === riwaya));
  const hrefOf = (a: AudioMsg) => `/coran/?${linkId ? `eleve=${encodeURIComponent(linkId)}&${a.riwaya === 'warsh' ? 'riwaya=warsh&' : ''}` : ''}page=${a.page}`;
  const selected = peers.find((x) => x.linkId === peer) ?? peers[0];

  const send = async () => {
    const p = selected;
    if (!r.clip || !p || !user) return;
    setBusy(true); setMsg('');
    try { await sendAudio({ linkId: p.linkId, toId: p.otherId, fromId: user.id, riwaya, page, kind, blob: r.clip.blob, seconds: r.clip.seconds }); r.reset(); load(); }
    catch (e) { setMsg(`${(e as Error).message} — Réessaie.`); } finally { setBusy(false); }
  };
  const play = async (a: AudioMsg) => {
    try {
      const au = new Audio(await audioUrl(a.storage_path));
      au.playbackRate = speed;
      await au.play();
      if (a.to_id === user?.id && !a.heard_at) { await markHeard(a.id); load(); }
    } catch (e) { setMsg((e as Error).message); }
  };

  return (
    <>
      <BottomSheet open={open} title={`Audio de la page ${page}${riwaya === 'warsh' ? ' (Warch)' : ''}`} onClose={onClose}>
        <div className="overflow-y-auto px-5 pb-6 space-y-4">
          {peers.length === 0 ? (
            <div className="space-y-3">
              <p className="text-[14px] text-ink-3"><b className="text-ink">{linkId ? 'Élève non lié.' : 'Aucun prof lié.'}</b> Les audios s’échangent avec un prof ou un élève.</p>
              <Link href={linkId ? '/mes-eleves' : '/parametres'} className="min-h-[44px] inline-flex items-center font-semibold underline" style={{ color: BRAND }}>{linkId ? 'Aller à Mes élèves' : 'Aller à Paramètres › Profs et élèves'}</Link>
            </div>
          ) : (
            <>
              {peers.length > 1 && (
                <select value={selected.linkId} onChange={(e) => setPeer(e.target.value)} aria-label="Destinataire" className="w-full min-h-[48px] px-3 rounded-xl border border-line bg-surface">
                  {peers.map((p) => <option key={p.linkId} value={p.linkId}>{p.label}</option>)}
                </select>
              )}
              <div className="flex gap-2" role="radiogroup" aria-label="Type d’audio">
                {AUDIO_KINDS.map((k) => (
                  <button key={k.key} role="radio" aria-checked={kind === k.key} onClick={() => setKind(k.key)} className="flex-1 min-h-[44px] rounded-lg border text-[14px] font-semibold"
                    style={kind === k.key ? { background: 'rgb(var(--qt-brand-tint))', borderColor: BRAND } : { borderColor: 'rgb(var(--qt-line-soft))' }}>{k.label}</button>
                ))}
              </div>
              <div className="rounded-xl bg-sunken p-3 flex items-center gap-3">
                {r.recording ? (
                  <>
                    <button onClick={r.stop} aria-label="Arrêter" className="w-12 h-12 rounded-full bg-danger text-on-brand flex items-center justify-center"><Square size={18} /></button>
                    <span className="font-bold tabular-nums" role="timer">{mmss(MAX_AUDIO_S - r.left)} / 1:00</span>
                  </>
                ) : (
                  <>
                    <button onClick={r.start} aria-label="Enregistrer" className="w-12 h-12 rounded-full text-on-brand flex items-center justify-center" style={{ background: BRAND }}><Mic size={20} /></button>
                    {r.clip ? <span className="text-[14px] font-semibold">Prêt · {r.clip.seconds} s</span> : <span className="text-[14px] text-ink-3">1 min au plus</span>}
                    {r.clip && <button onClick={send} disabled={busy} className="ml-auto min-h-[44px] px-4 rounded-xl text-on-brand font-bold flex items-center gap-2 disabled:opacity-60" style={{ background: BRAND }}><Send size={16} />Envoyer</button>}
                  </>
                )}
              </div>
              {r.error && <p className="text-[13px] text-danger" role="alert">{r.error}</p>}
            </>
          )}
          {msg && <p className="text-[13px] text-danger" role="alert">{msg}</p>}

          {elsewhere.length > 0 && (
            <div>
              <h3 className="text-[15px] font-bold mb-1">Non écoutés sur d’autres pages</h3>
              <ul className="flex flex-wrap gap-2">
                {elsewhere.map((a) => (
                  <li key={a.id}>
                    {/* full load: the reader takes its page and riwaya on arrival */}
                    <a href={hrefOf(a)} onClick={() => { if (!linkId) setRiwaya(a.riwaya === 'warsh' ? 'warsh' : 'hafs'); }} className="min-h-[44px] px-3 rounded-lg border border-line flex items-center text-[14px] font-semibold">
                      Page {a.page}{a.riwaya === 'warsh' ? ' (Warch)' : ''}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {list.length > 0 && (
            <div>
              <div className="flex items-center mb-1"><h3 className="text-[15px] font-bold mr-auto">Audios de cette page</h3>
                <button onClick={() => setSpeed(nextSpeed(speed))} className="min-h-[36px] px-3 rounded-lg border border-line-soft text-[13px] font-semibold tabular-nums" aria-label="Vitesse de lecture">{speed}×</button></div>
              <ul className="divide-y divide-line-soft">
                {list.map((a) => (
                  <li key={a.id} className="py-2 flex items-center gap-2 text-[14px]">
                    <button onClick={() => play(a)} aria-label="Écouter" className="w-11 h-11 rounded-full border border-line flex items-center justify-center"><Play size={16} /></button>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{a.from_id === user?.id ? 'Envoyé' : 'Reçu'}{peers.length > 1 ? ` · ${peers.find((p) => p.linkId === a.link_id)?.label ?? ''}` : ''} · {AUDIO_KINDS.find((k) => k.key === a.kind)?.label}</span>
                      <span className="block text-[12px] text-ink-3">{mmss(a.duration_s)}{a.to_id === user?.id && !a.heard_at ? ' · non écouté' : ''}</span>
                    </span>
                    <button onClick={() => setDel(a)} aria-label="Supprimer l’audio" className="w-11 h-11 text-danger flex items-center justify-center"><Trash2 size={16} /></button>
                  </li>
                ))}
              </ul>
              <p className="sr-only">Vitesses : {SPEEDS.join(', ')}</p>
            </div>
          )}
        </div>
      </BottomSheet>
      {del && <ConfirmModal title="Supprimer l’audio ?" onClose={() => setDel(null)} actions={[{ label: 'Supprimer', onConfirm: () => deleteAudio(del.id).then(load).catch((e) => setMsg((e as Error).message)) }]}>Il sera supprimé pour toi et pour l’autre personne.</ConfirmModal>}
    </>
  );
}
