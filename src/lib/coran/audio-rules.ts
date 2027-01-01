// Audio messages between teacher and student (spec V4 § 7.5). Pure rules.
export const AUDIO_KINDS = [{ key: 'lecture', label: 'Lecture' }, { key: 'correctif', label: 'Correctif global' }] as const;
export type AudioKind = (typeof AUDIO_KINDS)[number]['key'];
export const SPEEDS = [0.75, 1, 1.25] as const;
export const SIGNED_URL_S = 600; // 10 minutes

export interface AudioMsg {
  id: string; link_id: string; from_id: string; to_id: string; riwaya: string; page: number; word: string | null;
  kind: AudioKind; mime: string; duration_s: number; storage_path: string; created_at: string; heard_at: string | null;
}

/** Recording length stored: 1 to 60 seconds. */
export const clampDuration = (s: number) => Math.min(60, Math.max(1, Math.round(s)));

export const fileExt = (mime: string) => (mime.includes('mp4') ? 'm4a' : 'webm');

/** « 0:42 » */
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Audios received and not yet heard, for the badge. */
export const unheard = (list: AudioMsg[], me: string) => list.filter((a) => a.to_id === me && !a.heard_at).length;

export const nextSpeed = (v: number) => SPEEDS[(SPEEDS.indexOf(v as (typeof SPEEDS)[number]) + 1) % SPEEDS.length];

export interface PageAudios { total: number; unheard: number }

/** Audios of one relation grouped by page: how many, and how many I have not heard yet. */
export function audioByPage(list: AudioMsg[], me: string): Map<number, PageAudios> {
  const by = new Map<number, PageAudios>();
  for (const a of list) {
    const p = by.get(a.page) ?? { total: 0, unheard: 0 };
    by.set(a.page, { total: p.total + 1, unheard: p.unheard + unheard([a], me) });
  }
  return by;
}

type Ranked = { page: number; mastery?: { percent: number }; audios?: PageAudios };
export const compareStudentPages = (a: Ranked, b: Ranked) =>
  Number(!!b.audios?.unheard) - Number(!!a.audios?.unheard) || (a.mastery?.percent ?? 101) - (b.mastery?.percent ?? 101) || a.page - b.page;

/** Student sheet: pages with an unheard audio first, then the weakest mastery; pages with audio only (no shared strokes) come after. */
export function rankStudentPages<M extends { percent: number }>(mastery: Map<number, M>, audios: Map<number, PageAudios>): { page: number; mastery?: M; audios?: PageAudios }[] {
  return Array.from(new Set([...Array.from(mastery.keys()), ...Array.from(audios.keys())]))
    .map((page) => ({ page, mastery: mastery.get(page), audios: audios.get(page) }))
    .sort(compareStudentPages);
}
