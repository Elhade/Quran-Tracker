'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { cleanLabel, toggleFavoriteIn, upsertBookmark, type Bookmark, type FavoriteSurah, type Ribbon } from '@/lib/coran/bookmarks';
import type { Riwaya } from '@/lib/quran/riwaya';

interface BookmarksState {
  bookmarks: Bookmark[];
  favorites: FavoriteSurah[];
  /** automatic: where the reader stopped in this surah */
  stop: (surah: number, page: number, riwaya?: Riwaya) => void;
  rename: (id: string, label: string) => void;
  setRibbon: (id: string, ribbon: Ribbon) => void;
  remove: (id: string) => void;
  toggleFavorite: (surah: number, riwaya?: Riwaya) => void;
  relabelFavorite: (id: string, label: string) => void;
  removeFavorite: (id: string) => void;
}

export const useBookmarksStore = create<BookmarksState>()(
  persist(
    (set) => ({
      bookmarks: [],
      favorites: [],
      stop: (surah, page, riwaya) => set((s) => ({ bookmarks: upsertBookmark(s.bookmarks, { riwaya, surah, page, now: new Date().toISOString() }) })),
      rename: (id, label) => set((s) => ({ bookmarks: s.bookmarks.map((b) => (b.id === id ? { ...b, label: cleanLabel(label) } : b)) })),
      setRibbon: (id, ribbon) => set((s) => ({ bookmarks: s.bookmarks.map((b) => (b.id === id ? { ...b, ribbon } : b)) })),
      remove: (id) => set((s) => ({ bookmarks: s.bookmarks.filter((b) => b.id !== id) })),
      toggleFavorite: (surah, riwaya) => set((s) => ({ favorites: toggleFavoriteIn(s.favorites, { riwaya, surah, now: new Date().toISOString() }) })),
      relabelFavorite: (id, label) => set((s) => ({ favorites: s.favorites.map((f) => (f.id === id ? { ...f, label: cleanLabel(label) } : f)) })),
      removeFavorite: (id) => set((s) => ({ favorites: s.favorites.filter((f) => f.id !== id) })),
    }),
    { name: 'qt:bookmarks', version: 1 }
  )
);
