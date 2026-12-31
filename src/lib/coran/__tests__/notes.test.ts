import { describe, it, expect } from 'vitest';
import { upsertNote, cleanText, MAX_NOTE, notesOf, recorderMime, secondsLeft, type WordNote } from '../notes';

const n = (word: string, text = 'x', over: Partial<WordNote> = {}): WordNote => ({ id: word, word, text, date: '2027-01-01', ...over });

describe('word notes', () => {
  it('one note per word, the new one replaces the old', () => {
    const l = upsertNote(upsertNote([], n('2:1:1', 'a')), n('2:1:1', 'b'));
    expect(l).toHaveLength(1);
    expect(l[0].text).toBe('b');
  });
  it('an empty note removes the word note', () => {
    expect(upsertNote([n('2:1:1')], n('2:1:1', '  '))).toEqual([]);
    expect(upsertNote([], n('2:1:1', '', { audio: 'k' }))).toHaveLength(1);
  });
  it('text is cut at 280 characters', () => {
    expect(cleanText('x'.repeat(400))).toHaveLength(MAX_NOTE);
  });
  it('notes are per riwaya and page', () => {
    const by = { 'hafs:5': [n('2:1:1')], 'warsh:5': [n('2:1:2')] };
    expect(notesOf(by, undefined, 5)[0].word).toBe('2:1:1');
    expect(notesOf(by, 'warsh', 5)[0].word).toBe('2:1:2');
    expect(notesOf(by, undefined, 6)).toEqual([]);
  });
  it('recorder format and countdown', () => {
    expect(recorderMime((t) => t === 'audio/mp4')).toBe('audio/mp4');
    expect(recorderMime((t) => t.startsWith('audio/webm'))).toBe('audio/webm;codecs=opus');
    expect(recorderMime(() => false)).toBeUndefined();
    expect(secondsLeft(0)).toBe(60);
    expect(secondsLeft(59_100)).toBe(1);
    expect(secondsLeft(70_000)).toBe(0);
  });
});
