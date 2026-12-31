'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { upsertNote, type NotesByPage, type WordNote } from '@/lib/coran/notes';
import { pageKey, type Riwaya } from '@/lib/quran/riwaya';

interface NotesState {
  notes: NotesByPage;
  save: (page: number, note: WordNote, riwaya?: Riwaya) => void;
  remove: (page: number, word: string, riwaya?: Riwaya) => void;
}

/** Notes on words (key `qt:notes`, text only in the cloud snapshot; audio stays on the device, in IndexedDB). Private, never counted in the mastery rate. */
export const useNotesStore = create<NotesState>()(
  persist(
    (set) => ({
      notes: {},
      save: (page, note, riwaya) => set((s) => {
        const k = pageKey(riwaya, page);
        const list = upsertNote(s.notes[k] ?? [], note);
        const notes = { ...s.notes, [k]: list };
        if (!list.length) delete notes[k];
        return { notes };
      }),
      remove: (page, word, riwaya) => set((s) => {
        const k = pageKey(riwaya, page);
        const list = (s.notes[k] ?? []).filter((n) => n.word !== word);
        const notes = { ...s.notes, [k]: list };
        if (!list.length) delete notes[k];
        return { notes };
      }),
    }),
    { name: 'qt:notes', version: 1 }
  )
);
