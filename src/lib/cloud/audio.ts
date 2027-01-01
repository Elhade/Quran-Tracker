import { supabase } from '@/lib/supabase';
import { SIGNED_URL_S, clampDuration, fileExt, type AudioKind, type AudioMsg } from '@/lib/coran/audio-rules';

const need = () => { if (!supabase) throw new Error('Le partage exige un compte.'); return supabase; };

export async function listAudios(riwaya: string, page: number, linkId?: string): Promise<AudioMsg[]> {
  let query = need().from('audio_messages').select('*').eq('riwaya', riwaya).eq('page', page);
  if (linkId) query = query.eq('link_id', linkId);
  const { data, error } = await query.order('created_at');
  if (error) throw new Error(error.message);
  return (data ?? []) as AudioMsg[];
}

/** Audios I received and have not heard, every page (RLS hides deleted ones and closed relations). */
export async function listUnheard(userId: string): Promise<AudioMsg[]> {
  const { data, error } = await need().from('audio_messages').select('*').eq('to_id', userId).is('heard_at', null).order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as AudioMsg[];
}

/** Every audio of one relation, all pages: the student sheet of the teacher. */
export async function listLinkAudios(linkId: string): Promise<AudioMsg[]> {
  const { data, error } = await need().from('audio_messages').select('*').eq('link_id', linkId);
  if (error) throw new Error(error.message);
  return (data ?? []) as AudioMsg[];
}

export async function sendAudio(a: { linkId: string; toId: string; fromId: string; riwaya: string; page: number; word?: string; kind: AudioKind; blob: Blob; seconds: number }): Promise<void> {
  const sb = need();
  const path = `${a.linkId}/${Date.now()}.${fileExt(a.blob.type)}`;
  const up = await sb.storage.from('audios').upload(path, a.blob, { contentType: a.blob.type });
  if (up.error) throw new Error(up.error.message);
  const ins = await sb.from('audio_messages').insert({
    link_id: a.linkId, from_id: a.fromId, to_id: a.toId, riwaya: a.riwaya, page: a.page, word: a.word ?? null, kind: a.kind,
    mime: a.blob.type, duration_s: clampDuration(a.seconds), storage_path: path,
  });
  if (ins.error) { await sb.storage.from('audios').remove([path]); throw new Error(ins.error.message); }
}

/** Signed URL valid 10 minutes: asked at play time, never stored. */
export async function audioUrl(path: string): Promise<string> {
  const { data, error } = await need().storage.from('audios').createSignedUrl(path, SIGNED_URL_S);
  if (error || !data) throw new Error(error?.message ?? 'Audio indisponible');
  return data.signedUrl;
}
export const markHeard = async (id: string) => { await need().from('audio_messages').update({ heard_at: new Date().toISOString() }).eq('id', id); };
export const deleteAudio = async (id: string) => {
  const { error } = await need().rpc('delete_audio', { p_id: id });
  if (error) throw new Error(error.message);
};
