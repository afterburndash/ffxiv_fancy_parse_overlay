import { DungeonRunToggle } from '@/features/overlay/DungeonRunToggle';
import {
  Pause,
  Play,
  RotateCcw,
  Settings2,
  Swords,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { JobBadge } from '@/components/JobBadge';
import { getJobDefinition, JOB_ROLE_LABELS } from '@/core/models/jobs';
import { hexToRgba } from '@/lib/color';
import {
  formatCompact,
  formatDuration,
  formatPercent,
  formatRate,
} from '@/lib/format';
import type { CompactOverlayProps } from '@/features/compact/CompactOverlay';
import {
  combatStateLabel,
  emptyRosterMessage,
} from '@/core/combat/statusView';

/**
 * Readout surface for the in-game overlay. Plain CEF 95-safe CSS, one glyph
 * language, sentence-case headers and a job-tinted hairline for damage share.
 */
export function ReadoutOverlay({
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

  const control = (
    label: string,
    disabled: boolean,
    onClick: () => void,
    icon: ReactNode,
  ) => (
    <button
      type="button"
      className="roc-control"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {icon}
    </button>
  );

  return (
    <section
      data-testid="compact-overlay"
      aria-label="Compact combat overlay · Readout"
      className={showShare ? 'roc-panel roc-panel--share' : 'roc-panel'}
    >
      <header className="roc-header">
        <div className="roc-mark" aria-hidden="true">
          <Swords />
        </div>
        <div className="roc-heading">
          <h1 className="roc-title" title={summary.title}>
            {summary.title ?? 'Awaiting encounter'}
          </h1>
          <span className="roc-meta">
            {summary.zoneName ?? 'Zone unknown'}
            <span aria-hidden="true"> · </span>
            {summary.playerCount} players
            <span aria-hidden="true"> · </span>
            {combatStateLabel(summary, simulation).label}
            {isSimulated ? (
              <>
                <span aria-hidden="true"> · </span>
                <span className="roc-sim">Sim</span>
              </>
            ) : null}
          </span>
        </div>
        <div className="roc-header-side">
          <span className="roc-duration">
            {formatDuration(summary.durationMs)}
          </span>
          <DungeonRunToggle className="roc-control" />
          <button
            type="button"
            className="roc-control"
            aria-label="Overlay settings"
            title="Overlay settings"
            onClick={onOpenSettings}
          >
            <Settings2 aria-hidden="true" />
          </button>
        </div>
      </header>

      {rows.length === 0 ? (
        <div className="roc-empty">
          <strong>{empty.title}</strong>
          <span>{empty.detail}</span>
        </div>
      ) : (
        <ol className="roc-list">
          <li className="roc-columns" aria-hidden="true">
            <span className="roc-rank">#</span>
            <span>Job</span>
            <span>Name</span>
            {showShare ? <span>D%</span> : null}
            <span>DPS</span>
            <span className="roc-crit">Crit</span>
            <span className="roc-direct">Direct</span>
            <span className="roc-cdh">Crit dir.</span>
            <span className="roc-maxhit">Max hit</span>
            <span>Dead</span>
          </li>
          {rows.map((row, index) => {
            const job = getJobDefinition(row.job);
            const ruleColor = row.jobColor
              ? hexToRgba(row.jobColor, barOpacity)
              : hexToRgba('#9fc6be', barOpacity);

            return (
              <li
                key={row.key}
                className={[
                  'roc-row',
                  row.isDead ? 'is-dead' : '',
                  row.isPrimary ? 'is-primary' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-current={row.isPrimary ? 'true' : undefined}
              >
                <span className="roc-rank">{index + 1}</span>
                <span className="roc-job" title={`${row.jobName} · ${JOB_ROLE_LABELS[row.role]}`}>
                  {job ? (
                    <JobBadge job={row.job} jobName={row.jobName} bare className="roc-job-icon" />
                  ) : (
                    <span className="roc-job-fallback">—</span>
                  )}
                </span>
                <span className="roc-name" title={`${row.name} · ${row.jobName}`}>
                  {row.name}
                  {row.isPrimary ? <span className="ol-sr-only"> (you)</span> : null}
                </span>
                {showShare ? (
                  <span className="roc-metric" title="Share of encounter damage">
                    {formatPercent(row.damagePercent)}
                  </span>
                ) : null}
                <span className="roc-metric roc-dps" title="Encounter DPS">
                  {formatRate(row.dps)}
                </span>
                <span className="roc-metric roc-crit" title="Critical hit rate">
                  {formatPercent(row.critRate)}
                </span>
                <span className="roc-metric roc-direct" title="Direct hit rate">
                  {formatPercent(row.directHitRate)}
                </span>
                <span className="roc-metric roc-cdh" title="Critical direct hit rate">
                  {formatPercent(row.critDirectHitRate)}
                </span>
                <span className="roc-maxhit" title={row.maxHitName ?? 'Maximum hit'}>
                  <strong>{formatCompact(row.maxHitAmount)}</strong>
                  <em>{row.maxHitName ?? '—'}</em>
                </span>
                <span className="roc-metric roc-deaths" title="Deaths">
                  {row.deaths === undefined ? '—' : row.deaths}
                </span>
                {showBars && barOpacity > 0 && row.barPercent > 0 ? (
                  <span
                    aria-hidden="true"
                    className="roc-rule"
                    style={{ width: `${row.barPercent}%`, backgroundColor: ruleColor }}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      {showFooter ? (
        <footer className="roc-footer">
          <div className="roc-footer-summary">
            <span>Players</span>
            <strong>{rows.length}</strong>
            <span className="roc-footer-rule" aria-hidden="true" />
            <span>Raid DPS</span>
            <strong className="roc-raid-dps">{formatRate(summary.raidDps)}</strong>
          </div>
          <div className="roc-footer-controls">
            {isSimulated && simulation ? (
              <>
                {simulation.phase === 'paused'
                  ? control('Resume overlay simulation', false, onResume, <Play aria-hidden="true" />)
                  : control(
                      'Pause overlay simulation',
                      simulation.phase !== 'running',
                      onPause,
                      <Pause aria-hidden="true" />,
                    )}
                {control('Restart overlay simulation', false, onRestart, <RotateCcw aria-hidden="true" />)}
              </>
            ) : null}
          </div>
        </footer>
      ) : null}
    </section>
  );
}
