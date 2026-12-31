import { describe, it, expect } from 'vitest';
import { step, toSession, monthGrid, daySummary, monthTotals, IDLE_MS, type Live, type ReadingSession, type Ev } from '../sessions';

const ev = (at: number, page: number, over: Partial<Ev> = {}): Ev => ({ at, page, surah: 2, mode: 'libre', visible: true, ...over });
const T0 = new Date(2026, 0, 10, 10, 0, 0).getTime();

describe('session tracker', () => {
  it('counts visible time and the range of pages', () => {
    let { live } = step(null, ev(T0, 5));
    live = step(live, ev(T0 + 60_000, 6)).live;
    live = step(live, ev(T0 + 120_000, 7)).live;
    expect(live.ms).toBe(120_000);
    expect([live.pageFrom, live.pageTo]).toEqual([5, 7]);
  });
  it('hidden tab time is not counted', () => {
    let { live } = step(null, ev(T0, 5));
    live = step(live, ev(T0 + 30_000, 5, { visible: false })).live;   // tab hidden at +30 s
    live = step(live, ev(T0 + 200_000, 5, { visible: true })).live;
    expect(live.ms).toBe(30_000);
  });
  it('ends after 5 minutes without event; the idle gap is not counted', () => {
    const a = step(null, ev(T0, 5));
    const b = step(a.live, ev(T0 + IDLE_MS + 1, 9));
    expect(b.closed?.ms).toBe(0);
    expect(b.live.pageFrom).toBe(9);
  });
  it('a change of mode starts a new session', () => {
    const a = step(null, ev(T0, 5));
    const b = step(a.live, ev(T0 + 1000, 6, { mode: 'revision' }));
    expect(b.closed).toBeDefined();
  });
  it('converts to a stored session', () => {
    const l: Live = { id: 'x', riwaya: 'hafs', startAt: T0, lastAt: T0, visible: true, ms: 90_000, surah: 2, pageFrom: 5, pageTo: 7, mode: 'lecture' };
    expect(toSession(l)).toMatchObject({ date: '2026-01-10', minutes: 1.5, pageFrom: 5, pageTo: 7, mode: 'lecture' });
  });
});

describe('calendar', () => {
  it('grids start on Monday', () => {
    const g = monthGrid(2026, 0); // 1 Jan 2026 is a Thursday
    expect(g[0].slice(0, 4)).toEqual([null, null, null, '2026-01-01']);
    expect(g.every((w) => w.length === 7)).toBe(true);
    expect(g.flat().filter(Boolean)).toHaveLength(31);
  });
  const S = (o: Partial<ReadingSession>): ReadingSession => ({ id: Math.random() + '', riwaya: 'hafs', date: '2026-01-10', surah: 2, pageFrom: 1, pageTo: 3, mode: 'libre', minutes: 5, ...o });
  it('summarises a day and filters by mode', () => {
    const s = [S({}), S({ mode: 'revision', pageFrom: 3, pageTo: 4, minutes: 10 })];
    expect(daySummary(s, [], '2026-01-10', 'tout')).toMatchObject({ minutes: 15, pages: 4 });
    expect(daySummary(s, [], '2026-01-10', 'revision')).toMatchObject({ minutes: 10, pages: 2 });
    expect(daySummary(s, [], '2026-01-10', 'lecture').read).toBe(false);
  });
  it('old read-log days show their pages with no minutes, under « Tout » only', () => {
    const d = daySummary([], [10, 11, 12], '2026-01-05', 'tout');
    expect(d).toMatchObject({ pages: 3, minutes: 0, read: true });
    expect(daySummary([], [10], '2026-01-05', 'revision').read).toBe(false);
  });
  it('month totals', () => {
    const t = monthTotals([S({}), S({ date: '2026-01-11', minutes: 3 })], { '2026-01-02': [1, 2] }, 2026, 0, 'tout');
    expect(t).toEqual({ minutes: 8, pages: 8, days: 3 });
  });
});
