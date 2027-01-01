import { describe, it, expect } from 'vitest';
import { isMinor, normalizeCode, showCode, daysLeft, codeExpired, sharingAllowed, statusLabel, peerNames } from '../teaching';

describe('teaching relation', () => {
  it('minor below 15', () => { expect(isMinor(14)).toBe(true); expect(isMinor(15)).toBe(false); });
  it('codes: 8 characters, no ambiguous letters, forgiving input', () => {
    expect(normalizeCode('abcd-efgh')).toBe('ABCDEFGH');
    expect(normalizeCode(' abcd efgh ')).toBe('ABCDEFGH');
    expect(normalizeCode('ABCDEFG')).toBeNull();
    expect(normalizeCode('ABCDEFG0')).toBeNull();
    expect(normalizeCode('ABCDEFGI')).toBeNull();
    expect(showCode('ABCDEFGH')).toBe('ABCD-EFGH');
  });
  it('validity of 7 days', () => {
    const now = new Date('2027-01-10T12:00:00Z');
    expect(daysLeft('2027-01-17T12:00:00Z', now)).toBe(7);
    expect(codeExpired('2027-01-10T11:59:00Z', now)).toBe(true);
    expect(daysLeft('2027-01-01T00:00:00Z', now)).toBe(0);
  });
  it('a minor shares nothing until the parent confirmed', () => {
    expect(sharingAllowed({ status: 'active', studentMinor: true, parentConfirmed: false })).toBe(false);
    expect(sharingAllowed({ status: 'active', studentMinor: true, parentConfirmed: true })).toBe(true);
    expect(sharingAllowed({ status: 'active', studentMinor: false, parentConfirmed: false })).toBe(true);
    expect(sharingAllowed({ status: 'revoquee', studentMinor: false, parentConfirmed: false })).toBe(false);
    expect(statusLabel({ status: 'invitee', studentMinor: true, parentConfirmed: false })).toContain('parent');
  });
});

describe('peerNames', () => {
  it('uses the first name, a fallback without one, and numbers those that look alike', () => {
    expect(peerNames(['Yanis', null, ' Sara '], 'Élève')).toEqual(['Yanis', 'Élève', 'Sara']);
    expect(peerNames(['Yanis', 'Yanis', null, ''], 'Élève')).toEqual(['Yanis (1)', 'Yanis (2)', 'Élève (1)', 'Élève (2)']);
  });
});
