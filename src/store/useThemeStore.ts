'use client';
import { create } from 'zustand';
import { THEME_KEY, applyTheme, readTheme, type Theme } from '@/lib/theme';

interface ThemeState {
  theme: Theme;
  /** false until the saved choice has been read: before that `theme` is only the default */
  ready: boolean;
  /** Read the saved choice once the page is on screen (never during the server render). */
  hydrate: () => void;
  setTheme: (theme: Theme) => void;
}

// A bare string, not the JSON of a persist middleware: the inline script of the layout reads the same key before React runs.
export const useThemeStore = create<ThemeState>()((set) => ({
  theme: 'system',
  ready: false,
  hydrate: () => set({ theme: readTheme(), ready: true }),
  setTheme: (theme) => {
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* private mode: the choice lasts for this visit only */ }
    applyTheme(theme);
    set({ theme, ready: true });
  },
}));
