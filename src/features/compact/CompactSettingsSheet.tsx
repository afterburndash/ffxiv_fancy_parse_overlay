import {
  ALargeSmall,
  Check,
  Columns2,
  Contrast,
  Copy,
  ExternalLink,
  FlaskConical,
  LayoutList,
  Palette,
  RefreshCw,
  Rows3,
  SlidersHorizontal,
  Type,
  Waypoints,
  X,
} from 'lucide-react';
import {
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useModalBehavior } from '@/components/ui/useModalBehavior';
import {
  isEmbeddedOverlayBrowser,
  openWebsiteWithWs,
} from '@/integrations/overlayplugin/events';
import { SIMULATION_SCENARIOS } from '@/mocks/fixtures/encounters';
import { buildAbsolutePageHref, openPageInNewWindow } from '@/lib/pages';
import { copyTextToClipboard } from '@/lib/clipboard';
import { formatDuration } from '@/lib/format';
import {
  THEMES,
  type OverlayDensity,
  type OverlayFont,
  type OverlayTextSize,
  type OverlayView,
} from '@/store/settingsStore';
import type { NameStyle } from '@/core/combat/displayName';
import { APP_VERSION } from '@/config/app';
import {
  SOURCE_OPTIONS,
  useSourceControls,
  VISUAL_MODE_OPTIONS,
} from '@/features/settings/useSourceControls';
import { useSettingsStore } from '@/store/settingsStore';
import { useCombatStore } from '@/store/combatStore';

interface CompactSettingsSheetProps {
  open: boolean;
  onClose: () => void;
}

const COLUMN_TOGGLES = [
  {
    key: 'overlayShowShare' as const,
    label: 'Damage share',
    description: 'Show each member’s share of total damage.',
  },
  {
    key: 'overlayShowBars' as const,
    label: 'Damage bars',
    description: 'Draw a subtle relative-damage bar.',
  },
  {
    key: 'overlayShowFooter' as const,
    label: 'Footer',
    description: 'Show party count, raid DPS, and simulation controls.',
  },
  {
    key: 'dungeonRunTotals' as const,
    label: 'Dungeon run totals',
    description: 'In dungeons, add up every pull since entering.',
  },
] as const;

const FONT_OPTIONS: readonly {
  value: OverlayFont;
  label: string;
  stack: string;
}[] = [
  {
    value: 'segoe',
    label: 'Segoe UI',
    stack: "'Segoe UI', system-ui, sans-serif",
  },
  {
    value: 'bahnschrift',
    label: 'Bahnschrift',
    stack: "Bahnschrift, 'Segoe UI', sans-serif",
  },
  {
    value: 'consolas',
    label: 'Consolas',
    stack: "Consolas, 'Cascadia Mono', monospace",
  },
];

const TEXT_SIZE_OPTIONS: readonly {
  value: OverlayTextSize;
  label: string;
  ariaLabel: string;
}[] = [
  { value: 'small', label: 'S', ariaLabel: 'Small overlay text' },
  { value: 'medium', label: 'M', ariaLabel: 'Medium overlay text' },
  { value: 'large', label: 'L', ariaLabel: 'Large overlay text' },
  { value: 'xlarge', label: 'XL', ariaLabel: 'Extra large overlay text' },
];

const DENSITY_OPTIONS: readonly {
  value: OverlayDensity;
  label: string;
  ariaLabel: string;
}[] = [
  { value: 'compact', label: 'Compact', ariaLabel: 'Compact row density' },
  { value: 'standard', label: 'Standard', ariaLabel: 'Standard row density' },
  { value: 'roomy', label: 'Roomy', ariaLabel: 'Roomy row density' },
];

const VIEW_OPTIONS: readonly {
  value: OverlayView;
  label: string;
  ariaLabel: string;
}[] = [
  { value: 'table', label: 'Full table', ariaLabel: 'Full stat table view' },
  {
    value: 'split',
    label: 'Split + chart',
    ariaLabel: 'Split view with DPS chart',
  },
];

const SPLIT_NAME_OPTIONS: readonly {
  value: NameStyle;
  label: string;
  ariaLabel: string;
}[] = [
  { value: 'full', label: 'Full', ariaLabel: 'Show full names in split view' },
  {
    value: 'short',
    label: 'Aria V.',
    ariaLabel: 'Abbreviate names in split view',
  },
  {
    value: 'initials',
    label: 'AV',
    ariaLabel: 'Show name initials in split view',
  },
  { value: 'hidden', label: 'None', ariaLabel: 'Hide names in split view' },
];

const OPACITY_CONTROLS = [
  {
    key: 'overlayBackgroundOpacity' as const,
    label: 'Background',
    description: 'Panel surface',
    min: 20,
    ariaLabel: 'Background opacity',
  },
  {
    key: 'overlayBarOpacity' as const,
    label: 'Damage bars',
    description: 'Job-colored shading',
    min: 0,
    ariaLabel: 'Damage bar opacity',
  },
  {
    key: 'overlayChromeOpacity' as const,
    label: 'Header & footer',
    description: 'Top and bottom shading',
    min: 0,
    ariaLabel: 'Header and footer opacity',
  },
] as const;

function SettingsSection({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description: string;
  icon: typeof Palette;
  children: ReactNode;
}) {
  return (
    <section className="ol-settings-section">
      <div className="ol-settings-section-head">
        <div className="ol-settings-section-icon">
          <Icon aria-hidden="true" />
        </div>
        <div>
          <h3 className="ol-settings-section-title">{title}</h3>
          <p className="ol-settings-section-description">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

export function CompactSettingsSheet({
  open,
  onClose,
}: CompactSettingsSheetProps) {
  // Visible text, not a tooltip: OverlayPlugin's CEF window renders no native tooltips.
  const transport = useCombatStore((state) => state.connection.transport);
  const {
    theme,
    visualMode,
    sourcePreference,
    simulationScenarioId,
    overlayShowShare,
    overlayShowBars,
    overlayShowFooter,
    dungeonRunTotals,
    overlayFont,
    overlayTextSize,
    overlayDensity,
    overlayBackgroundOpacity,
    overlayBarOpacity,
    overlayChromeOpacity,
    overlayView,
    overlaySplitNames,
    setTheme,
    setVisualMode,
    setOverlayFont,
    setOverlayTextSize,
    setOverlayDensity,
    setOverlayView,
    setOverlaySplitNames,
    setOverlayOpacity,
    toggleSetting,
  } = useSettingsStore(
    useShallow((state) => ({
      theme: state.theme,
      visualMode: state.visualMode,
      sourcePreference: state.sourcePreference,
      simulationScenarioId: state.simulationScenarioId,
      overlayShowShare: state.overlayShowShare,
      overlayShowBars: state.overlayShowBars,
      overlayShowFooter: state.overlayShowFooter,
      dungeonRunTotals: state.dungeonRunTotals,
      overlayFont: state.overlayFont,
      overlayTextSize: state.overlayTextSize,
      overlayDensity: state.overlayDensity,
      overlayBackgroundOpacity: state.overlayBackgroundOpacity,
      overlayBarOpacity: state.overlayBarOpacity,
      overlayChromeOpacity: state.overlayChromeOpacity,
      overlayView: state.overlayView,
      overlaySplitNames: state.overlaySplitNames,
      setTheme: state.setTheme,
      setVisualMode: state.setVisualMode,
      setOverlayFont: state.setOverlayFont,
      setOverlayTextSize: state.setOverlayTextSize,
      setOverlayDensity: state.setOverlayDensity,
      setOverlayView: state.setOverlayView,
      setOverlaySplitNames: state.setOverlaySplitNames,
      setOverlayOpacity: state.setOverlayOpacity,
      toggleSetting: state.toggleSetting,
    })),
  );
  const {
    reconnecting,
    handleReconnect,
    handleSourceChange,
    handleScenarioChange,
  } = useSourceControls();
  const [copyState, setCopyState] = useState<
    'idle' | 'opened' | 'copied' | 'error'
  >(
    'idle',
  );
  const closeRef = useRef<HTMLButtonElement>(null);
  const dashboardUrlRef = useRef<HTMLTextAreaElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalBehavior(open, onClose, dialogRef, closeRef);

  const embeddedCef = isEmbeddedOverlayBrowser();
  const dashboardUrl = useMemo(
    () =>
      buildAbsolutePageHref(
        'index.html',
        window.location.search,
        window.location.href,
        { defaultOverlayWs: 'ws://127.0.0.1:10501/ws' },
      ),
    [],
  );

  if (!open) return null;

  const toggleValues = {
    overlayShowShare,
    overlayShowBars,
    overlayShowFooter,
    dungeonRunTotals,
  };

  const opacityValues = {
    overlayBackgroundOpacity,
    overlayBarOpacity,
    overlayChromeOpacity,
  };

  const handleDashboardAction = async () => {
    if (!embeddedCef) {
      openPageInNewWindow('index.html');
      return;
    }

    // OverlayPlugin appends its own OVERLAY_WS, so pass the bare dashboard URL.
    const opened = await openWebsiteWithWs(
      buildAbsolutePageHref('index.html', '', window.location.href),
    );
    if (opened) {
      setCopyState('opened');
      return;
    }

    const copied = await copyTextToClipboard(dashboardUrl);
    if (copied) {
      setCopyState('copied');
      return;
    }

    // Leave the URL selected so the user can finish with Ctrl+C. This is the
    // reliable fallback if the embedded CEF blocks both clipboard paths.
    dashboardUrlRef.current?.focus();
    dashboardUrlRef.current?.select();
    setCopyState('error');
    console.warn(
      '[Overlay] Could not copy the dashboard URL automatically; it is selected for manual copying.',
    );
  };

  return (
    <div className="ol-settings-root">
      <div
        className="ol-settings-backdrop"
        aria-hidden="true"
        onClick={onClose}
      />

      <div
        ref={dialogRef}
        className="ol-settings-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="overlay-settings-title"
        aria-describedby="overlay-settings-description"
      >
        <header className="ol-settings-header">
          <div>
            <h2 id="overlay-settings-title" className="ol-settings-title">
              Overlay settings
            </h2>
            <p
              id="overlay-settings-description"
              className="ol-settings-description"
            >
              Compact display preferences. Saved locally for this overlay.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="ol-settings-close"
            aria-label="Close panel"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </button>
        </header>

        <div className="ol-settings-body">
          <SettingsSection
            title="Theme"
            description="Accent and surface palette. Shared with the dashboard in the same browser."
            icon={Palette}
          >
            <div className="ol-theme-grid">
              {THEMES.map((candidate) => {
                const active = candidate.id === theme;

                return (
                  <button
                    key={candidate.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTheme(candidate.id)}
                    className={
                      active
                        ? 'ol-theme-button is-active'
                        : 'ol-theme-button'
                    }
                  >
                    <div className="ol-theme-swatches">
                      {candidate.swatches.map((swatch) => (
                        <span
                          key={swatch}
                          className="ol-theme-swatch"
                          aria-hidden="true"
                          style={{ backgroundColor: swatch }}
                        />
                      ))}
                    </div>
                    <div className="ol-theme-name">{candidate.name}</div>
                  </button>
                );
              })}
            </div>
          </SettingsSection>

          <SettingsSection
            title="Presentation"
            description="Standard is the original overlay, Graphic Realism is an instrument-style view, and Readout uses quiet rows with one accent, and Cockpit is a DPS ladder. All share the same data."
            icon={LayoutList}
          >
            <div
              className="ol-segments"
              role="group"
              aria-label="Overlay visual presentation"
            >
              {VISUAL_MODE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-label={option.ariaLabel}
                  aria-pressed={visualMode === option.value}
                  onClick={() => setVisualMode(option.value)}
                  className={
                    visualMode === option.value
                      ? 'ol-segment is-active'
                      : 'ol-segment'
                  }
                >
                  {option.label}
                </button>
              ))}
            </div>
          </SettingsSection>

          <SettingsSection
            title="Opacity"
            description="Tune the panel and shading independently of the text."
            icon={Contrast}
          >
            <div className="ol-range-list">
              {OPACITY_CONTROLS.map((control) => {
                const value = opacityValues[control.key];

                return (
                  <div key={control.key} className="ol-range-row">
                    <div className="ol-range-head">
                      <label
                        htmlFor={`compact-opacity-${control.key}`}
                        className="ol-range-label"
                      >
                        {control.label}
                      </label>
                      <span className="ol-range-value">{value}%</span>
                    </div>
                    <input
                      id={`compact-opacity-${control.key}`}
                      type="range"
                      min={control.min}
                      max={100}
                      step={1}
                      value={value}
                      onChange={(event) =>
                        setOverlayOpacity(
                          control.key,
                          Number(event.target.value),
                        )
                      }
                      className="ol-range"
                      aria-label={control.ariaLabel}
                    />
                    <span className="ol-range-description">
                      {control.description}
                    </span>
                  </div>
                );
              })}
            </div>
          </SettingsSection>

          <SettingsSection
            title="Typeface"
            description="Choose a Windows font. Consolas is monospaced for easier numeric comparison."
            icon={Type}
          >
            <div className="ol-font-grid">
              {FONT_OPTIONS.map((option) => {
                const active = overlayFont === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setOverlayFont(option.value)}
                    className={
                      active
                        ? 'ol-font-button is-active'
                        : 'ol-font-button'
                    }
                  >
                    <span
                      className="ol-font-sample"
                      style={{ fontFamily: option.stack }}
                    >
                      Aa
                    </span>
                    <span className="ol-font-label">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </SettingsSection>

          <SettingsSection
            title="Text size"
            description="Scales the stat table, header, and footer together."
            icon={ALargeSmall}
          >
            <div
              className="ol-segments"
              role="group"
              aria-label="Overlay text size"
            >
              {TEXT_SIZE_OPTIONS.map((option) => {
                const active = overlayTextSize === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={option.ariaLabel}
                    aria-pressed={active}
                    onClick={() => setOverlayTextSize(option.value)}
                    className={
                      active ? 'ol-segment is-active' : 'ol-segment'
                    }
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </SettingsSection>

          <SettingsSection
            title="Row density"
            description="Compresses row and job-box height without shrinking the text."
            icon={Rows3}
          >
            <div
              className="ol-segments"
              role="group"
              aria-label="Overlay row density"
            >
              {DENSITY_OPTIONS.map((option) => {
                const active = overlayDensity === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={option.ariaLabel}
                    aria-pressed={active}
                    onClick={() => setOverlayDensity(option.value)}
                    className={
                      active ? 'ol-segment is-active' : 'ol-segment'
                    }
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </SettingsSection>

          {visualMode === 'standard' ? (
            <SettingsSection
              title="Layout"
              description="Switch between the full stat table and a slim ladder beside the DPS chart. The header button toggles it in-game."
              icon={Columns2}
            >
              <div
                className="ol-segments"
                role="group"
                aria-label="Standard overlay view"
              >
                {VIEW_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={option.ariaLabel}
                    aria-pressed={overlayView === option.value}
                    onClick={() => setOverlayView(option.value)}
                    className={
                      overlayView === option.value
                        ? 'ol-segment is-active'
                        : 'ol-segment'
                    }
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="ol-settings-note">Names in split view</p>
              <div
                className="ol-segments"
                role="group"
                aria-label="Split view name style"
              >
                {SPLIT_NAME_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={option.ariaLabel}
                    aria-pressed={overlaySplitNames === option.value}
                    onClick={() => setOverlaySplitNames(option.value)}
                    className={
                      overlaySplitNames === option.value
                        ? 'ol-segment is-active'
                        : 'ol-segment'
                    }
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </SettingsSection>
          ) : null}

          <SettingsSection
            title="Columns"
            description="Keep the overlay narrow by hiding secondary metrics. Share applies to the full table; bars and footer apply to both views."
            icon={SlidersHorizontal}
          >
            {COLUMN_TOGGLES.map((toggle) => (
              <div key={toggle.key} className="ol-setting-row">
                <div className="ol-setting-copy">
                  <span className="ol-setting-label">{toggle.label}</span>
                  <span className="ol-setting-description">
                    {toggle.description}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={toggleValues[toggle.key]}
                  aria-label={toggle.label}
                  onClick={() => toggleSetting(toggle.key)}
                  className={
                    toggleValues[toggle.key]
                      ? 'ol-switch is-on'
                      : 'ol-switch'
                  }
                >
                  <span className="ol-switch-knob" aria-hidden="true" />
                </button>
              </div>
            ))}
          </SettingsSection>

          <SettingsSection
            title="Data source"
            description="Use ACT when available, or preview the synthetic encounter."
            icon={Waypoints}
          >
            <div
              className="ol-segments"
              role="group"
              aria-label="Overlay data source preference"
            >
              {SOURCE_OPTIONS.map((option) => {
                const active = sourcePreference === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={option.ariaLabel}
                    aria-pressed={active}
                    onClick={() => handleSourceChange(option.value)}
                    className={
                      active ? 'ol-segment is-active' : 'ol-segment'
                    }
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </SettingsSection>

          <SettingsSection
            title="Simulation"
            description="Synthetic pulls are always labelled with a Sim badge."
            icon={FlaskConical}
          >
            <div
              className="ol-scenario-list"
              role="group"
              aria-label="Simulation scenario"
            >
              {SIMULATION_SCENARIOS.map((scenario) => {
                const active = simulationScenarioId === scenario.id;

                return (
                  <button
                    key={scenario.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleScenarioChange(scenario.id)}
                    className={
                      active
                        ? 'ol-scenario-button is-active'
                        : 'ol-scenario-button'
                    }
                  >
                    <span className="ol-scenario-name">{scenario.name}</span>
                    <span className="ol-scenario-meta">
                      {scenario.partySize} players ·{' '}
                      {formatDuration(scenario.durationMs)}
                    </span>
                  </button>
                );
              })}
            </div>
          </SettingsSection>

          <SettingsSection
            title="Views"
            description={
              embeddedCef
                ? 'The embedded OverlayPlugin browser cannot render the full dashboard, so it opens in your default browser.'
                : 'Use overlay.html as the ACT/OverlayPlugin URL. The dashboard holds the detailed view.'
            }
            icon={LayoutList}
          >
            {embeddedCef ? (
              <>
                <button
                  type="button"
                  className="ol-wide-button"
                  onClick={() => void handleDashboardAction()}
                >
                  {copyState === 'opened' || copyState === 'copied' ? (
                    <Check aria-hidden="true" />
                  ) : copyState === 'idle' ? (
                    <ExternalLink aria-hidden="true" />
                  ) : (
                    <Copy aria-hidden="true" />
                  )}
                  {copyState === 'opened'
                    ? 'Opened in your browser'
                    : copyState === 'copied'
                      ? 'Could not open — URL copied'
                      : copyState === 'error'
                        ? 'URL selected — press Ctrl+C'
                        : 'Open dashboard in browser'}
                </button>
                <p className="ol-settings-note">
                  Opens in your default browser. Needs OverlayPlugin&apos;s
                  WSServer running (usually port 10501); if it is off, the URL
                  is copied instead for pasting into Chrome or Edge.
                </p>
                <textarea
                  ref={dashboardUrlRef}
                  className="ol-dashboard-url"
                  aria-label="Dashboard URL"
                  readOnly
                  rows={3}
                  spellCheck={false}
                  value={dashboardUrl}
                  onFocus={(event) => event.currentTarget.select()}
                />
              </>
            ) : (
              <button
                type="button"
                className="ol-wide-button"
                onClick={() => openPageInNewWindow('index.html')}
              >
                <ExternalLink aria-hidden="true" />
                Open full dashboard
              </button>
            )}
          </SettingsSection>
        </div>

        <footer className="ol-settings-footer">
          <span className="ol-settings-footnote">
            overlay.html · v{APP_VERSION} · {transport}
          </span>
          <button
            type="button"
            onClick={() => void handleReconnect()}
            disabled={reconnecting}
            className={
              reconnecting ? 'ol-reconnect is-busy' : 'ol-reconnect'
            }
          >
            <RefreshCw aria-hidden="true" />
            {reconnecting ? 'Reconnecting…' : 'Reconnect'}
          </button>
        </footer>
      </div>
    </div>
  );
}
