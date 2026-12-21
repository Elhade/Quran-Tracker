import { describe, it, expect } from 'vitest';
import { SURAHS, unitPageRange } from '@/data/quran/quran-structure';
import { addDays } from '@/lib/revision/schedule';
import {
  advanceIfDue, createReadingPlan, markPages, pageRuns, readingPages, readingStatus, restartCycle, unmarkPages, validateReadingInput,
  ReadingPlanError, type ReadingPlan,
} from '../plan';

const D0 = '2026-03-01';
const make = (kind: 'sourates' | 'juz', ids: number[], cycleDays: number) => createReadingPlan({ kind, ids, cycleDays }, D0, 'p1');
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** Read exactly today's share every day, as a diligent reader would; returns the share sizes. */
function readEveryDay(plan: ReadingPlan, days: number) {
  const shares: number[] = [];
  let p = plan;
  for (let d = 0; d < days; d++) {
    const today = addDays(D0, d);
    const st = readingStatus(p, today);
    shares.push(st.todayPages.length);
    p = markPages(p, st.todayPages, today);
  }
  return { plan: p, shares };
}

describe('périmètre', () => {
  it('liste les pages d\'un juz et des sourates sans doublon, dans l\'ordre du mushaf', () => {
    const [a, b] = unitPageRange('juz', 1);
    expect(readingPages({ kind: 'juz', ids: [1] })).toEqual(range(a, b));
    // ordre de saisie indifférent, page partagée entre deux juz comptée une fois
    const two = readingPages({ kind: 'juz', ids: [2, 1] });
    expect(two).toEqual(Array.from(new Set(two)).sort((x, y) => x - y));
    expect(two[0]).toBe(1);
  });

  it('sourates non contiguës : seules leurs pages sont lues', () => {
    const plan = make('sourates', [36, 1, 112], 5);
    const expected = new Set([1, ...range(SURAHS[35].pageStart, SURAHS[35].pageEnd), ...range(SURAHS[111].pageStart, SURAHS[111].pageEnd)]);
    expect(readingPages(plan.scope)).toEqual(Array.from(expected).sort((x, y) => x - y));
    expect(plan.scope.ids).toEqual([1, 36, 112]);
    const covered = new Set<number>();
    for (let d = 0; d < 5; d++) readingStatus(plan, addDays(D0, d)).todayPages.forEach((p) => covered.add(p));
    expect(Array.from(covered).every((p) => expected.has(p))).toBe(true);
  });

  it('regroupe les pages consécutives en plages', () => {
    expect(pageRuns([9, 3, 4, 5, 4])).toEqual([[3, 5], [9, 9]]);
    expect(pageRuns([])).toEqual([]);
  });
});

describe('part du jour', () => {
  it('découpe un juz sur 7 jours en parts contiguës qui couvrent tout', () => {
    const [a, b] = unitPageRange('juz', 1);
    const total = b - a + 1;
    const { plan, shares } = readEveryDay(make('juz', [1], 7), 7);
    expect(shares[0]).toBe(Math.ceil(total / 7));
    expect(shares.reduce((n, x) => n + x, 0)).toBe(total);
    expect(plan.pagesRead).toEqual(range(a, b));
    expect(readingStatus(plan, addDays(D0, 6)).finished).toBe(true);
    // première part = premières pages du juz
    expect(readingStatus(make('juz', [1], 7), D0).todayPages).toEqual(range(a, a + shares[0] - 1));
  });

  it('cycle de 30 jours sur le Coran entier : environ 20 pages par jour', () => {
    const plan = make('juz', range(1, 30), 30);
    const st = readingStatus(plan, D0);
    expect(st.pagesTotal).toBe(604);
    expect(st.todayPages.length).toBeGreaterThanOrEqual(20);
    expect(st.todayPages.length).toBeLessThanOrEqual(21);
    const { plan: end } = readEveryDay(plan, 30);
    expect(readingStatus(end, addDays(D0, 29)).finished).toBe(true);
  });

  it('bornes : 1 jour = tout aujourd\'hui, 30 jours acceptés', () => {
    const one = make('sourates', [1, 2], 1);
    const st = readingStatus(one, D0);
    expect(st.todayPages).toEqual(readingPages(one.scope));
    expect(st.daysLeft).toBe(1);
    expect(() => make('sourates', [1], 30)).not.toThrow();
  });

  it('la part ne rétrécit pas quand on valide ses pages dans la journée', () => {
    const plan = make('juz', [1], 7);
    const before = readingStatus(plan, D0);
    const after = readingStatus(markPages(plan, before.todayPages.slice(0, 2), D0), D0);
    expect(after.todayPages).toEqual(before.todayPages);
    expect(after.todayPagesLeft).toEqual(before.todayPages.slice(2));
    expect(after.pagesDone).toBe(2);
  });

  it('le retard augmente la part des jours suivants (fin de cycle fixe)', () => {
    const plan = make('juz', [1], 7);
    const regular = readingStatus(plan, addDays(D0, 3));
    expect(regular.lateBy).toBeGreaterThan(0); // rien lu depuis 3 jours
    const first = readingStatus(plan, D0).todayPages.length;
    expect(regular.todayPages.length).toBeGreaterThan(first);
    expect(regular.todayPages.length).toBe(Math.ceil(regular.pagesTotal / 4));
    expect(regular.daysLeft).toBe(4);
    expect(regular.endDate).toBe(addDays(D0, 6));
    // en retard mais à jour une fois la part de rattrapage lue
    const caughtUp = markPages(plan, readingPages(plan.scope).slice(0, regular.expectedDone), addDays(D0, 2));
    expect(readingStatus(caughtUp, addDays(D0, 3)).lateBy).toBe(0);
  });

  it('lecture en avance : la part suivante diminue', () => {
    const plan = make('juz', [1], 7);
    const ahead = markPages(plan, readingPages(plan.scope).slice(0, 12), D0);
    expect(readingStatus(ahead, addDays(D0, 1)).todayPages.length).toBeLessThan(readingStatus(plan, addDays(D0, 1)).todayPages.length);
    expect(readingStatus(ahead, addDays(D0, 1)).lateBy).toBe(0);
  });
});

describe('validation', () => {
  it('refuse une durée hors de 1..30', () => {
    [0, 31, -3, 2.5, NaN].forEach((cycleDays) => {
      expect(validateReadingInput({ kind: 'juz', ids: [1], cycleDays })).toBe('La durée du cycle doit être comprise entre 1 et 30 jours.');
    });
    expect(() => make('juz', [1], 31)).toThrow(ReadingPlanError);
    expect(() => make('juz', [1], 0)).toThrow(/entre 1 et 30 jours/);
  });

  it('refuse un périmètre vide ou inconnu avec un message en français', () => {
    expect(validateReadingInput({ kind: 'sourates', ids: [], cycleDays: 7 })).toBe('Choisissez au moins une sourate.');
    expect(validateReadingInput({ kind: 'juz', ids: [], cycleDays: 7 })).toBe('Choisissez au moins un juz.');
    expect(validateReadingInput({ kind: 'juz', ids: [31], cycleDays: 7 })).toBe('Juz inconnu : 31.');
    expect(validateReadingInput({ kind: 'sourates', ids: [0], cycleDays: 7 })).toBe('Sourate inconnue : 0.');
    expect(validateReadingInput({ kind: 'juz', ids: [1], cycleDays: 7 })).toBeNull();
  });
});

describe('cycles', () => {
  it('passe au cycle suivant quand la fin est atteinte avec tout lu', () => {
    const { plan } = readEveryDay(make('juz', [1], 3), 3);
    // pas avant la fin du cycle : tout lu mais on attend
    expect(advanceIfDue(plan, addDays(D0, 2))).toBe(plan);
    const next = advanceIfDue(plan, addDays(D0, 3));
    expect(next.cycleIndex).toBe(2);
    expect(next.startDate).toBe(addDays(D0, 3));
    expect(next.pagesRead).toEqual([]);
    expect(next.history).toHaveLength(1);
    expect(next.history[0]).toMatchObject({ cycleIndex: 1, startDate: D0, endDate: addDays(D0, 2), daysLate: 0 });
    expect(readingStatus(next, addDays(D0, 3)).lateBy).toBe(0);
  });

  it('un cycle non terminé continue, signalé en retard, sans rien perdre', () => {
    const plan = markPages(make('juz', [1], 3), [1, 2, 3], D0);
    const st = readingStatus(plan, addDays(D0, 5));
    expect(advanceIfDue(plan, addDays(D0, 5))).toBe(plan);
    expect(st.cycleOverdue).toBe(true);
    expect(st.daysOver).toBe(3);
    expect(st.pagesDone).toBe(3);
    expect(st.todayPages).toEqual(readingPages(plan.scope).slice(3));
    expect(st.lateBy).toBe(st.pagesTotal - 3);
  });

  it('terminé en retard : le nouveau cycle repart le jour de la fin de lecture', () => {
    let plan = markPages(make('juz', [1], 3), [1, 2, 3], D0);
    const late = addDays(D0, 5);
    plan = markPages(plan, readingPages(plan.scope), late);
    const next = advanceIfDue(plan, late);
    expect(next.startDate).toBe(late);
    expect(next.history[0].daysLate).toBe(3);
    expect(readingStatus(next, late).cycleOverdue).toBe(false);
  });

  it('terminé en avance : restartCycle archive le cycle et repart d\'aujourd\'hui', () => {
    const plan = markPages(make('juz', [1], 7), readingPages({ kind: 'juz', ids: [1] }), D0);
    expect(readingStatus(plan, D0).finished).toBe(true);
    const again = restartCycle(plan, addDays(D0, 1));
    expect(again.cycleIndex).toBe(2);
    expect(again.history).toHaveLength(1);
    expect(again.startDate).toBe(addDays(D0, 1));
    const abandoned = restartCycle(markPages(make('juz', [1], 7), [1], D0), addDays(D0, 2));
    expect(abandoned.cycleIndex).toBe(1);
    expect(abandoned.history).toHaveLength(0);
    expect(abandoned.pagesRead).toEqual([]);
  });

  it('markPages ignore les pages hors périmètre ou déjà lues ; unmarkPages les reprend', () => {
    const plan = make('sourates', [1], 2);
    const a = markPages(plan, [1, 400, 1], D0);
    expect(a.pagesRead).toEqual([1]);
    expect(markPages(a, [1], D0)).toBe(a);
    const b = unmarkPages(a, [1]);
    expect(b.pagesRead).toEqual([]);
    expect(b.readByDay).toEqual({});
  });
});
