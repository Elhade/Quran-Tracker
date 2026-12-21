import { describe, it, expect } from 'vitest';
import { formatCompact, formatDayMonth, formatWeekdayDay } from '../schedule';
import { groupEmptyDays, latePlannedLabel } from '../program-view';

const slot = (date: string, empty: boolean) => ({ date, empty, data: null });

describe('programme de révision : affichage', () => {
  it('regroupe les jours vides consécutifs, laisse un jour vide isolé', () => {
    const out = groupEmptyDays([slot('2026-12-21', false), slot('2026-12-22', true), slot('2026-12-23', false), slot('2026-12-24', true), slot('2026-12-25', true), slot('2026-12-26', true)]);
    expect(out.map((g) => g.kind)).toEqual(['day', 'day', 'day', 'empty']);
    expect(out[3]).toEqual({ kind: 'empty', from: '2026-12-24', to: '2026-12-26' });
  });

  it('une liste sans jour vide est inchangée', () => {
    expect(groupEmptyDays([slot('2026-12-21', false), slot('2026-12-22', false)]).every((g) => g.kind === 'day')).toBe(true);
  });

  it('dit où un retard est prévu', () => {
    expect(latePlannedLabel('2026-12-21', '2026-12-21')).toBe('prévue aujourd’hui');
    expect(latePlannedLabel('2026-12-22', '2026-12-21')).toBe('prévue le 22/12');
  });

  it('formate les dates courtes', () => {
    expect(formatCompact('2026-12-21')).toBe('lun. 21 déc.');
    expect(formatDayMonth('2027-01-09')).toBe('09/01');
    expect(formatWeekdayDay('2026-12-22')).toBe('mar. 22');
  });
});
