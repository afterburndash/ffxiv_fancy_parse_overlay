import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SETTINGS_STORAGE_KEY } from '@/config/app';
import type { SimulationSpeed } from '@/core/models/combat';
import { DEFAULT_SIMULATION_SCENARIO_ID } from '@/mocks/fixtures/encounters';

export type ThemeId = 'abyss' | 'nebula' | 'frost';

/**
 * Orthogonal presentation axis. `standard` is the existing application
 * appearance. `graphic-realism` and `readout` are alternative visual systems
 * that consume the same combat data and view models.
 */
export type VisualMode = 'standard' | 'graphic-realism' | 'readout';
export type LayoutMode = 'compact' | 'expanded';
export type SourcePreference = 'auto' | 'live' | 'simulation';
export type OverlayFont = 'segoe' | 'bahnschrift' | 'consolas';
export type OverlayTextSize = 'small' | 'medium' | 'large' | 'xlarge';
export type OverlayDensity = 'compact' | 'standard' | 'roomy';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  swatches: readonly string[];
}

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: 'abyss',
    name: 'Abyss',
    description: 'Cyan on deep charcoal',
    swatches: ['#0a0f16', '#7ee7f5', '#4f8fe8'],
  },
  {
    id: 'nebula',
    name: 'Nebula',
    description: 'Violet on midnight',
    swatches: ['#0d0b16', '#b79cff', '#7c6cf0'],
  },
  {
    id: 'frost',
    name: 'Frost',
    description: 'Ice blue on slate',
    swatches: ['#091018', '#8fc9ff', '#5aa2e8'],
  },
];

export interface VisualModeDefinition {
  id: VisualMode;
  name: string;
  description: string;
}

export const VISUAL_MODES: readonly VisualModeDefinition[] = [
  {
    id: 'standard',
    name: 'Standard',
    description: 'The original dashboard and overlay presentation.',
  },
  {
    id: 'graphic-realism',
    name: 'Graphic Realism',
    description: 'Instrument-like layout, restrained color, solid typography.',
  },
  {
    id: 'readout',
    name: 'Readout',
    description: 'Chart-led layout, quiet rows, one accent.',
  },
];

export interface DisplaySettings {
  theme: ThemeId;
  /** Presentation mode. Independent of the accent palette in `theme`. */
  visualMode: VisualMode;
  layout: LayoutMode;
  sourcePreference: SourcePreference;
  showHps: boolean;
  showDamagePercent: boolean;
  showDamageTaken: boolean;
  showDeaths: boolean;
  showDamageBars: boolean;
  showTrend: boolean;
  simulationScenarioId: string;
  simulationSpeed: SimulationSpeed;
  /** Compact overlay-only preferences. */
  overlayShowShare: boolean;
  overlayShowBars: boolean;
  overlayShowFooter: boolean;
  overlayFont: OverlayFont;
  overlayTextSize: OverlayTextSize;
  overlayDensity: OverlayDensity;
  /** Percent values (0–100). Background is limited in the UI. */
  overlayBackgroundOpacity: number;
  overlayBarOpacity: number;
  overlayChromeOpacity: number;
}

interface SettingsActions {
  setTheme(theme: ThemeId): void;
  setVisualMode(mode: VisualMode): void;
  setLayout(layout: LayoutMode): void;
  setSourcePreference(preference: SourcePreference): void;
  setSimulationScenario(id: string): void;
  setSimulationSpeed(speed: SimulationSpeed): void;
  setOverlayFont(font: OverlayFont): void;
  setOverlayTextSize(size: OverlayTextSize): void;
  setOverlayDensity(density: OverlayDensity): void;
  setOverlayOpacity(
    key:
      | 'overlayBackgroundOpacity'
      | 'overlayBarOpacity'
      | 'overlayChromeOpacity',
    value: number,
  ): void;
  toggleSetting(
    key:
      | 'showHps'
      | 'showDamagePercent'
      | 'showDamageTaken'
      | 'showDeaths'
      | 'showDamageBars'
      | 'showTrend'
      | 'overlayShowShare'
      | 'overlayShowBars'
      | 'overlayShowFooter',
  ): void;
}

export type SettingsStore = DisplaySettings & SettingsActions;

export const DEFAULT_SETTINGS: DisplaySettings = {
  theme: 'abyss',
  visualMode: 'standard',
  layout: 'expanded',
  sourcePreference: 'auto',
  showHps: true,
  showDamagePercent: true,
  showDamageTaken: true,
  showDeaths: true,
  showDamageBars: true,
  showTrend: true,
  simulationScenarioId: DEFAULT_SIMULATION_SCENARIO_ID,
  simulationSpeed: 1,
  overlayShowShare: true,
  overlayShowBars: true,
  overlayShowFooter: true,
  overlayFont: 'segoe',
  overlayTextSize: 'large',
  overlayDensity: 'compact',
  overlayBackgroundOpacity: 92,
  overlayBarOpacity: 100,
  overlayChromeOpacity: 20,
};

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,

      setTheme: (theme) => set({ theme }),
      setVisualMode: (visualMode) => set({ visualMode }),
      setLayout: (layout) => set({ layout }),
      setSourcePreference: (sourcePreference) => set({ sourcePreference }),
      setSimulationScenario: (simulationScenarioId) =>
        set({ simulationScenarioId }),
      setSimulationSpeed: (simulationSpeed) => set({ simulationSpeed }),
      setOverlayFont: (overlayFont) => set({ overlayFont }),
      setOverlayTextSize: (overlayTextSize) => set({ overlayTextSize }),
      setOverlayDensity: (overlayDensity) => set({ overlayDensity }),
      setOverlayOpacity: (key, value) =>
        set({
          [key]: Math.min(100, Math.max(0, Math.round(value))),
        } as Pick<SettingsStore, typeof key>),
      toggleSetting: (key) =>
        set((state) => ({ [key]: !state[key] }) as Pick<SettingsStore, typeof key>),
    }),
    {
      name: SETTINGS_STORAGE_KEY,
      version: 1,
      partialize: (state): DisplaySettings => ({
        theme: state.theme,
        visualMode: state.visualMode,
        layout: state.layout,
        sourcePreference: state.sourcePreference,
        showHps: state.showHps,
        showDamagePercent: state.showDamagePercent,
        showDamageTaken: state.showDamageTaken,
        showDeaths: state.showDeaths,
        showDamageBars: state.showDamageBars,
        showTrend: state.showTrend,
        simulationScenarioId: state.simulationScenarioId,
        simulationSpeed: state.simulationSpeed,
        overlayShowShare: state.overlayShowShare,
        overlayShowBars: state.overlayShowBars,
        overlayShowFooter: state.overlayShowFooter,
        overlayFont: state.overlayFont,
        overlayTextSize: state.overlayTextSize,
        overlayDensity: state.overlayDensity,
        overlayBackgroundOpacity: state.overlayBackgroundOpacity,
        overlayBarOpacity: state.overlayBarOpacity,
        overlayChromeOpacity: state.overlayChromeOpacity,
      }),
    },
  ),
);
