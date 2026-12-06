import { DungeonRunToggle } from '@/features/overlay/DungeonRunToggle';
import type { ReactNode } from 'react';
import { FlaskConical, Pause, Play, RotateCcw, Settings2, Swords } from 'lucide-react';
import { JOB_ROLE_LABELS } from '@/core/models/jobs';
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
  connectionLabel,
  connectionTone,
  emptyRosterMessage,
} from '@/core/combat/statusView';
import { grTone } from './GRStatusTone';

/**
 * Graphic Realism surface for the compact in-game overlay.
 *
 * Same props and callbacks as the Standard overlay, different presentation:
 * hard-edged instrument rows, monospaced metrics, job color as a small accent.
 * Styled from overlay.css with CEF 95-safe plain CSS.
 */
export function GRCompactOverlay({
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
      className="grc-control"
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
      aria-label="Compact combat overlay · Graphic Realism"
      className={showShare ? 'grc-panel grc-panel--share' : 'grc-panel'}
    >
      <header className="grc-header">
        <div className="grc-mark" aria-hidden="true">
          <Swords />
        </div>
        <div className="grc-heading">
          <div className="grc-kicker">
            Combat telemetry
            {isSimulated ? (
              <span className="grc-sim">
                <FlaskConical aria-hidden="true" /> Sim
              </span>
            ) : null}
          </div>
          <h1 className="grc-title" title={summary.title}>
            {summary.title ?? 'Awaiting encounter'}
          </h1>
          <div className="grc-subtitle">
            {summary.zoneName ?? 'Zone unknown'}
            <span aria-hidden="true"> · </span>
            {summary.playerCount} members
            <span aria-hidden="true"> · </span>
            {combatStateLabel(summary, simulation).label}
          </div>
        </div>
        <div className="grc-readouts">
          <span className="grc-duration">
            {summary.durationMs === undefined
              ? '—'
              : formatDuration(summary.durationMs)}
          </span>
          <span
            className={`grc-status grc-status--${grTone(connectionTone(connection.status))}`}
          >
            <span className="grc-status__mark" aria-hidden="true" />
            {connectionLabel(connection.status)}
          </span>
        </div>
        <DungeonRunToggle className="grc-settings" />
        <button
          type="button"
          className="grc-settings"
          aria-label="Overlay settings"
          title="Overlay settings"
          onClick={onOpenSettings}
        >
          <Settings2 aria-hidden="true" />
        </button>
      </header>

      {rows.length === 0 ? (
        <div className="grc-empty">
          <strong>{empty.title}</strong>
          <span>{empty.detail}</span>
        </div>
      ) : (
        <ol className="grc-list">
          <li className="grc-columns" aria-hidden="true">
            <span />
            <span>Job</span>
            <span>Name</span>
            {showShare ? <span>D%</span> : null}
            <span>DPS</span>
            <span className="grc-ch">CH</span>
            <span className="grc-dh">DH</span>
            <span className="grc-cdh">!!!</span>
            <span className="grc-maxhit">Max Hit</span>
            <span>Dead</span>
          </li>
          {rows.map((row, index) => {
            const { jobColor } = row;
            const barColor = jobColor
              ? hexToRgba(jobColor, 0.38 * barOpacity)
              : hexToRgba('#7ea9a2', 0.3 * barOpacity);

            return (
              <li
                key={row.key}
                className={[
                  'grc-row',
                  row.isDead ? 'is-dead' : '',
                  row.isPrimary ? 'is-primary' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-current={row.isPrimary ? 'true' : undefined}
              >
                {showBars && barOpacity > 0 && row.barPercent > 0 ? (
                  <span
                    aria-hidden="true"
                    className="grc-row-bar"
                    style={{ width: `${row.barPercent}%`, background: barColor }}
                  />
                ) : null}
                <span className="grc-rank">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span
                  className="grc-job"
                  style={{ color: jobColor ?? undefined }}
                  title={`${row.jobName} · ${JOB_ROLE_LABELS[row.role]}`}
                >
                  {row.job ?? '—'}
                </span>
                <span className="grc-name" title={`${row.name} · ${row.jobName}`}>
                  {row.name}
                  {row.isPrimary ? <span className="ol-sr-only"> (you)</span> : null}
                </span>
                {showShare ? (
                  <span className="grc-metric" title="Damage share">
                    {formatPercent(row.damagePercent)}
                  </span>
                ) : null}
                <span className="grc-metric grc-dps" title="Encounter DPS">
                  {formatRate(row.dps)}
                </span>
                <span className="grc-metric grc-ch" title="Critical hit rate">
                  {formatPercent(row.critRate)}
                </span>
                <span className="grc-metric grc-dh" title="Direct hit rate">
                  {formatPercent(row.directHitRate)}
                </span>
                <span className="grc-metric grc-cdh" title="Critical direct hit rate">
                  {formatPercent(row.critDirectHitRate)}
                </span>
                <span className="grc-maxhit" title={row.maxHitName ?? 'Maximum hit'}>
                  {formatCompact(row.maxHitAmount)}
                </span>
                <span className="grc-metric" title="Deaths">
                  {row.deaths === undefined ? '—' : row.deaths}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {showFooter ? (
        <footer className="grc-footer">
          <div className="grc-footer-summary">
            <span className="grc-footer-label">Actors</span>
            <strong>{rows.length}</strong>
            <span className="grc-footer-rule" aria-hidden="true" />
            <span className="grc-footer-label">Raid DPS</span>
            <strong className="grc-footer-dps">{formatRate(summary.raidDps)}</strong>
          </div>
          <div className="grc-footer-controls">
            {isSimulated ? <span className="grc-footer-sim">Sim</span> : null}
            {isSimulated && simulation ? (
              <>
                {simulation.phase === 'paused'
                  ? control(
                      'Resume overlay simulation',
                      false,
                      onResume,
                      <Play aria-hidden="true" />,
                    )
                  : control(
                      'Pause overlay simulation',
                      simulation.phase !== 'running',
                      onPause,
                      <Pause aria-hidden="true" />,
                    )}
                {control(
                  'Restart overlay simulation',
                  false,
                  onRestart,
                  <RotateCcw aria-hidden="true" />,
                )}
              </>
            ) : null}
          </div>
        </footer>
      ) : null}
    </section>
  );
}
