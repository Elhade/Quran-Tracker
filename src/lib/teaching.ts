// Teacher / student relation (spec V4 § 7.1, 7.1 bis). Pure rules; the server enforces them again (supabase/migrations/20270102_teaching.sql).

/** Under this age a parent or guardian must consent (French digital majority; to be validated legally). */
export const MINOR_AGE = 15;
export const CODE_LENGTH = 8;
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export type LinkStatus = 'invitee' | 'active' | 'revoquee';

export const isMinor = (age: number) => age < MINOR_AGE;

/** Typed code → canonical code (upper case, no spaces or dashes), or null when it cannot be one. */
export function normalizeCode(raw: string): string | null {
  const c = raw.toUpperCase().replace(/[\s-]/g, '');
  return c.length === CODE_LENGTH && c.split('').every((ch) => CODE_ALPHABET.includes(ch)) ? c : null;
}

/** « ABCD-EFGH » */
export const showCode = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;

export const codeExpired = (expiresAt: string, now: Date) => new Date(expiresAt).getTime() <= now.getTime();

export function daysLeft(expiresAt: string, now: Date): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / 86_400_000));
}

export interface StudentSide { status: LinkStatus; studentMinor: boolean; parentConfirmed: boolean }

/** Strokes sharing, audio and teacher annotations are blocked until a minor's parent has confirmed. */
export const sharingAllowed = (l: StudentSide) => l.status === 'active' && (!l.studentMinor || l.parentConfirmed);

export const statusLabel = (l: StudentSide) =>
  l.status === 'invitee' ? (l.studentMinor && !l.parentConfirmed ? 'En attente de l’accord du parent' : 'Invitation') : l.status === 'active' ? 'Actif' : 'Révoqué';

export const parentLink = (origin: string, token: string) => `${origin}/parent/?t=${encodeURIComponent(token)}`;

/** Names shown for a list of counterparts: the first name, « Élève » / « Prof » without one, and a number when two look alike. */
export function peerNames(names: (string | null | undefined)[], fallback: string): string[] {
  const base = names.map((n) => n?.trim() || fallback);
  const seen = new Map<string, number>();
  return base.map((b) => {
    if (base.filter((x) => x === b).length < 2) return b;
    const n = (seen.get(b) ?? 0) + 1;
    seen.set(b, n);
    return `${b} (${n})`;
  });
}
