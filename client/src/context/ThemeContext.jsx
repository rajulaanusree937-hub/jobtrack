import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'jobtrack-theme';
const validThemes = ['light', 'dark'];

const getSystemTheme = () =>
  window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

const getSavedTheme = () => {
  try {
    const savedTheme = window.localStorage.getItem(STORAGE_KEY);
    return validThemes.includes(savedTheme) ? savedTheme : null;
  } catch {
    return null;
  }
};

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => getSavedTheme() || getSystemTheme());

  const setTheme = useCallback((nextTheme) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch {
      // Storage blocked (e.g. some private-browsing modes): the theme still
      // changes, it just isn't remembered after a reload.
    }
    setThemeState(nextTheme);
  }, []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const applyTheme = (nextTheme) => {
      if (nextTheme === 'dark') root.dataset.theme = 'dark';
      else delete root.dataset.theme;
    };

    applyTheme(theme);

    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mediaQuery) return undefined;

    const handleSystemThemeChange = (event) => {
      if (!getSavedTheme()) {
        const nextTheme = event.matches ? 'dark' : 'light';
        setThemeState(nextTheme);
        applyTheme(nextTheme);
      }
    };

    mediaQuery.addEventListener('change', handleSystemThemeChange);
    return () => mediaQuery.removeEventListener('change', handleSystemThemeChange);
  }, [theme]);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>');
  return context;
}
