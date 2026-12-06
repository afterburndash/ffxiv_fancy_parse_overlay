import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SETTINGS_STORAGE_KEY } from '@/config/app';
import type { SimulationSpeed } from '@/core/models/combat';
import type { NameStyle } from '@/core/combat/displayName';
import type {
  DpsChartScope,
  DpsMetric,
  DpsTrendMode,
} from '@/core/combat/dpsSeries';
import { DEFAULT_SIMULATION_SCENARIO_ID } from '@/mocks/fixtures/encounters';

export type ThemeId = 'abyss' | 'nebula' | 'frost';

/**
 * Orthogonal presentation axis. `standard` is the existing application
 * appearance. `graphic-realism` and `readout` are alternative visual systems
 * that consume the same combat data and view models.
 */
export type VisualMode = 'standard' | 'graphic-realism' | 'readout' | 'cockpit';
export type LayoutMode = 'compact' | 'expanded';
export type SourcePreference = 'auto' | 'live' | 'simulation';
export type OverlayFont = 'segoe' | 'bahnschrift' | 'consolas';
export type OverlayTextSize = 'small' | 'medium' | 'large' | 'xlarge';
export type OverlayDensity = 'compact' | 'standard' | 'roomy';
/** Standard overlay: the full stat table, or a slim ladder beside the DPS chart. */
export type OverlayView = 'table' | 'split';

interface ThemeDefinition {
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

interface VisualModeDefinition {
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
  {
    id: 'cockpit',
    name: 'Cockpit',
    description: 'DPS ladder: neutral bars, job-colour edge, you pinned.',
  },
];

interface DisplaySettings {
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
  /** In dungeons, show every pull since entering combined instead of the latest pull. */
  dungeonRunTotals: boolean;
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
  /** Standard overlay only: `split` pairs a slim ladder with the DPS chart. */
  overlayView: OverlayView;
  overlaySplitNames: NameStyle;
  /** DPS chart controls for the split view (same options as the dashboard). */
  overlayTrendMetric: DpsMetric;
  overlayTrendMode: DpsTrendMode;
  overlayTrendScope: DpsChartScope;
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
  setOverlayView(view: OverlayView): void;
  setOverlaySplitNames(style: NameStyle): void;
  setOverlayTrendMetric(metric: DpsMetric): void;
  setOverlayTrendMode(mode: DpsTrendMode): void;
  setOverlayTrendScope(scope: DpsChartScope): void;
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
      | 'dungeonRunTotals'
      | 'overlayShowShare'
      | 'overlayShowBars'
      | 'overlayShowFooter',
  ): void;
}

type SettingsStore = DisplaySettings & SettingsActions;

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
  dungeonRunTotals: true,
  simulationScenarioId: DEFAULT_SIMULATION_SCENARIO_ID,
  simulationSpeed: 1,
  overlayShowShare: true,
  overlayShowBars: true,
  overlayShowFooter: true,
  overlayFont: 'segoe',
  overlayTextSize: 'large',
  overlayDensity: 'compact',
  overlayBackgroundOpacity: 92,
  overlayBarOpacity: 65,
  overlayChromeOpacity: 20,
  overlayView: 'table',
  overlaySplitNames: 'short',
  overlayTrendMetric: 'personal',
  overlayTrendMode: 'total',
  overlayTrendScope: 'combined',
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
      setOverlayView: (overlayView) => set({ overlayView }),
      setOverlaySplitNames: (overlaySplitNames) => set({ overlaySplitNames }),
      setOverlayTrendMetric: (overlayTrendMetric) =>
        set({ overlayTrendMetric }),
      setOverlayTrendMode: (overlayTrendMode) => set({ overlayTrendMode }),
      setOverlayTrendScope: (overlayTrendScope) => set({ overlayTrendScope }),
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
      // Persist exactly the DEFAULT_SETTINGS keys so a new setting cannot be forgotten.
      partialize: (state): DisplaySettings =>
        Object.fromEntries(
          Object.keys(DEFAULT_SETTINGS).map((key) => [
            key,
            state[key as keyof DisplaySettings],
          ]),
        ) as unknown as DisplaySettings,
    },
  ),
);
