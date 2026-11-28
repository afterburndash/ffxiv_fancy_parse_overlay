import { createContext, useContext } from 'react';
import type { VisualMode } from '@/store/settingsStore';

export interface ThemeContextValue {
  /** Accent palette selected in settings (`abyss` / `nebula` / `frost`). */
  palette: string;
  /** Presentation mode. Standard keeps the baseline appearance. */
  visualMode: VisualMode;
  isGraphicRealism: boolean;
}

export const ThemeContext = createContext<ThemeContextValue>({
  palette: 'abyss',
  visualMode: 'standard',
  isGraphicRealism: false,
});

export function useThemePresentation(): ThemeContextValue {
  return useContext(ThemeContext);
}
