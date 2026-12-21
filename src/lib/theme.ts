// Thème de l'application : choix de l'utilisateur (clair, sombre ou celui du système) et sa traduction sur <html>.
// Le script de app/layout.tsx applique le même calcul avant le premier rendu, pour éviter le flash.

export type Theme = 'light' | 'dark' | 'system';
export const THEME_KEY = 'qt:theme';
export const THEMES: Theme[] = ['light', 'dark', 'system'];

/** Value of the theme-color metas (browser bar): a meta cannot read CSS variables, so these follow `--qt-chrome`. */
export const THEME_COLORS = { light: '#0f4a3a', dark: '#0f241d' } as const;

export function readTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch {
    return 'system';
  }
}

export function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** True when the interface is dark for this choice. */
export const isDark = (theme: Theme): boolean => theme === 'dark' || (theme === 'system' && systemPrefersDark());

/**
 * Put the theme on <html> (class + color-scheme) and align the theme-color metas: a forced choice must win over the
 * media-specific metas of the layout, `system` gives each its own value.
 */
export function applyTheme(theme: Theme): void {
  const dark = isDark(theme);
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';

  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    const own = (m.media || '').includes('dark') ? 'dark' : (m.media || '').includes('light') ? 'light' : dark ? 'dark' : 'light';
    m.content = THEME_COLORS[theme === 'system' ? own : dark ? 'dark' : 'light'];
  });
}
