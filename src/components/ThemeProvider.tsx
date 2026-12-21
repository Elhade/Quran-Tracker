'use client';
import { useEffect } from 'react';
import { applyTheme } from '@/lib/theme';
import { useThemeStore } from '@/store/useThemeStore';

/** Keeps <html> in line with the theme: reads the saved choice, follows the phone setting while on « Système », syncs other tabs. */
export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useThemeStore((s) => s.theme);
  const ready = useThemeStore((s) => s.ready);

  useEffect(() => {
    useThemeStore.getState().hydrate();
    const onStorage = (e: StorageEvent) => { if (e.key === 'qt:theme') useThemeStore.getState().hydrate(); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    applyTheme(theme);
    if (theme !== 'system') return;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [theme, ready]);

  return <>{children}</>;
}
