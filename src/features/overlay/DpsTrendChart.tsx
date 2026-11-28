import { LineChart as LineChartIcon, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { EChartsType } from 'echarts/core';
import type { DpsPoint, PullHistoryEntry } from '@/core/models/combat';
import type { ThemeId } from '@/store/settingsStore';
import { Segmented } from '@/components/ui/segmented';
import { formatRate } from '@/lib/format';
import { getJobDefinition } from '@/core/models/jobs';
import {
  buildDpsChartOption,
  buildDpsSeries,
  collectDpsMembers,
  DPS_METRIC_LABELS,
  DPS_TREND_MODE_LABELS,
  lastSeriesValue,
} from './dpsChartOptions';
import type {
  DpsChartPresentation,
  DpsChartScope,
  DpsMetric,
  DpsTrendMode,
} from './dpsChartOptions';

interface DpsTrendChartProps {
  points: readonly DpsPoint[];
  previousPulls: readonly PullHistoryEntry[];
  metric: DpsMetric;
  mode: DpsTrendMode;
  scope: DpsChartScope;
  durationMs?: number;
  theme: ThemeId;
  presentation?: DpsChartPresentation;
}

function cssVariable(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value || fallback;
}

/**
 * The chart instance is created once and updated with a complete option object
 * whenever data, metric, or theme changes. Rebuilding the option lets the
 * previous-pull series count change without leaving stale ECharts series.
 */
export function DpsTrendChart({
  points,
  previousPulls,
  metric,
  mode,
  scope,
  durationMs,
  theme,
  presentation = 'standard',
}: DpsTrendChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<EChartsType | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let observer: ResizeObserver | undefined;

    setStatus('loading');

    void (async () => {
      try {
        const { echarts } = await import('@/lib/echarts');
        if (cancelled) return;

        const chart = echarts.init(container);
        chartRef.current = chart;

        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(() => chart.resize());
          observer.observe(container);
        }

        setStatus('ready');
      } catch (error) {
        console.error('[Chart] Failed to load the DPS trend chart.', error);
        if (!cancelled) setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      observer?.disconnect();
      chartRef.current?.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || status !== 'ready') return;

    chart.setOption(
      buildDpsChartOption({
        points,
        previousPulls,
        metric,
        mode,
        scope,
        durationMs,
        presentation,
        colors: {
          accent: cssVariable('--accent', '#7ee7f5'),
          muted: cssVariable('--muted', '#93a6b9'),
          foreground: cssVariable('--foreground', '#e8f1f8'),
          gridLine: cssVariable('--grid-line', 'rgba(255,255,255,0.055)'),
          ...(presentation === 'telemetry'
            ? {
                primary: cssVariable('--gr-chart-primary', '#9fc6be'),
                comparison: cssVariable('--gr-chart-comparison', '#5b6264'),
                axis: cssVariable('--gr-chart-axis', '#7b8283'),
                tooltipBackground: cssVariable(
                  '--gr-chart-tooltip-background',
                  'rgba(11,12,13,0.96)',
                ),
              }
            : {}),
        },
      }),
      { notMerge: true },
    );
    // `theme` and `presentation` are dependencies because CSS variables are
    // read at render time and are overridden by the active visual mode.
  }, [
    status,
    points,
    previousPulls,
    metric,
    mode,
    scope,
    durationMs,
    theme,
    presentation,
  ]);

  const memberView = metric === 'raid' && scope === 'members';

  return (
    <div className="relative">
      <div
        ref={containerRef}
        role="img"
        aria-label={
          memberView
            ? 'Individual party member DPS for the displayed pull'
            : `${DPS_METRIC_LABELS[metric]} ${DPS_TREND_MODE_LABELS[mode].toLowerCase()} view across the current and previous pulls`
        }
        className="h-[176px] w-full"
      />

      {status === 'loading' ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] text-faint">
          Loading trend…
        </div>
      ) : null}

      {status === 'error' ? (
        <div className="absolute inset-0 flex items-center justify-center rounded-lg border border-dashed border-border bg-black/20 px-4 text-center text-[11px] text-muted">
          The trend chart could not be loaded. Combat data is unaffected.
        </div>
      ) : null}
    </div>
  );
}

interface DpsTrendCardProps {
  points: readonly DpsPoint[];
  previousPulls: readonly PullHistoryEntry[];
  durationMs?: number;
  theme: ThemeId;
  reviewingCompletedPull?: boolean;
  onClearHistory?: () => void;
}

export function DpsTrendCard({
  points,
  previousPulls,
  durationMs,
  theme,
  reviewingCompletedPull = false,
  onClearHistory,
}: DpsTrendCardProps) {
  const [metric, setMetric] = useState<DpsMetric>('personal');
  const [mode, setMode] = useState<DpsTrendMode>('total');
  const [scope, setScope] = useState<DpsChartScope>('combined');
  const memberView = metric === 'raid' && scope === 'members';
  const memberLegend = memberView ? collectDpsMembers(points) : [];
  const series = buildDpsSeries(points, metric, mode);
  const currentValue = lastSeriesValue(series);
  const availablePointCount = series.reduce(
    (count, entry) => (entry[1] === null ? count : count + 1),
    0,
  );
  const hasEnoughData =
    availablePointCount >= 2 && (!memberView || memberLegend.length > 0);
  const hasPreviousPulls = previousPulls.length > 0;

  return (
    <section
      aria-labelledby="trend-heading"
      className="panel animate-rise-in p-4 [animation-delay:240ms]"
    >
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="section-label">Momentum</div>
          <h2
            id="trend-heading"
            className="mt-1 text-sm font-semibold tracking-tight text-foreground"
          >
            DPS trend
          </h2>
        </div>

        <div className="text-right">
          <div className="tabular text-lg font-semibold leading-none text-foreground">
            {formatRate(currentValue)}
          </div>
          <div className="mt-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
            {metric === 'personal' ? 'Personal' : 'Raid'} ·{' '}
            {memberView ? 'members · ' : ''}
            {mode === 'total' ? 'total' : 'current'}
            {reviewingCompletedPull ? ' · last pull' : ''}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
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

        {!memberView ? (
          <div className="flex items-center gap-2.5 text-[9px] text-faint">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-px w-3.5 rounded-full bg-accent"
              />
              {reviewingCompletedPull ? 'Latest' : 'This pull'}
            </span>
            {hasPreviousPulls ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-px w-3.5 rounded-full bg-muted/50"
                />
                {previousPulls.length} prior
              </span>
            ) : null}
            {hasPreviousPulls && onClearHistory ? (
              <button
                type="button"
                onClick={onClearHistory}
                aria-label="Clear previous pull comparison"
                title="Clear previous pull comparison"
                className="flex size-4 items-center justify-center rounded text-faint transition-colors hover:bg-white/[0.06] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
              >
                <Trash2 className="size-3" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-3">
        {hasEnoughData ? (
          <DpsTrendChart
            points={points}
            previousPulls={previousPulls}
            metric={metric}
            mode={mode}
            scope={scope}
            durationMs={durationMs}
            theme={theme}
          />
        ) : (
          <div className="flex h-[176px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/70 bg-black/10 px-4 text-center">
            <LineChartIcon className="size-4 text-faint" aria-hidden="true" />
            <p className="text-[11px] text-muted">
              {memberView
                ? 'Party member lines appear once ACT reports combatants with jobs.'
                : mode === 'current'
                  ? metric === 'personal'
                    ? 'Current personal DPS appears after five seconds of snapshots for your character.'
                    : 'Current raid DPS appears after five seconds of combat data.'
                  : metric === 'personal'
                    ? 'Personal DPS appears after two combat snapshots for your character.'
                    : 'The trend appears after a few seconds of combat data.'}
            </p>
          </div>
        )}
      </div>

      {memberView && memberLegend.length > 0 ? (
        <ul
          aria-label="Party member chart legend"
          className="mt-2 flex flex-wrap gap-x-3 gap-y-1"
        >
          {memberLegend.map((member) => {
            const color = getJobDefinition(member.job)?.color ?? '#93a6b9';

            return (
              <li
                key={member.name}
                className="flex items-center gap-1.5 text-[9px] text-muted"
              >
                <span
                  aria-hidden="true"
                  className="h-px w-3 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span className="max-w-[150px] truncate">{member.name}</span>
              </li>
            );
          })}
        </ul>
      ) : null}

      {mode === 'current' && hasEnoughData ? (
        <p className="mt-2 text-[9px] leading-relaxed text-faint">
          Current DPS uses a rolling 5-second damage window.
        </p>
      ) : null}

      {memberView ? (
        <p className="mt-2 text-[9px] leading-relaxed text-faint">
          Each line is one party member for the displayed pull. Prior pulls are
          hidden in this view; switch to Combined to compare them.
        </p>
      ) : hasPreviousPulls ? (
        <p className="mt-2 text-[9px] leading-relaxed text-faint">
          {reviewingCompletedPull
            ? 'Showing your latest completed pull. Grey lines are earlier pulls of this encounter.'
            : 'Grey lines are earlier pulls of this encounter.'}{' '}
          Switch between Personal and Raid, or Total and Current, to compare both
          views.
        </p>
      ) : null}
    </section>
  );
}
