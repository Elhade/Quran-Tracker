// Notes on a word (spec V4 § 3.6). Pure rules.
import { pageKey, type Riwaya } from '@/lib/quran/riwaya';

export const MAX_NOTE = 280;
export const MAX_AUDIO_S = 60;

export interface WordNote {
  id: string;
  /** word id « surah:verse:position » */
  word: string;
  /** transcription or typed text, ≤ 280 */
  text: string;
  /** key of the audio in IndexedDB; absent = text only */
  audio?: string;
  seconds?: number;
  mime?: string;
  date: string;
}
export type NotesByPage = Record<string, WordNote[]>;

export const cleanText = (s: string) => s.slice(0, MAX_NOTE);

/** A note with neither text nor audio is nothing: it is dropped. */
export const isEmptyNote = (n: Pick<WordNote, 'text' | 'audio'>) => !n.text.trim() && !n.audio;

/** Insert or replace the note of a word (one note per word); an empty note removes it. */
export function upsertNote(list: WordNote[], note: WordNote): WordNote[] {
  const rest = list.filter((n) => n.word !== note.word);
  return isEmptyNote(note) ? rest : [...rest, { ...note, text: cleanText(note.text) }];
}

/** Same array every time when there is no note: a store selector must not return a new value on each call. */
const NONE: WordNote[] = [];
export const notesOf = (by: NotesByPage, riwaya: Riwaya | undefined, page: number): WordNote[] => by[pageKey(riwaya, page)] ?? NONE;

/** MIME type the recorder should ask for: Opus in WebM where supported (Chrome, Android, Firefox), else MP4 (Safari iOS). */
export function recorderMime(isSupported: (t: string) => boolean): string | undefined {
  return ['audio/webm;codecs=opus', 'audio/mp4'].find(isSupported);
}

/** Seconds left on the countdown, never below 0. */
export const secondsLeft = (elapsedMs: number) => Math.max(0, MAX_AUDIO_S - Math.floor(elapsedMs / 1000));
