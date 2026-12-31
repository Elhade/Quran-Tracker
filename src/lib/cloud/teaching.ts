import { supabase } from '@/lib/supabase';

export interface StudentLink { link_id: string; student_id: string | null; status: 'invitee' | 'active' | 'revoquee'; share_strokes: boolean; code: string | null; code_expires_at: string | null; accepted_at: string | null }
export interface TeacherLink { link_id: string; teacher_id: string; status: 'invitee' | 'active' | 'revoquee'; share_strokes: boolean; student_minor: boolean; parent_confirmed: boolean; accepted_at: string | null }

const need = () => { if (!supabase) throw new Error('Le partage exige un compte (sauvegarde en ligne non configurée).'); return supabase; };
const ok = <T,>(r: { data: T | null; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data as T; };

export const createInvite = async (): Promise<string> => ok(await need().rpc('create_invite'));
export const myStudents = async (): Promise<StudentLink[]> => ok(await need().rpc('my_students')) ?? [];
export const myTeachers = async (): Promise<TeacherLink[]> => ok(await need().rpc('my_teachers')) ?? [];
export const revokeLink = async (id: string) => { ok(await need().rpc('revoke_link', { p_id: id })); };
export const setShare = async (id: string, share: boolean) => { ok(await need().rpc('set_share', { p_id: id, p_share: share })); };
export const acceptInvite = async (code: string, minor: boolean, parentEmail?: string) => {
  const rows = ok(await need().rpc('accept_invite', { p_code: code, p_minor: minor, p_parent_email: parentEmail ?? null })) as { link_id: string; needs_parent: boolean; parent_token: string | null }[];
  return rows[0];
};
export const parentConfirm = async (token: string): Promise<boolean> => ok(await need().rpc('parent_confirm', { p_token: token }));
export const parentWithdraw = async (token: string): Promise<boolean> => ok(await need().rpc('parent_withdraw', { p_token: token }));
