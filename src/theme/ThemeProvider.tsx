import { useEffect, useMemo, type ReactNode } from 'react';
import { useSettingsStore } from '@/store/settingsStore';
import { GRAPHIC_REALISM_CSS } from './graphicRealismTokens';
import { ThemeContext, type ThemeContextValue } from './themeContext';

/**
 * Owns the document-level theme attributes and the Graphic Realism token
 * stylesheet. Both entry points mount this provider so the compact overlay and
 * dashboard read the same visual state from the same persisted settings store.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const palette = useSettingsStore((state) => state.theme);
  const visualMode = useSettingsStore((state) => state.visualMode);

  useEffect(() => {
    document.documentElement.dataset.theme = palette;
  }, [palette]);

  useEffect(() => {
    document.documentElement.dataset.visual = visualMode;
  }, [visualMode]);

  useEffect(() => {
    let style = document.getElementById(
      'gr-theme-tokens',
    ) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement('style');
      style.id = 'gr-theme-tokens';
      document.head.appendChild(style);
    }
    style.textContent = GRAPHIC_REALISM_CSS;
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      palette,
      visualMode,
      isGraphicRealism: visualMode === 'graphic-realism',
    }),
    [palette, visualMode],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}
