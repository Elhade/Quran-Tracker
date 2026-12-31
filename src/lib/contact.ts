// Contact form (spec V4 § 6). Pure rules: validation, technical info, mailto fallback.

export const SUBJECTS = ['Bug', 'Suggestion', 'Question sur mon compte', 'Contenu du Coran / Warch', 'Partage prof-élève', 'Autre'] as const;
export type Subject = (typeof SUBJECTS)[number];
export const MAX_MESSAGE = 2000;
/** Address that receives the messages when Supabase is not available (Q4: to be provided by the owner; empty = no fallback offered). */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? '';

export interface ContactDraft { subject: Subject; message: string; reply: string; tech: boolean; trap: string }
export const EMPTY_DRAFT: ContactDraft = { subject: 'Question sur mon compte', message: '', reply: '', tech: false, trap: '' };

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

export type Problem = 'message' | 'reply' | 'trap';
/** What prevents sending. `trap` = the hidden field was filled (a bot): nothing is sent and nothing is shown. */
export function problems(d: ContactDraft): Problem[] {
  const out: Problem[] = [];
  if (d.trap) out.push('trap');
  if (!d.message.trim() || d.message.length > MAX_MESSAGE) out.push('message');
  if (!isEmail(d.reply)) out.push('reply');
  return out;
}

export interface TechInfo { app: string; browser: string; page: string; riwaya: string }
export const techText = (t: TechInfo) => `Version ${t.app} · ${t.browser} · page ${t.page} · riwaya ${t.riwaya}`;

export function mailtoUrl(to: string, d: ContactDraft, tech?: TechInfo): string {
  const body = `${d.message}\n\n— ${d.reply}${d.tech && tech ? `\n${techText(tech)}` : ''}`;
  return `mailto:${to}?subject=${encodeURIComponent(`[Quran Tracker] ${d.subject}`)}&body=${encodeURIComponent(body)}`;
}

export interface ContactRow { subject: string; message: string; reply_to: string; tech: string | null; user_id: string | null }
export function toRow(d: ContactDraft, userId: string | null, tech?: TechInfo): ContactRow {
  return { subject: d.subject, message: d.message.trim(), reply_to: d.reply.trim(), tech: d.tech && tech ? techText(tech) : null, user_id: userId };
}
