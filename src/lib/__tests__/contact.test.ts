import { describe, it, expect } from 'vitest';
import { EMPTY_DRAFT, problems, mailtoUrl, toRow, isEmail, MAX_MESSAGE } from '../contact';

const ok = { ...EMPTY_DRAFT, message: 'Bonjour', reply: 'a@b.fr' };

describe('contact form', () => {
  it('accepts a complete draft', () => expect(problems(ok)).toEqual([]));
  it('needs a message of 2000 characters at most', () => {
    expect(problems({ ...ok, message: '  ' })).toEqual(['message']);
    expect(problems({ ...ok, message: 'x'.repeat(MAX_MESSAGE + 1) })).toEqual(['message']);
    expect(problems({ ...ok, message: 'x'.repeat(MAX_MESSAGE) })).toEqual([]);
  });
  it('needs a valid reply address', () => {
    expect(isEmail('a@b')).toBe(false);
    expect(problems({ ...ok, reply: 'nope' })).toEqual(['reply']);
  });
  it('the trap field marks a bot', () => expect(problems({ ...ok, trap: 'x' })).toContain('trap'));
  it('technical info only when ticked', () => {
    const t = { app: '0.1.0', browser: 'UA', page: '/coran', riwaya: 'hafs' };
    expect(toRow(ok, null, t).tech).toBeNull();
    expect(toRow({ ...ok, tech: true }, 'u1', t).tech).toContain('0.1.0');
    expect(mailtoUrl('x@y.z', { ...ok, tech: true }, t)).toContain(encodeURIComponent('riwaya hafs'));
  });
});
