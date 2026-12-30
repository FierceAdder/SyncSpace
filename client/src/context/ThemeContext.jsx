import { createContext, useContext, useState, useEffect } from 'react';
import { flushSync } from 'react-dom';
import { prefersReducedMotion } from '../utils/motion';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    // Read from localStorage on init — the blocking script in index.html
    // already set the correct data-theme before React loaded, so no flash.
    const saved = localStorage.getItem('syncspace_theme');
    if (saved) return saved;
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  });

  // Sync data-theme attribute on every theme change
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('syncspace_theme', theme);
  }, [theme]);

  // The new theme opens as a circle from the toggle that was pressed
  const toggleTheme = (e) => {
    const next = theme === 'dark' ? 'light' : 'dark';
    const root = document.documentElement;
    const apply = () => {
      root.setAttribute('data-theme', next);
      flushSync(() => setTheme(next));
    };
    if (!document.startViewTransition || prefersReducedMotion()) return apply();

    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    root.style.setProperty('--reveal-x', `${left + width / 2}px`);
    root.style.setProperty('--reveal-y', `${top + height / 2}px`);
    document.startViewTransition(apply);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
