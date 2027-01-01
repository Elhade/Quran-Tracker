import { describe, it, expect } from 'vitest';
import { audioByPage, clampDuration, fileExt, mmss, rankStudentPages, unheard, nextSpeed, type AudioMsg } from '../audio-rules';

const a = (over: Partial<AudioMsg>): AudioMsg => ({ id: 'x', link_id: 'l', from_id: 'p', to_id: 'e', riwaya: 'hafs', page: 1, word: null, kind: 'lecture', mime: 'audio/webm', duration_s: 5, storage_path: 'p', created_at: '', heard_at: null, ...over });

describe('audio rules', () => {
  it('a recording lasts 1 to 60 seconds', () => { expect(clampDuration(61)).toBe(60); expect(clampDuration(0.2)).toBe(1); expect(clampDuration(12.4)).toBe(12); });
  it('extension follows the format', () => { expect(fileExt('audio/mp4')).toBe('m4a'); expect(fileExt('audio/webm;codecs=opus')).toBe('webm'); });
  it('mm:ss', () => { expect(mmss(42)).toBe('0:42'); expect(mmss(60)).toBe('1:00'); });
  it('badge counts only audios received and not heard', () => {
    expect(unheard([a({}), a({ heard_at: 'x' }), a({ to_id: 'p' })], 'e')).toBe(1);
  });
  it('speed cycles 0.75 → 1 → 1.25', () => { expect(nextSpeed(0.75)).toBe(1); expect(nextSpeed(1.25)).toBe(0.75); });
});

describe('fiche élève : audios par page', () => {
  const msg = (page: number, to: string, heard: string | null = null) => ({ page, to_id: to, heard_at: heard }) as AudioMsg;

  it('compte les audios et les non écoutés qui me sont destinés', () => {
    const by = audioByPage([msg(3, 'moi'), msg(3, 'moi', '2027-01-01'), msg(3, 'autre'), msg(5, 'autre')], 'moi');
    expect(by.get(3)).toEqual({ total: 3, unheard: 1 });
    expect(by.get(5)).toEqual({ total: 1, unheard: 0 });
  });

  it('met les non écoutés en tête, puis la maîtrise, puis les pages sans tracé', () => {
    const mastery = new Map([[1, { percent: 95 }], [2, { percent: 60 }]]);
    const audios = new Map([[7, { total: 1, unheard: 0 }], [1, { total: 1, unheard: 1 }]]);
    expect(rankStudentPages(mastery, audios).map((p) => p.page)).toEqual([1, 2, 7]);
  });
});
