import { Activity, PanelsTopLeft, Pause, Play, RotateCcw, Settings2 } from 'lucide-react';
import { useState } from 'react';
import type { SimulationSpeed } from '@/core/models/combat';
import type { LayoutMode, ThemeId } from '@/store/settingsStore';
import { JobBadge } from '@/components/JobBadge';
import { Segmented } from '@/components/ui/segmented';
import { DpsTrendChart } from '@/features/overlay/DpsTrendChart';
import {
  buildDpsSeries,
  collectDpsMembers,
  DPS_METRIC_LABELS,
  DPS_TREND_MODE_LABELS,
  lastSeriesValue,
} from '@/features/overlay/dpsChartOptions';
import type {
  DpsChartScope,
  DpsMetric,
  DpsTrendMode,
} from '@/features/overlay/dpsChartOptions';
import type { OverlayViewModel } from '@/features/overlay/useOverlayViewModel';
import { SIMULATION_SCENARIOS } from '@/mocks/fixtures/encounters';
import { formatCompact, formatDuration, formatPercent, formatRate, formatSpeed } from '@/lib/format';

interface ReadoutDashboardProps {
  vm: OverlayViewModel;
  settings: {
    layout: LayoutMode;
    theme: ThemeId;
    showHps: boolean;
    showDamagePercent: boolean;
    showDamageTaken: boolean;
    showDeaths: boolean;
    showDamageBars: boolean;
    showTrend: boolean;
  };
  onOpenSettings: () => void;
  onOpenDiagnostics: () => void;
  onOpenCompactOverlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onSpeedChange: (speed: SimulationSpeed) => void;
}

const SPEED_OPTIONS = ([1, 2, 4, 8] as const).map((speed) => ({
  value: String(speed) as `${SimulationSpeed}`,
  label: formatSpeed(speed),
  ariaLabel: `Set simulation speed to ${speed} times`,
}));

/**
 * Readout presentation: the trend is the main event, figures sit in a quiet
 * strip above it, and the party is a list with a job-tinted hairline that
 * encodes damage share. No decorative surfaces, loops or repeated badges.
 */
export function ReadoutDashboard({
  vm,
  settings,
  onOpenSettings,
  onOpenDiagnostics,
  onOpenCompactOverlay,
  onPause,
  onResume,
  onRestart,
  onSpeedChange,
}: ReadoutDashboardProps) {
  const {
    summary,
    partyView,
    connection,
    source,
    simulation,
    isSimulated,
    trendPoints,
    trendPreviousPulls,
    reviewingCompletedPull,
    clearPullHistory,
  } = vm;

  const [metric, setMetric] = useState<DpsMetric>('personal');
  const [mode, setMode] = useState<DpsTrendMode>('total');
  const [scope, setScope] = useState<DpsChartScope>('combined');

  const scenarioName =
    SIMULATION_SCENARIOS.find(
      (scenario) => scenario.id === simulation?.scenarioId,
    )?.name ?? 'Synthetic encounter';

  const inCombat =
    summary.active === true || simulation?.phase === 'running';
  const stateLabel =
    summary.active === false || simulation?.phase === 'complete'
      ? 'Encounter ended'
      : inCombat
        ? 'In combat'
        : 'Awaiting combat';
  const sourceLabel = isSimulated
    ? 'Synthetic source'
    : source === 'live'
      ? 'ACT / OverlayPlugin'
      : 'No data source';

  const series = buildDpsSeries(trendPoints, metric, mode);
  const currentValue = lastSeriesValue(series);
  const memberView = metric === 'raid' && scope === 'members';
  const memberLegend = memberView ? collectDpsMembers(trendPoints) : [];
  const hasEnoughData =
    series.filter((entry) => entry[1] !== null).length >= 2 &&
    (!memberView || memberLegend.length > 0);
  const hasPreviousPulls = trendPreviousPulls.length > 0;

  const stats = [
    {
      label: 'Personal DPS',
      value: formatRate(partyView.localPlayer.dps),
      meta: partyView.localPlayer.isIdentified
        ? partyView.localPlayer.name
        : 'Local player not identified',
    },
    {
      label: 'Raid DPS',
      value: formatRate(summary.raidDps),
      meta: `${summary.playerCount} players`,
    },
    {
      label: 'Your share',
      value: formatPercent(partyView.localPlayer.damagePercent),
      meta: 'of encounter damage',
    },
    {
      label: 'Elapsed',
      value: formatDuration(summary.durationMs),
      meta: stateLabel,
    },
  ];

  return (
    <div className="ro-root">
      <main id="main" className="ro-shell">
        <header className="ro-masthead">
          <div className="ro-identity">
            <div className="ro-mark" aria-hidden="true">CC</div>
            <div>
              <div className="ro-kicker">FFXIV / Combat companion</div>
              <h1 className="ro-title">
                {summary.title ?? 'Awaiting encounter'}
              </h1>
              <div className="ro-meta">
                <span>{summary.zoneName ?? 'Zone unknown'}</span>
                <span aria-hidden="true">·</span>
                <span>{sourceLabel}</span>
              </div>
            </div>
          </div>
          <div className="ro-masthead-side">
            <div className={`ro-state ${inCombat ? 'is-active' : ''}`}>
              <span className="ro-state-dot" aria-hidden="true" />
              {stateLabel}
            </div>
            <div className="ro-actions">
              <button
                type="button"
                className="ro-icon-button"
                aria-label="Open compact overlay"
                title="Open compact overlay"
                onClick={onOpenCompactOverlay}
              >
                <PanelsTopLeft aria-hidden="true" />
              </button>
              <button
                type="button"
                className="ro-icon-button"
                aria-label="Open settings"
                title="Settings"
                onClick={onOpenSettings}
              >
                <Settings2 aria-hidden="true" />
              </button>
              <button
                type="button"
                className="ro-icon-button"
                aria-label="Open diagnostics"
                title="Diagnostics"
                onClick={onOpenDiagnostics}
              >
                <Activity aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        {isSimulated && simulation ? (
          <div className="ro-sim" role="group" aria-label="Simulation controls">
            <span className="ro-sim-label">Simulation</span>
            <div className="ro-sim-copy">
              <strong>{scenarioName}</strong>
              <span>
                {simulation.phase === 'paused'
                  ? 'Paused'
                  : simulation.phase === 'complete'
                    ? 'Complete'
                    : 'In progress'}
                <span aria-hidden="true"> · </span>
                {formatDuration(simulation.elapsedMs)} / {formatDuration(simulation.durationMs)}
              </span>
            </div>
            <div className="ro-sim-controls">
              <Segmented
                value={String(simulation.speed) as `${SimulationSpeed}`}
                options={SPEED_OPTIONS}
                onChange={(value) => onSpeedChange(Number(value) as SimulationSpeed)}
                ariaLabel="Simulation speed"
                size="xs"
              />
              <button
                type="button"
                className="ro-icon-button"
                aria-label={simulation.phase === 'paused' ? 'Resume simulation' : 'Pause simulation'}
                title={simulation.phase === 'paused' ? 'Resume' : 'Pause'}
                disabled={simulation.phase !== 'running' && simulation.phase !== 'paused'}
                onClick={simulation.phase === 'paused' ? onResume : onPause}
              >
                {simulation.phase === 'paused' ? (
                  <Play aria-hidden="true" />
                ) : (
                  <Pause aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                className="ro-icon-button"
                aria-label="Restart simulation"
                title="Restart"
                onClick={onRestart}
              >
                <RotateCcw aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        <div className="ro-stats">
          {stats.map((stat) => (
            <div className="ro-stat" key={stat.label}>
              <span className="ro-stat-label">{stat.label}</span>
              <strong className="ro-stat-value">{stat.value}</strong>
              <span className="ro-stat-meta" title={stat.meta}>{stat.meta}</span>
            </div>
          ))}
        </div>

        <div className="ro-body">
          {settings.layout === 'expanded' && settings.showTrend ? (
            <section className="ro-panel ro-chart" aria-labelledby="ro-chart-title">
              <div className="ro-panel-head">
                <div>
                  <h2 id="ro-chart-title" className="ro-panel-title">DPS trend</h2>
                  <div className="ro-chart-reading">
                    <strong className="ro-chart-value">{formatRate(currentValue)}</strong>
                    <span>
                      {DPS_METRIC_LABELS[metric]} · {DPS_TREND_MODE_LABELS[mode]}
                      {reviewingCompletedPull ? ' · latest pull' : ''}
                    </span>
                  </div>
                </div>
                <div className="ro-chart-controls">
                  <Segmented
                    value={metric}
                    options={[
                      { value: 'personal', label: 'Personal', ariaLabel: 'Show personal DPS' },
                      { value: 'raid', label: 'Raid', ariaLabel: 'Show raid DPS' },
                    ]}
                    onChange={setMetric}
                    ariaLabel="DPS trend metric"
                    size="xs"
                  />
                  <Segmented
                    value={mode}
                    options={[
                      { value: 'total', label: 'Total', ariaLabel: 'Show fight-to-date average DPS' },
                      { value: 'current', label: 'Current', ariaLabel: 'Show rolling current DPS' },
                    ]}
                    onChange={setMode}
                    ariaLabel="DPS trend calculation"
                    size="xs"
                  />
                  {metric === 'raid' ? (
                    <Segmented
                      value={scope}
                      options={[
                        { value: 'combined', label: 'Combined', ariaLabel: 'Show combined raid DPS' },
                        { value: 'members', label: 'Members', ariaLabel: 'Show individual party member DPS' },
                      ]}
                      onChange={setScope}
                      ariaLabel="Raid DPS chart scope"
                      size="xs"
                    />
                  ) : null}
                </div>
              </div>

              {hasEnoughData ? (
                <div className="ro-chart-plot">
                  <DpsTrendChart
                    points={trendPoints}
                    previousPulls={trendPreviousPulls}
                    durationMs={summary.durationMs}
                    theme={settings.theme}
                    metric={metric}
                    mode={mode}
                    scope={scope}
                    presentation="telemetry"
                  />
                </div>
              ) : (
                <div className="ro-chart-empty">
                  {memberView
                    ? 'Member lines appear once combatants with jobs are reported.'
                    : mode === 'current'
                      ? 'Current DPS appears after five seconds of snapshots.'
                      : 'The trend appears after two combat snapshots.'}
                </div>
              )}

              <div className="ro-chart-foot">
                <div className="ro-legend">
                  <span className="ro-legend-item">
                    <span className="ro-legend-line ro-legend-line--current" aria-hidden="true" />
                    {reviewingCompletedPull ? 'Latest pull' : 'This pull'}
                  </span>
                  {hasPreviousPulls && !memberView ? (
                    <span className="ro-legend-item">
                      <span className="ro-legend-line ro-legend-line--prior" aria-hidden="true" />
                      {trendPreviousPulls.length} prior pulls
                    </span>
                  ) : null}
                </div>
                {hasPreviousPulls && !memberView && clearPullHistory ? (
                  <button
                    type="button"
                    className="ro-text-button"
                    onClick={clearPullHistory}
                  >
                    Clear comparison
                  </button>
                ) : null}
              </div>
            </section>
          ) : null}

          <section className="ro-panel ro-party" aria-labelledby="ro-party-title">
            <div className="ro-panel-head">
              <div>
                <h2 id="ro-party-title" className="ro-panel-title">Party</h2>
                <div className="ro-panel-meta">
                  {partyView.rows.length > 0
                    ? `${partyView.rows.length} players · ranked by damage`
                    : 'No roster'}
                </div>
              </div>
              <span className="ro-hint">Damage share</span>
            </div>

            {partyView.rows.length === 0 ? (
              <div className="ro-empty">
                {isSimulated
                  ? 'Preparing synthetic party'
                  : connection.status === 'unavailable' || connection.status === 'disconnected'
                    ? 'No live data. Check OverlayPlugin and reconnect from settings.'
                    : 'Waiting for combat data. Start a pull in FFXIV.'}
              </div>
            ) : (
              <ol className="ro-roster">
                {partyView.rows.map((row, index) => (
                  <li
                    key={row.key}
                    className={['ro-row', (row.deaths ?? 0) > 0 ? 'is-dead' : '']
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <span className="ro-row-rank">{index + 1}</span>
                    <JobBadge job={row.job} jobName={row.jobName} bare className="ro-row-job" />
                    <div className="ro-row-identity">
                      <span className="ro-row-name">{row.name}</span>
                      <span className="ro-row-detail">
                        {row.jobName}
                        {!row.hasCombatData ? (
                          <>
                            <span aria-hidden="true"> · </span>
                            Awaiting data
                          </>
                        ) : null}
                        {settings.showHps && row.hps !== undefined ? (
                          <> · HPS {formatRate(row.hps)}</>
                        ) : null}
                        {settings.showDamageTaken && row.damageTaken !== undefined ? (
                          <> · Taken {formatCompact(row.damageTaken)}</>
                        ) : null}
                        {settings.showDeaths && (row.deaths ?? 0) > 0 ? (
                          <> · {row.deaths} deaths</>
                        ) : null}
                      </span>
                    </div>
                    <div className="ro-row-metric">
                      <strong>{formatRate(row.dps)}</strong>
                      <span>DPS</span>
                    </div>
                    {settings.showDamagePercent ? (
                      <div className="ro-row-metric ro-row-share">
                        <strong>{formatPercent(row.damagePercent)}</strong>
                        <span>Share</span>
                      </div>
                    ) : null}
                    {settings.showDamageBars && row.barPercent > 0 ? (
                      <span
                        aria-hidden="true"
                        className="ro-row-rule"
                        style={{
                          width: `${row.barPercent}%`,
                          backgroundColor: row.jobColor ?? 'var(--ro-accent)',
                        }}
                      />
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <footer className="ro-footer">
          <span>FFXIV Combat Companion · Readout</span>
          <span>
            {isSimulated
              ? 'Synthetic data — not a real encounter'
              : 'Read-only ACT / OverlayPlugin integration'}
          </span>
        </footer>
      </main>
    </div>
  );
}
