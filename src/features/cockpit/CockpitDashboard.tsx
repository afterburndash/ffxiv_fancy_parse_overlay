import { DungeonRunToggle } from '@/features/overlay/DungeonRunToggle';
import { Activity, PanelsTopLeft, Pause, Play, RotateCcw, Settings2 } from 'lucide-react';
import type { SimulationSpeed } from '@/core/models/combat';
import type { LayoutMode, ThemeId } from '@/store/settingsStore';
import { JobBadge } from '@/components/JobBadge';
import { Segmented } from '@/components/ui/segmented';
import { DpsTrendChart } from '@/features/overlay/DpsTrendChart';
import { useDpsTrend } from '@/features/overlay/useDpsTrend';
import type { DashboardViewModel } from '@/features/overlay/useOverlayViewModel';
import { ConnectActSteps } from '@/features/overlay/ConnectActSteps';
import { SPEED_OPTIONS } from '@/features/overlay/simulationOptions';
import {
  combatStateLabel,
  emptyRosterMessage,
  needsActSetup,
  sourceLabel,
} from '@/core/combat/statusView';
import { formatDuration, formatPercent, formatRate } from '@/lib/format';

interface CockpitDashboardProps {
  vm: DashboardViewModel;
  settings: {
    layout: LayoutMode;
    theme: ThemeId;
    showDamagePercent: boolean;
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

/**
 * Cockpit dashboard: one big personal DPS readout, one big trend chart and a
 * narrow DPS ladder. Everything else (crit/direct/max hit) is out of the way.
 */
export function CockpitDashboard({
  vm,
  settings,
  onOpenSettings,
  onOpenDiagnostics,
  onOpenCompactOverlay,
  onPause,
  onResume,
  onRestart,
  onSpeedChange,
}: CockpitDashboardProps) {
  const { summary, partyView, connection, source, simulation, isSimulated } = vm;
  const { trendPoints, trendPreviousPulls, trendDurationMs } = vm;
  const trend = useDpsTrend(trendPoints);
  const me = partyView.localPlayer;
  const combat = combatStateLabel(summary, simulation);
  const empty = emptyRosterMessage(connection.status, isSimulated);

  return (
    <div className="ck-root">
      <main id="main" className="ck-shell">
        <header className="ck-header">
          <span className={combat.state === 'active' ? 'ck-dot is-live' : 'ck-dot'} aria-hidden="true" />
          <div className="ck-heading">
            <h1 className="ck-title">{summary.title ?? 'Awaiting encounter'}</h1>
            <span className="ck-meta">
              {summary.zoneName ?? 'Zone unknown'} · {sourceLabel(source, isSimulated)} · {combat.label}
            </span>
          </div>
          <span className="ck-timer">{formatDuration(summary.durationMs)}</span>
          <button type="button" className="ck-icon" aria-label="Open compact overlay" title="Open compact overlay" onClick={onOpenCompactOverlay}>
            <PanelsTopLeft aria-hidden="true" />
          </button>
          <DungeonRunToggle className="ck-icon" />
          <button type="button" className="ck-icon" aria-label="Open settings" title="Settings" onClick={onOpenSettings}>
            <Settings2 aria-hidden="true" />
          </button>
          <button type="button" className="ck-icon" aria-label="Open diagnostics" title="Diagnostics" onClick={onOpenDiagnostics}>
            <Activity aria-hidden="true" />
          </button>
        </header>

        <section className="ck-hero" aria-label="Your performance">
          <div className="ck-hero-main">
            <span className="ck-label">{me.isIdentified ? me.name : 'You'}</span>
            <strong className="ck-big">{formatRate(me.dps)}</strong>
            <span className="ck-sub">DPS · last 10s {formatRate(me.recentDps)}</span>
          </div>
          <div className="ck-hero-share">
            <span className="ck-label">Damage share</span>
            <strong className="ck-mid">{formatPercent(me.damagePercent)}</strong>
            <span className="ck-track" aria-hidden="true">
              <span className="ck-track-fill" style={{ width: `${Math.min(100, me.damagePercent ?? 0)}%` }} />
            </span>
          </div>
          <div className="ck-hero-line">
            <span className="ck-label">Raid DPS</span>
            <strong className="ck-mid">{formatRate(summary.raidDps)}</strong>
          </div>
          <div className="ck-hero-line">
            <span className="ck-label">Deaths</span>
            <strong className="ck-mid">{me.deaths ?? '—'}</strong>
          </div>
        </section>

        <div className="ck-body">
          {settings.layout === 'expanded' && settings.showTrend ? (
            <section className="ck-card ck-chart" aria-label="DPS trend">
              <div className="ck-card-head">
                <h2 className="ck-card-title">DPS trend</h2>
                <div className="ck-controls">
                  <Segmented value={trend.metric} options={trend.metricOptions} onChange={trend.setMetric} ariaLabel="DPS trend metric" size="xs" />
                  <Segmented value={trend.mode} options={trend.modeOptions} onChange={trend.setMode} ariaLabel="DPS trend calculation" size="xs" />
                </div>
              </div>
              {trend.hasEnoughData ? (
                <div className="ck-plot">
                  <DpsTrendChart
                    points={trendPoints}
                    previousPulls={trendPreviousPulls}
                    durationMs={trendDurationMs}
                    theme={settings.theme}
                    metric={trend.metric}
                    mode={trend.mode}
                    scope={trend.scope}
                    presentation="telemetry"
                  />
                </div>
              ) : (
                <div className="ck-empty">{trend.emptyMessage}</div>
              )}
            </section>
          ) : null}

          <section className="ck-card ck-ladder" aria-label="Party ranking">
            <div className="ck-card-head">
              <h2 className="ck-card-title">Party</h2>
              <span className="ck-meta">{partyView.rows.length} players</span>
            </div>
            {partyView.rows.length === 0 ? (
              <div className="ck-empty">
                {empty.title}. {empty.detail}
                {needsActSetup(connection.status, isSimulated) ? <ConnectActSteps /> : null}
              </div>
            ) : (
              <ol className="ck-list">
                {partyView.rows.map((row, index) => (
                  <li
                    key={row.key}
                    className={['ck-row', row.isPrimary ? 'is-primary' : '', row.isDead ? 'is-dead' : ''].filter(Boolean).join(' ')}
                    style={{ ['--ck-job' as string]: row.jobColor ?? '#747d7b' }}
                    aria-current={row.isPrimary ? 'true' : undefined}
                  >
                    {settings.showDamageBars && row.barPercent > 0 ? (
                      <span aria-hidden="true" className="ck-fill" style={{ width: `${row.barPercent}%` }} />
                    ) : null}
                    <span className="ck-rank">{index + 1}</span>
                    <JobBadge job={row.job} jobName={row.jobName} bare className="ck-job" />
                    <span className="ck-name">
                      {row.name}
                      {row.isPrimary ? <span className="sr-only"> (you)</span> : null}
                      {row.isDead ? <span className="ck-down">Down ×{row.deaths}</span> : null}
                    </span>
                    {settings.showDamagePercent ? <span className="ck-share">{formatPercent(row.damagePercent)}</span> : null}
                    <span className="ck-dps">{formatRate(row.dps)}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {isSimulated && simulation ? (
          <div className="ck-sim" role="group" aria-label="Simulation controls">
            <span className="ck-meta">Simulation · {formatDuration(simulation.elapsedMs)} / {formatDuration(simulation.durationMs)}</span>
            <Segmented
              value={String(simulation.speed) as `${SimulationSpeed}`}
              options={SPEED_OPTIONS}
              onChange={(value) => onSpeedChange(Number(value) as SimulationSpeed)}
              ariaLabel="Simulation speed"
              size="xs"
            />
            <button
              type="button"
              className="ck-icon"
              aria-label={simulation.phase === 'paused' ? 'Resume simulation' : 'Pause simulation'}
              disabled={simulation.phase !== 'running' && simulation.phase !== 'paused'}
              onClick={simulation.phase === 'paused' ? onResume : onPause}
            >
              {simulation.phase === 'paused' ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
            </button>
            <button type="button" className="ck-icon" aria-label="Restart simulation" onClick={onRestart}>
              <RotateCcw aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </main>
    </div>
  );
}
