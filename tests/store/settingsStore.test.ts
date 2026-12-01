import { beforeEach, describe, expect, it } from 'vitest';
import { SETTINGS_STORAGE_KEY } from '@/config/app';
import {
  DEFAULT_SETTINGS,
  VISUAL_MODES,
  useSettingsStore,
} from '@/store/settingsStore';

describe('settingsStore overlay preferences', () => {
  beforeEach(() => {
    useSettingsStore.setState(DEFAULT_SETTINGS);
  });

  it('defaults to a narrow overlay with share and bars', () => {
    const state = useSettingsStore.getState();

    expect(state.overlayShowShare).toBe(true);
    expect(state.overlayShowBars).toBe(true);
    expect(state.overlayShowFooter).toBe(true);
    expect(state.overlayFont).toBe('segoe');
    expect(state.overlayTextSize).toBe('large');
    expect(state.overlayDensity).toBe('compact');
    expect(state.overlayBackgroundOpacity).toBe(92);
    expect(state.overlayBarOpacity).toBe(65);
    expect(state.overlayChromeOpacity).toBe(20);
  });

  it('stores compact overlay typeface and text size', () => {
    const store = useSettingsStore.getState();

    store.setOverlayFont('consolas');
    store.setOverlayTextSize('xlarge');

    const state = useSettingsStore.getState();
    expect(state.overlayFont).toBe('consolas');
    expect(state.overlayTextSize).toBe('xlarge');
  });

  it('stores overlay row density independently of text size', () => {
    const store = useSettingsStore.getState();

    store.setOverlayDensity('roomy');

    const state = useSettingsStore.getState();
    expect(state.overlayDensity).toBe('roomy');
    expect(state.overlayTextSize).toBe('large');
  });

  it('stores and clamps overlay opacity percentages', () => {
    const store = useSettingsStore.getState();

    store.setOverlayOpacity('overlayBackgroundOpacity', 60);
    store.setOverlayOpacity('overlayBarOpacity', 45);
    store.setOverlayOpacity('overlayChromeOpacity', 140);
    store.setOverlayOpacity('overlayBarOpacity', -20);

    const state = useSettingsStore.getState();
    expect(state.overlayBackgroundOpacity).toBe(60);
    expect(state.overlayBarOpacity).toBe(0);
    expect(state.overlayChromeOpacity).toBe(100);
  });

  it('toggles compact overlay columns independently from the dashboard', () => {
    const store = useSettingsStore.getState();

    store.toggleSetting('overlayShowShare');
    store.toggleSetting('overlayShowBars');
    store.toggleSetting('overlayShowFooter');

    const state = useSettingsStore.getState();
    expect(state.overlayShowShare).toBe(false);
    expect(state.overlayShowBars).toBe(false);
    expect(state.overlayShowFooter).toBe(false);

    // Dashboard defaults are untouched.
    expect(state.showHps).toBe(DEFAULT_SETTINGS.showHps);
    expect(state.showDamagePercent).toBe(DEFAULT_SETTINGS.showDamagePercent);
    expect(state.showDamageBars).toBe(DEFAULT_SETTINGS.showDamageBars);
  });

  it('defaults to the full table with an abbreviated-name split view', () => {
    const state = useSettingsStore.getState();

    expect(state.overlayView).toBe('table');
    expect(state.overlaySplitNames).toBe('short');
    expect(state.overlayTrendMetric).toBe('personal');
    expect(state.overlayTrendMode).toBe('total');
    expect(state.overlayTrendScope).toBe('combined');
  });

  it('stores the split view and its chart controls', () => {
    const store = useSettingsStore.getState();

    store.setOverlayView('split');
    store.setOverlaySplitNames('initials');
    store.setOverlayTrendMetric('raid');
    store.setOverlayTrendMode('current');
    store.setOverlayTrendScope('members');

    const persisted = JSON.parse(
      localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}',
    ).state;
    expect(persisted).toMatchObject({
      overlayView: 'split',
      overlaySplitNames: 'initials',
      overlayTrendMetric: 'raid',
      overlayTrendMode: 'current',
      overlayTrendScope: 'members',
    });
  });

  it('defaults to the standard visual presentation', () => {
    expect(DEFAULT_SETTINGS.visualMode).toBe('standard');
    expect(useSettingsStore.getState().visualMode).toBe('standard');
  });

  it('registers four toggleable presentations', () => {
    expect(VISUAL_MODES.map((mode) => mode.id)).toEqual([
      'standard',
      'graphic-realism',
      'readout',
      'cockpit',
    ]);

    useSettingsStore.getState().setVisualMode('readout');
    expect(useSettingsStore.getState().visualMode).toBe('readout');
  });

  it('stores visual mode independently of the accent palette', () => {
    const store = useSettingsStore.getState();

    store.setVisualMode('graphic-realism');
    expect(useSettingsStore.getState().visualMode).toBe('graphic-realism');
    expect(useSettingsStore.getState().theme).toBe('abyss');

    store.setTheme('frost');
    expect(useSettingsStore.getState().theme).toBe('frost');
    expect(useSettingsStore.getState().visualMode).toBe('graphic-realism');
  });

  it('persists the selected visual presentation', () => {
    useSettingsStore.getState().setVisualMode('graphic-realism');

    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw ?? '{}').state.visualMode).toBe('graphic-realism');
  });

  it('persists every default setting and no actions', () => {
    useSettingsStore.getState().setTheme('frost');

    const persisted = JSON.parse(
      localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}',
    ).state;
    expect(Object.keys(persisted).sort()).toEqual(
      Object.keys(DEFAULT_SETTINGS).sort(),
    );
  });
});
