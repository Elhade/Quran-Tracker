import { describe, it, expect } from 'vitest';
import { SURAHS } from '@/data/quran/quran-structure';
import { addDays } from '@/lib/revision/schedule';
import { createReadingPlan, markPages, readingPages, readingStatus, updateReadingPlan } from '../plan';
import {
  checkReadingDraft, draftIds, formatPageRuns, nextPartPage, nextPlanPage, pastReadingDays, readingPlanMeta, readingPlanName,
  readingScopeLabel, readingView, summarizeDraft, upcomingReadingDays, type ReadingDraft,
} from '../view';

const D0 = '2026-12-21';
const make = (kind: 'sourates' | 'juz', ids: number[], cycleDays: number, start = D0) => createReadingPlan({ kind, ids, cycleDays }, start, 'p1');
const all30 = Array.from({ length: 30 }, (_, i) => i + 1);

describe('noms et libellés', () => {
  it('nomme le programme selon son périmètre', () => {
    expect(readingPlanName({ kind: 'juz', ids: all30 })).toBe('Coran complet');
    expect(readingPlanName({ kind: 'juz', ids: [1, 2, 3, 4, 5] })).toBe('Juz 1 à 5');
    expect(readingPlanName({ kind: 'juz', ids: [7] })).toBe('Juz 7');
    expect(readingPlanName({ kind: 'juz', ids: [1, 3] })).toBe('Juz 1, 3');
    expect(readingPlanName({ kind: 'sourates', ids: Array.from({ length: 114 }, (_, i) => i + 1) })).toBe('Coran complet');
    expect(readingPlanName({ kind: 'sourates', ids: [18, 19, 20] })).toBe(`${SURAHS[17].name} à ${SURAHS[19].name}`);
    expect(readingPlanName({ kind: 'sourates', ids: [112] })).toBe(SURAHS[111].name);
  });

  it('décrit le périmètre en numéros et la fin du cycle', () => {
    expect(readingScopeLabel({ kind: 'juz', ids: all30 })).toBe('Juz 1 à 30');
    expect(readingScopeLabel({ kind: 'sourates', ids: [18, 19, 20] })).toBe('Sourates 18 à 20');
    expect(readingScopeLabel({ kind: 'juz', ids: [1, 5] })).toBe('Juz 1, 5');
    expect(readingPlanMeta(make('juz', all30, 30))).toBe('Juz 1 à 30 · 30 jours · fin le mar. 19 janv.');
    expect(readingPlanMeta(make('juz', [1], 1))).toBe('Juz 1 · 1 jour · fin le lun. 21 déc.');
  });

  it('formate les plages de pages', () => {
    expect(formatPageRuns([190, 191, 192, 210])).toBe('p. 190 → 192 · p. 210');
    expect(formatPageRuns([5])).toBe('p. 5');
    expect(formatPageRuns([])).toBe('—');
  });
});

describe('état de l\'écran lecture', () => {
  it('en cours : part du jour, aucun retard', () => {
    const plan = make('juz', all30, 30);
    const v = readingView(plan, readingStatus(plan, D0));
    expect(v).toMatchObject({ screen: 'ongoing', dayDone: false, dayNumber: 1, percent: 0, partRead: 0, lateNote: null });
    expect(v.partTotal).toBe(21);
  });

  it('part du jour lue : dayDone, la part reste affichée entière', () => {
    let plan = make('juz', all30, 30);
    const part = readingStatus(plan, D0).todayPages;
    plan = markPages(plan, part, D0);
    const v = readingView(plan, readingStatus(plan, D0));
    expect(v).toMatchObject({ screen: 'ongoing', dayDone: true, partRead: 21, partTotal: 21 });
  });

  it('en retard : phrase avec le nombre de jours restants et sans changer la fin', () => {
    const plan = make('juz', all30, 30);
    const today = addDays(D0, 10);
    const st = readingStatus(plan, today);
    const v = readingView(plan, st);
    expect(v.screen).toBe('late');
    expect(v.dayNumber).toBe(11);
    expect(v.lateNote).toContain('les 20 jours restants');
    expect(v.lateNote).toContain('La date de fin ne change pas.');
  });

  it('cycle dépassé non terminé : dit combien de jours et de pages', () => {
    const plan = make('juz', [1], 2);
    const v = readingView(plan, readingStatus(plan, addDays(D0, 4)));
    expect(v.screen).toBe('overdue');
    expect(v.lateNote).toContain('dépassée de 3 jours');
    expect(v.dayNumber).toBe(2);
  });

  it('terminé : tout est lu', () => {
    let plan = make('juz', [30], 3);
    plan = markPages(plan, readingPages(plan.scope), D0);
    expect(readingView(plan, readingStatus(plan, D0)).screen).toBe('finished');
  });
});

describe('jours passés et à venir', () => {
  it('les parts à venir couvrent le reste sans le dépasser et suivent la règle de readingStatus', () => {
    const plan = make('juz', all30, 30);
    const st = readingStatus(plan, D0);
    const next = upcomingReadingDays(plan, st, D0, 3);
    expect(next.map((d) => d.date)).toEqual([addDays(D0, 1), addDays(D0, 2), addDays(D0, 3)]);
    expect(next[0].pages[0]).toBe(st.todayPages[st.todayPages.length - 1] + 1);
    // lire la part d'aujourd'hui puis celle de demain donne la part de demain annoncée
    const tomorrow = addDays(D0, 1);
    const after = markPages(plan, st.todayPages, D0);
    expect(readingStatus(after, tomorrow).todayPages).toEqual(next[0].pages);
  });

  it('aucun jour à venir si le cycle est fini ou dépassé', () => {
    const plan = make('juz', [1], 2);
    const late = addDays(D0, 5);
    expect(upcomingReadingDays(plan, readingStatus(plan, late), late)).toEqual([]);
  });

  it('les jours passés indiquent lu / prévu, le plus récent d\'abord', () => {
    let plan = make('juz', all30, 30);
    const d1 = addDays(D0, 1), d2 = addDays(D0, 2);
    plan = markPages(plan, readingStatus(plan, D0).todayPages, D0);
    plan = markPages(plan, readingStatus(plan, d1).todayPages.slice(0, 5), d1);
    const past = pastReadingDays(plan, d2);
    expect(past.map((d) => d.date)).toEqual([d1, D0]);
    expect(past[0]).toMatchObject({ read: 5, complete: false });
    expect(past[1]).toMatchObject({ read: 21, complete: true });
    expect(past[1].planned).toBe(Math.ceil(604 / 30));
  });

  it('pas de jour passé le premier jour', () => {
    expect(pastReadingDays(make('juz', all30, 30), D0)).toEqual([]);
  });
});

describe('page suivante de la part', () => {
  it('passe à la première page non lue après la courante', () => {
    expect(nextPartPage([10, 11, 12], [], 10)).toBe(11);
    expect(nextPartPage([10, 11, 12], [11], 10)).toBe(12);
  });
  it('revient en arrière s\'il ne reste que des pages avant, null quand tout est lu', () => {
    expect(nextPartPage([10, 11, 12], [11, 12], 12)).toBe(10);
    expect(nextPartPage([10, 11, 12], [10, 11], 12)).toBeNull();
    expect(nextPartPage([], [], 3)).toBeNull();
  });
  it('nextPlanPage continue au-delà de la part', () => {
    expect(nextPlanPage([10, 11, 12, 13], [10, 11, 12], 12)).toBe(13);
    expect(nextPlanPage([10, 11], [10, 11], 11)).toBeNull();
  });
});

describe('formulaire de création', () => {
  const base: ReadingDraft = { kind: 'juz', juz: all30, from: 1, to: 114, days: 30 };

  it('valide un brouillon complet', () => {
    expect(checkReadingDraft(base)).toBeNull();
    expect(checkReadingDraft({ ...base, kind: 'sourates' })).toBeNull();
  });

  it('désigne le champ en faute avec le message à afficher', () => {
    expect(checkReadingDraft({ ...base, juz: [] })).toEqual({ field: 'ids', message: 'Choisissez au moins un juz.' });
    expect(checkReadingDraft({ ...base, kind: 'sourates', from: 18, to: 2 })).toEqual({ field: 'to', message: `Choisissez une sourate après ${SURAHS[17].name}.` });
    expect(checkReadingDraft({ ...base, days: 31 })?.field).toBe('days');
    expect(checkReadingDraft({ ...base, days: 0 })?.field).toBe('days');
  });

  it('une sourate seule (de = à) est valide', () => {
    const d: ReadingDraft = { ...base, kind: 'sourates', from: 18, to: 18 };
    expect(checkReadingDraft(d)).toBeNull();
    expect(draftIds(d)).toEqual([18]);
  });

  it('résume : pages, pages par jour, date de fin', () => {
    expect(summarizeDraft(base, D0)).toEqual({ pages: 604, perDayMin: 20, perDayMax: 21, endDate: '2027-01-19' });
    expect(summarizeDraft({ ...base, days: 1 }, D0)).toMatchObject({ perDayMin: 604, perDayMax: 604, endDate: D0 });
  });

  it('en modification, le reste est réparti sans compter ce qui est déjà lu', () => {
    const s = summarizeDraft({ ...base, juz: [1, 2], days: 10 }, D0, 20);
    expect(s.pages).toBe(readingPages({ kind: 'juz', ids: [1, 2] }).length);
    expect(s.perDayMax).toBe(Math.ceil((s.pages - 20) / 10));
  });
});

describe('modification d\'un programme', () => {
  it('garde les pages déjà lues qui restent dans le périmètre et repart d\'aujourd\'hui', () => {
    let plan = make('juz', [1, 2], 10);
    plan = markPages(plan, readingPages(plan.scope).slice(0, 30), D0);
    const today = addDays(D0, 3);
    const next = updateReadingPlan(plan, { kind: 'juz', ids: [2, 3], cycleDays: 5 }, today);
    const inScope = new Set(readingPages(next.scope));
    expect(next.pagesRead.every((p) => inScope.has(p))).toBe(true);
    expect(next.pagesRead.length).toBeLessThan(30);
    expect(next).toMatchObject({ cycleDays: 5, startDate: today, cycleIndex: 1 });
    expect(readingStatus(next, today).dayIndex).toBe(0);
  });

  it('refuse une saisie invalide', () => {
    expect(() => updateReadingPlan(make('juz', [1], 3), { kind: 'juz', ids: [], cycleDays: 3 }, D0)).toThrow();
  });
});
