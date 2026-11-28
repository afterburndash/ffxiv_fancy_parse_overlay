import {
  FlaskConical,
  Palette,
  PanelsTopLeft,
  RefreshCw,
  SlidersHorizontal,
  Waypoints,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { SIMULATION_SCENARIOS } from '@/mocks/fixtures/encounters';
import { sessionController } from '@/services';
import { openPageInNewWindow } from '@/lib/pages';
import {
  THEMES,
  VISUAL_MODES,
  type SourcePreference,
  type VisualMode,
} from '@/store/settingsStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Sheet } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
}

const SOURCE_OPTIONS: readonly {
  value: SourcePreference;
  label: string;
  ariaLabel: string;
}[] = [
  { value: 'auto', label: 'Auto', ariaLabel: 'Detect the data source automatically' },
  { value: 'live', label: 'Live', ariaLabel: 'Always use ACT and OverlayPlugin' },
  {
    value: 'simulation',
    label: 'Simulation',
    ariaLabel: 'Always use the synthetic encounter',
  },
];

const SOURCE_DESCRIPTIONS: Record<SourcePreference, string> = {
  auto: 'Use OverlayPlugin when it is detected, otherwise start the simulation.',
  live: 'Require ACT and OverlayPlugin. If they are missing, the overlay reports an unavailable connection.',
  simulation:
    'Generate a synthetic encounter locally. No ACT installation or network access is required.',
};

const STAT_TOGGLES = [
  {
    key: 'showHps' as const,
    label: 'Healing per second',
    description: 'Show HPS columns when the source reports healing.',
  },
  {
    key: 'showDamagePercent' as const,
    label: 'Damage share',
    description: 'Show each combatant’s share of total damage.',
  },
  {
    key: 'showDamageTaken' as const,
    label: 'Damage taken',
    description: 'Show the local player’s damage taken.',
  },
  {
    key: 'showDeaths' as const,
    label: 'Deaths',
    description: 'Show death counts for the party and encounter.',
  },
  {
    key: 'showDamageBars' as const,
    label: 'Damage bars',
    description: 'Draw a subtle damage-distribution bar behind each row.',
  },
  {
    key: 'showTrend' as const,
    label: 'DPS trend',
    description: 'Show the raid DPS chart in expanded layout.',
  },
] as const;

const VISUAL_MODE_OPTIONS: readonly {
  value: VisualMode;
  label: string;
  ariaLabel: string;
}[] = VISUAL_MODES.map((mode) => ({
  value: mode.id,
  label: mode.name,
  ariaLabel: `${mode.name} visual presentation`,
}));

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
    <section className="border-b border-border/60 pb-6 last:border-0 last:pb-0">
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-white/[0.03] text-muted">
          <Icon className="size-3.5" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-xs font-semibold text-foreground">{title}</h3>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            {description}
          </p>
        </div>
      </div>
      <div className="mt-3.5">{children}</div>
    </section>
  );
}

export function SettingsSheet({ open, onClose }: SettingsSheetProps) {
  const {
    theme,
    visualMode,
    layout,
    sourcePreference,
    simulationScenarioId,
    setTheme,
    setVisualMode,
    setLayout,
    setSourcePreference,
    toggleSetting,
  } = useSettingsStore(
    useShallow((state) => ({
      theme: state.theme,
      visualMode: state.visualMode,
      layout: state.layout,
      sourcePreference: state.sourcePreference,
      simulationScenarioId: state.simulationScenarioId,
      setTheme: state.setTheme,
      setVisualMode: state.setVisualMode,
      setLayout: state.setLayout,
      setSourcePreference: state.setSourcePreference,
      toggleSetting: state.toggleSetting,
    })),
  );
  const showHps = useSettingsStore((state) => state.showHps);
  const showDamagePercent = useSettingsStore((state) => state.showDamagePercent);
  const showDamageTaken = useSettingsStore((state) => state.showDamageTaken);
  const showDeaths = useSettingsStore((state) => state.showDeaths);
  const showDamageBars = useSettingsStore((state) => state.showDamageBars);
  const showTrend = useSettingsStore((state) => state.showTrend);
  const [reconnecting, setReconnecting] = useState(false);

  const toggleValues = {
    showHps,
    showDamagePercent,
    showDamageTaken,
    showDeaths,
    showDamageBars,
    showTrend,
  };

  const handleReconnect = async () => {
    setReconnecting(true);
    try {
      await sessionController.reconnect();
    } finally {
      setReconnecting(false);
    }
  };

  const handleSourceChange = (preference: SourcePreference) => {
    setSourcePreference(preference);
    void sessionController.applySourcePreference();
  };

  const handleScenarioChange = (scenarioId: string) => {
    void sessionController.selectSimulationScenario(scenarioId);
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Settings"
      description="Display, data source, and simulation preferences. Saved in this browser."
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-[10px] text-faint">v0.4.0 · Prototype</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleReconnect()}
            disabled={reconnecting}
          >
            <RefreshCw
              className={cn('size-3.5', reconnecting && 'animate-spin')}
              aria-hidden="true"
            />
            {reconnecting ? 'Reconnecting…' : 'Reconnect source'}
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <SettingsSection
          title="Appearance"
          description="Choose the visual presentation or accent palette. Neither changes combat data."
          icon={Palette}
        >
          <div className="text-xs font-medium text-foreground">
            Visual presentation
          </div>
          <p className="mt-0.5 text-[10px] leading-relaxed text-faint">
            Standard keeps the original layout. Graphic Realism is an
            instrument-style view. Readout puts the trend chart first with
            quieter rows. None changes combat data.
          </p>
          <div className="mt-2.5">
            <Segmented
              value={visualMode}
              options={VISUAL_MODE_OPTIONS}
              onChange={setVisualMode}
              ariaLabel="Visual presentation"
              fullWidth
            />
          </div>

          {visualMode === 'standard' ? (
            <div className="mt-5">
              <div className="text-xs font-medium text-foreground">
                Accent palette
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {THEMES.map((candidate) => {
              const active = candidate.id === theme;

              return (
                <button
                  key={candidate.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTheme(candidate.id)}
                  className={cn(
                    'rounded-xl border p-2.5 text-left transition-colors duration-150',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60',
                    active
                      ? 'border-accent/50 bg-accent/[0.06]'
                      : 'border-border bg-white/[0.02] hover:border-faint/50',
                  )}
                >
                  <div className="flex gap-1">
                    {candidate.swatches.map((swatch) => (
                      <span
                        key={swatch}
                        aria-hidden="true"
                        className="h-5 flex-1 rounded-[4px] border border-white/10"
                        style={{ backgroundColor: swatch }}
                      />
                    ))}
                  </div>
                  <div className="mt-2 text-[11px] font-semibold text-foreground">
                    {candidate.name}
                  </div>
                  <div className="mt-0.5 text-[9px] leading-snug text-faint">
                    {candidate.description}
                  </div>
                </button>
              );
            })}
              </div>
            </div>
          ) : (
            <p className="mt-5 text-[10px] leading-relaxed text-faint">
              Graphic Realism uses its own graphite palette. Your accent palette
              is retained and applies again when you switch back to Standard.
            </p>
          )}

          <div className="mt-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-foreground">Layout</div>
              <div className="mt-0.5 text-[10px] text-faint">
                Compact hides secondary columns and the chart.
              </div>
            </div>
            <Segmented
              value={layout}
              options={[
                { value: 'compact', label: 'Compact' },
                { value: 'expanded', label: 'Expanded' },
              ]}
              onChange={setLayout}
              ariaLabel="Overlay layout"
            />
          </div>
        </SettingsSection>

        <SettingsSection
          title="Compact overlay"
          description="A separate, narrow overlay page for the game window. Use overlay.html as the ACT/OverlayPlugin URL."
          icon={PanelsTopLeft}
        >
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => openPageInNewWindow('overlay.html')}
          >
            <PanelsTopLeft className="size-3.5" aria-hidden="true" />
            Open compact overlay
          </Button>
          <p className="mt-2 text-[10px] leading-relaxed text-faint">
            In a normal browser it opens a preview with a backdrop. Inside
            OverlayPlugin the page is transparent, and its columns are configured
            from the overlay&apos;s own settings button.
          </p>
        </SettingsSection>

        <SettingsSection
          title="Data source"
          description="A ?mode=live or ?mode=simulation URL parameter overrides this preference."
          icon={Waypoints}
        >
          <Segmented
            value={sourcePreference}
            options={SOURCE_OPTIONS}
            onChange={handleSourceChange}
            ariaLabel="Data source preference"
            fullWidth
          />
          <p className="mt-2.5 text-[10px] leading-relaxed text-muted">
            {SOURCE_DESCRIPTIONS[sourcePreference]}
          </p>
        </SettingsSection>

        <SettingsSection
          title="Statistics"
          description="Missing values are shown as placeholders, never as invented zeros."
          icon={SlidersHorizontal}
        >
          <div className="divide-y divide-border/50">
            {STAT_TOGGLES.map((toggle) => (
              <div
                key={toggle.key}
                className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0"
              >
                <label
                  htmlFor={`toggle-${toggle.key}`}
                  className="min-w-0 cursor-pointer"
                >
                  <span className="block text-xs font-medium text-foreground">
                    {toggle.label}
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-relaxed text-faint">
                    {toggle.description}
                  </span>
                </label>
                <Switch
                  id={`toggle-${toggle.key}`}
                  checked={toggleValues[toggle.key]}
                  onCheckedChange={() => toggleSetting(toggle.key)}
                  aria-label={toggle.label}
                />
              </div>
            ))}
          </div>
        </SettingsSection>

        <SettingsSection
          title="Simulation"
          description="Synthetic data is generated locally and clearly labelled. It never contacts ACT."
          icon={FlaskConical}
        >
          <label
            htmlFor="simulation-scenario"
            className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint"
          >
            Scenario
          </label>
          <select
            id="simulation-scenario"
            value={simulationScenarioId}
            onChange={(event) => handleScenarioChange(event.target.value)}
            className="mt-2 h-9 w-full rounded-lg border border-border bg-black/25 px-2.5 text-xs text-foreground outline-none transition-colors focus:border-accent/60"
          >
            {SIMULATION_SCENARIOS.map((scenario) => (
              <option key={scenario.id} value={scenario.id}>
                {scenario.name} · {scenario.partySize} players
              </option>
            ))}
          </select>
          <p className="mt-2 text-[10px] leading-relaxed text-faint">
            Changing the scenario restarts the synthetic pull. Playback speed is
            controlled from the simulation dock.
          </p>
        </SettingsSection>
      </div>
    </Sheet>
  );
}
