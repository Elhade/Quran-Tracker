import { supabase } from '@/lib/supabase';
import type { Stroke } from '@/store/useMarksStore';

export type Role = 'eleve' | 'prof';
export interface SharedRow { id: string; link_id: string; owner_id: string; author_id: string; author_role: Role; riwaya: string; page: number; data: Omit<Stroke, 'id'>; created_at: string }

const need = () => { if (!supabase) throw new Error('Le partage exige un compte.'); return supabase; };

/** What RLS lets this user see on a page of a student's book. */
export async function listShared(linkId: string, page: number, riwaya = 'hafs'): Promise<SharedRow[]> {
  const { data, error } = await need().from('shared_annotations').select('*').eq('link_id', linkId).eq('riwaya', riwaya).eq('page', page).order('created_at');
  if (error) throw new Error(error.message);
  return (data ?? []) as SharedRow[];
}
/** Every teacher annotation of my own book on a page, former teachers included. */
export async function listTeacherMarks(userId: string, page: number, riwaya = 'hafs'): Promise<SharedRow[]> {
  const { data, error } = await need().from('shared_annotations').select('*').eq('owner_id', userId).eq('author_role', 'prof').eq('riwaya', riwaya).eq('page', page).order('created_at');
  if (error) throw new Error(error.message);
  return (data ?? []) as SharedRow[];
}
/** The student's annotations I may read (teacher side), every page: used to rank the difficult pages. */
export async function listStudentAll(linkId: string, riwaya = 'hafs'): Promise<SharedRow[]> {
  const { data, error } = await need().from('shared_annotations').select('*').eq('link_id', linkId).eq('riwaya', riwaya).eq('author_role', 'eleve');
  if (error) throw new Error(error.message);
  return (data ?? []) as SharedRow[];
}
export async function putShared(r: { id: string; linkId: string; ownerId: string; authorId: string; role: Role; page: number; stroke: Stroke; riwaya?: string }) {
  const { id: _omit, ...data } = r.stroke;
  void _omit;
  const { error } = await need().from('shared_annotations').upsert({ id: r.id, link_id: r.linkId, owner_id: r.ownerId, author_id: r.authorId, author_role: r.role, riwaya: r.riwaya ?? 'hafs', page: r.page, data, deleted_at: null });
  if (error) throw new Error(error.message);
}
export async function removeShared(linkId: string, ids: string[]) {
  if (!ids.length) return;
  const { error } = await need().rpc('delete_shared', { p_link: linkId, p_ids: ids });
  if (error) throw new Error(error.message);
}

/** Row → Stroke for drawing, keeping who wrote it. */
export const toStroke = (r: SharedRow): Stroke & { role: Role } => ({ ...(r.data as Stroke), id: r.id, role: r.author_role });
