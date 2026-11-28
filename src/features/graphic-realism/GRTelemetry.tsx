import { LineChart as LineChartIcon, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { DpsPoint, PullHistoryEntry } from '@/core/models/combat';
import type { ThemeId } from '@/store/settingsStore';
import { getJobDefinition } from '@/core/models/jobs';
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
import { formatRate } from '@/lib/format';
import { GRSectionHead } from './GRStatus';

interface GRTelemetryProps {
  points: readonly DpsPoint[];
  previousPulls: readonly PullHistoryEntry[];
  durationMs?: number;
  theme: ThemeId;
  reviewingCompletedPull?: boolean;
  onClearHistory?: () => void;
}

/**
 * Presentation-only wrapper around the existing ECharts trend. Metric, mode,
 * scope, series construction and comparison history are the exact same pure
 * functions used by the Standard chart.
 */
export function GRTelemetry({
  points,
  previousPulls,
  durationMs,
  theme,
  reviewingCompletedPull = false,
  onClearHistory,
}: GRTelemetryProps) {
  const [metric, setMetric] = useState<DpsMetric>('personal');
  const [mode, setMode] = useState<DpsTrendMode>('total');
  const [scope, setScope] = useState<DpsChartScope>('combined');

  const memberView = metric === 'raid' && scope === 'members';
  const memberLegend = memberView ? collectDpsMembers(points) : [];
  const series = buildDpsSeries(points, metric, mode);
  const currentValue = lastSeriesValue(series);
  const availablePoints = series.filter((entry) => entry[1] !== null).length;
  const hasEnoughData =
    availablePoints >= 2 && (!memberView || memberLegend.length > 0);
  const hasPreviousPulls = previousPulls.length > 0;

  return (
    <section className="gr-panel gr-telemetry" aria-labelledby="gr-telemetry-title">
      <GRSectionHead
        index="04"
        title="Telemetry"
        meta={`${DPS_METRIC_LABELS[metric]} · ${DPS_TREND_MODE_LABELS[mode]} · ${points.length} samples`}
      />
      <h2 id="gr-telemetry-title" className="sr-only">
        DPS trend
      </h2>

      <div className="gr-telemetry__head">
        <div>
          <span className="gr-label">Current reading</span>
          <strong className="gr-telemetry__value">{formatRate(currentValue)}</strong>
          <span className="gr-telemetry__unit">
            {metric === 'personal' ? 'Personal' : 'Raid'}
            {memberView ? ' · members' : ''}
            {reviewingCompletedPull ? ' · last pull' : ''}
          </span>
        </div>

        <div className="gr-telemetry__controls">
          <Segmented
            className="gr-segments"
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
            className="gr-segments"
            value={mode}
            options={[
              {
                value: 'total',
                label: 'Total',
                ariaLabel: 'Show fight-to-date average DPS',
              },
              {
                value: 'current',
                label: 'Current',
                ariaLabel: 'Show rolling current DPS',
              },
            ]}
            onChange={setMode}
            ariaLabel="DPS trend calculation"
            size="xs"
          />
          {metric === 'raid' ? (
            <Segmented
              className="gr-segments"
              value={scope}
              options={[
                {
                  value: 'combined',
                  label: 'Combined',
                  ariaLabel: 'Show combined raid DPS',
                },
                {
                  value: 'members',
                  label: 'Members',
                  ariaLabel: 'Show individual party member DPS',
                },
              ]}
              onChange={setScope}
              ariaLabel="Raid DPS chart scope"
              size="xs"
            />
          ) : null}
        </div>
      </div>

      {hasEnoughData ? (
        <div className="gr-telemetry__plot">
          <DpsTrendChart
            points={points}
            previousPulls={previousPulls}
            durationMs={durationMs}
            theme={theme}
            metric={metric}
            mode={mode}
            scope={scope}
            presentation="telemetry"
          />
        </div>
      ) : (
        <div className="gr-telemetry__empty">
          <LineChartIcon aria-hidden="true" />
          <span>
            {memberView
              ? 'Member lines appear once combatants with jobs are reported.'
              : mode === 'current'
                ? 'Current DPS appears after five seconds of snapshots.'
                : 'The trend appears after two combat snapshots.'}
          </span>
        </div>
      )}

      <div className="gr-telemetry__foot">
        <div className="gr-legend">
          <span className="gr-legend__item">
            <span className="gr-legend__line gr-legend__line--primary" />
            {reviewingCompletedPull ? 'Latest pull' : 'This pull'}
          </span>
          {hasPreviousPulls && !memberView ? (
            <span className="gr-legend__item">
              <span className="gr-legend__line gr-legend__line--prior" />
              {previousPulls.length} prior
            </span>
          ) : null}
        </div>
        {hasPreviousPulls && !memberView && onClearHistory ? (
          <button
            type="button"
            className="gr-clear"
            onClick={onClearHistory}
            aria-label="Clear previous pull comparison"
            title="Clear previous pull comparison"
          >
            <Trash2 aria-hidden="true" />
            Clear comparison
          </button>
        ) : null}
      </div>

      {memberLegend.length > 0 ? (
        <ul className="gr-member-legend" aria-label="Party member chart legend">
          {memberLegend.map((member) => (
            <li key={member.name}>
              <span
                aria-hidden="true"
                style={{
                  backgroundColor: getJobDefinition(member.job)?.color ?? 'var(--gr-text-muted)',
                }}
              />
              {member.name}
            </li>
          ))}
        </ul>
      ) : null}

      {mode === 'current' && hasEnoughData ? (
        <p className="gr-note">Current DPS uses a rolling 5-second window.</p>
      ) : null}
    </section>
  );
}
