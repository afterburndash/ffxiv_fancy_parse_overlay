import { DungeonRunToggle } from '@/features/overlay/DungeonRunToggle';
import { Pause, Play, RotateCcw, Settings2 } from 'lucide-react';
import { JobBadge } from '@/components/JobBadge';
import { emptyRosterMessage } from '@/core/combat/statusView';
import { hexToRgba } from '@/lib/color';
import { formatDuration, formatPercent, formatRate } from '@/lib/format';
import type { CompactOverlayProps } from '@/features/compact/CompactOverlay';

/**
 * Cockpit overlay: a DPS ladder. Bar length is damage, the job colour is only
 * a thin edge, your own row is marked, and DPS is the one large figure.
 * Crit/direct/max-hit columns are intentionally left to the dashboard.
 */
export function CockpitOverlay({
  summary,
  rows,
  connection,
  simulation,
  isSimulated,
  showShare,
  showBars,
  showFooter,
  barOpacity = 1,
  onOpenSettings,
  onPause,
  onResume,
  onRestart,
}: CompactOverlayProps) {
  const empty = emptyRosterMessage(connection.status, isSimulated, 'overlay');
  const live = summary.durationMs !== undefined && summary.durationMs > 0;

  return (
    <section
      data-testid="compact-overlay"
      aria-label="Compact combat overlay · Cockpit"
      className="cko-panel"
    >
      <header className="cko-header">
        <span
          className={live ? 'cko-dot is-live' : 'cko-dot'}
          title={isSimulated ? 'Simulation' : 'Live'}
          aria-hidden="true"
        />
        <h1 className="cko-title" title={summary.title}>
          {summary.title ?? 'Awaiting encounter'}
        </h1>
        {isSimulated ? <span className="cko-sim">Sim</span> : null}
        <span className="cko-timer">{formatDuration(summary.durationMs)}</span>
        <DungeonRunToggle className="cko-control" />
        <button
          type="button"
          className="cko-control"
          aria-label="Overlay settings"
          title="Overlay settings"
          onClick={onOpenSettings}
        >
          <Settings2 aria-hidden="true" />
        </button>
      </header>

      {rows.length === 0 ? (
        <div className="cko-empty">
          <strong>{empty.title}</strong>
          <span>{empty.detail}</span>
        </div>
      ) : (
        <ol className="cko-list">
          {rows.map((row, index) => (
            <li
              key={row.key}
              className={[
                'cko-row',
                row.isPrimary ? 'is-primary' : '',
                row.isDead ? 'is-dead' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{ ['--cko-job' as string]: row.jobColor ?? '#7d8a86' }}
              aria-current={row.isPrimary ? 'true' : undefined}
            >
              {showBars && barOpacity > 0 && row.barPercent > 0 ? (
                <span
                  aria-hidden="true"
                  className="cko-fill"
                  style={{
                    width: `${row.barPercent}%`,
                    backgroundColor: hexToRgba('#e9efed', 0.1 * barOpacity),
                  }}
                />
              ) : null}
              <span className="cko-rank">{index + 1}</span>
              <JobBadge job={row.job} jobName={row.jobName} bare className="cko-job" />
              <span className="cko-name" title={`${row.name} · ${row.jobName}`}>
                {row.name}
                {row.isPrimary ? <span className="ol-sr-only"> (you)</span> : null}
                {row.isDead ? <span className="cko-down">Down ×{row.deaths}</span> : null}
              </span>
              {showShare ? (
                <span className="cko-share" title="Share of encounter damage">
                  {formatPercent(row.damagePercent)}
                </span>
              ) : null}
              <span className="cko-dps" title="Encounter DPS">
                {formatRate(row.dps)}
              </span>
            </li>
          ))}
        </ol>
      )}

      {showFooter ? (
        <footer className="cko-footer">
          <span>Raid</span>
          <strong>{formatRate(summary.raidDps)}</strong>
          <span className="cko-spacer" />
          {isSimulated && simulation ? (
            <>
              <button
                type="button"
                className="cko-control"
                aria-label={simulation.phase === 'paused' ? 'Resume overlay simulation' : 'Pause overlay simulation'}
                disabled={simulation.phase !== 'running' && simulation.phase !== 'paused'}
                onClick={simulation.phase === 'paused' ? onResume : onPause}
              >
                {simulation.phase === 'paused' ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
              </button>
              <button
                type="button"
                className="cko-control"
                aria-label="Restart overlay simulation"
                onClick={onRestart}
              >
                <RotateCcw aria-hidden="true" />
              </button>
            </>
          ) : null}
        </footer>
      ) : null}
    </section>
  );
}
