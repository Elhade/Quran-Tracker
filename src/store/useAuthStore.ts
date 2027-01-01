'use client';
import { create } from 'zustand';
import type { User } from '@supabase/supabase-js';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export type AuthMode = 'connexion' | 'inscription' | 'oubli' | 'nouveau';

interface AuthState {
  user: User | null;
  /** true once the saved session has been read (avoids a flash of the logged-out UI) */
  ready: boolean;
  sync: { status: SyncStatus; error?: string; at?: string };
  /** which auth modal is open (null = closed) */
  modal: AuthMode | null;
  openAuth: (mode?: AuthMode) => void;
  closeAuth: () => void;
  setUser: (user: User | null) => void;
  setReady: () => void;
  setSync: (status: SyncStatus, error?: string, at?: string) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  ready: false,
  sync: { status: 'idle' },
  modal: null,
  openAuth: (mode = 'connexion') => set({ modal: mode }),
  closeAuth: () => set({ modal: null }),
  // signing in closes the dialog, except the choice of a new password (opened by the e-mail link, with a session)
  setUser: (user) => set((s) => ({ user, modal: user && s.modal !== 'nouveau' ? null : s.modal })),
  setReady: () => set({ ready: true }),
  setSync: (status, error, at) => set((s) => ({ sync: { status, error, at: at ?? s.sync.at } })),
}));
