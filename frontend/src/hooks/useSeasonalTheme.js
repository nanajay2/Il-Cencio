import { useEffect, useState } from 'react';
import { isXmasSeason, THEME_COLORS } from '../lib/theme.js';

function usePrefersDark() {
  const query = '(prefers-color-scheme: dark)';
  const [dark, setDark] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const mql = window.matchMedia?.(query);
    if (!mql) return;
    const onChange = e => setDark(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return dark;
}

// Tema natalizio: attivo da solo nel periodo delle feste, con la neve, nella
// variante chiara o scura in base al tema del telefono.
export function useSeasonalTheme() {
  const prefersDark = usePrefersDark();
  const xmas = isXmasSeason();
  const dark = xmas && prefersDark;
  const theme = !xmas ? 'default' : dark ? 'xmas-dark' : 'xmas-light';

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'default') delete root.dataset.theme;
    else root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
  }, [theme]);

  return { xmas, dark };
}
