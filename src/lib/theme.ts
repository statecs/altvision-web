import { useCallback, useEffect, useState } from 'react';

// Light, dark, or follow the system. The inline script in public/index.html
// applies the same rule before the first paint; this keeps it up to date.
export type ThemeChoice = 'system' | 'light' | 'dark';

const KEY = 'altvision_theme';
const THEME_COLOR = { light: '#F4F7FC', dark: '#0E1522' };
const systemQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

const readChoice = (): ThemeChoice => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch (e) {}
  return 'system';
};

const apply = (choice: ThemeChoice) => {
  const dark = choice === 'dark' || (choice === 'system' && systemQuery().matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? THEME_COLOR.dark : THEME_COLOR.light);
};

export const useTheme = () => {
  const [choice, setChoice] = useState<ThemeChoice>(readChoice);

  useEffect(() => {
    apply(choice);
    if (choice !== 'system') return;
    // Follow the system while it changes (e.g. automatic dark mode at night)
    const query = systemQuery();
    const onChange = () => apply('system');
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [choice]);

  // Another tab changed the theme
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setChoice(readChoice());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const choose = useCallback((next: ThemeChoice) => {
    try {
      if (next === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch (e) {}
    setChoice(next);
  }, []);

  return { choice, choose };
};

// Whether the dark theme is showing right now, following the class on <html>
// whoever changes it (the theme button, the system, another tab)
export const useIsDark = () => {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    const html = document.documentElement;
    const update = () => setDark(html.classList.contains('dark'));
    const observer = new MutationObserver(update);
    observer.observe(html, { attributes: true, attributeFilter: ['class'] });
    // The class may have changed between the first render and now
    update();
    return () => observer.disconnect();
  }, []);
  return dark;
};

// The illustrations have a -dark.svg twin, made by scripts/illustrations.py
export const themedSrc = (src: string, dark: boolean) =>
  dark && src.startsWith('/illustrations/') ? src.replace(/\.svg$/, '-dark.svg') : src;
