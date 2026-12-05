import { LineChart as LineChartIcon, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { EChartsType } from 'echarts/core';
import type { DpsPoint, PullHistoryEntry } from '@/core/models/combat';
import type { ThemeId } from '@/store/settingsStore';
import { Segmented } from '@/components/ui/segmented';
import { formatDuration, formatRate } from '@/lib/format';
import { getJobDefinition } from '@/core/models/jobs';
import {
  buildDpsChartOption,
  buildRaidBuffLanes,
  DPS_METRIC_LABELS,
  RAID_BUFF_LANE_PX,
  DPS_TREND_MODE_LABELS,
} from './dpsChartOptions';
import { useDpsTrend } from './useDpsTrend';
import { useTimelineMarkers } from './useTimelineMarkers';
import type {
  DpsChartColors,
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
  /**
   * `overlay` renders with the compact overlay's plain-CSS classes (the page has
   * no Tailwind) and reads its `--ol-*` palette variables.
   */
  surface?: 'dashboard' | 'overlay';
  /** Multiplier for chart text; the overlay passes its text-size scale. */
  textScale?: number;
}

/** First defined CSS variable wins; the dashboard and overlay name theirs differently. */
function cssVariable(names: readonly string[], fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const style = getComputedStyle(document.documentElement);

  for (const name of names) {
    const value = style.getPropertyValue(name).trim();
    if (value) return value;
  }

  return fallback;
}

function readChartColors(presentation: DpsChartPresentation): DpsChartColors {
  return {
    accent: cssVariable(['--accent', '--ol-accent'], '#7ee7f5'),
    muted: cssVariable(['--muted', '--ol-muted'], '#93a6b9'),
    danger: cssVariable(['--danger', '--ol-danger'], '#f58f8f'),
    foreground: cssVariable(['--foreground', '--ol-text'], '#e8f1f8'),
    gridLine: cssVariable(['--grid-line'], 'rgba(255,255,255,0.055)'),
    ...(presentation === 'telemetry'
      ? {
          primary: cssVariable(['--gr-chart-primary'], '#9fc6be'),
          comparison: cssVariable(['--gr-chart-comparison'], '#5b6264'),
          axis: cssVariable(['--gr-chart-axis'], '#7b8283'),
          tooltipBackground: cssVariable(
            ['--gr-chart-tooltip-background'],
            'rgba(11,12,13,0.96)',
          ),
        }
      : {}),
  };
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
  surface = 'dashboard',
  textScale = 1,
}: DpsTrendChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<EChartsType | null>(null);
  // Encounter markers are a dashboard feature; the compact overlay stays lean.
  const markers = useTimelineMarkers(surface === 'dashboard');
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

  // CSS variables only change with theme/presentation, so read them once per
  // change instead of on every ~1 s data update.
  const colorsRef = useRef<{ key: string; colors: DpsChartColors } | null>(
    null,
  );
  // Animate only when the view changes; live data updates redraw instantly.
  const viewKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || status !== 'ready') return;

    const colorKey = `${theme}|${presentation}|${surface}`;
    if (colorsRef.current?.key !== colorKey) {
      colorsRef.current = { key: colorKey, colors: readChartColors(presentation) };
    }
    const viewKey = `${metric}|${mode}|${scope}|${presentation}`;
    const animation = viewKeyRef.current !== viewKey;
    viewKeyRef.current = viewKey;

    chart.setOption(
      {
        ...buildDpsChartOption({
          points,
          previousPulls,
          metric,
          mode,
          scope,
          durationMs,
          markers,
          presentation,
          textScale,
          tight: surface === 'overlay',
          colors: colorsRef.current.colors,
        }),
        animation,
      },
      // Replace only series (their count varies); notMerge would rebuild the
      // tooltip component every data tick and hide a hovered tooltip.
      { replaceMerge: ['series'] },
    );
  }, [
    status,
    points,
    previousPulls,
    metric,
    mode,
    scope,
    durationMs,
    markers,
    theme,
    presentation,
    surface,
    textScale,
  ]);

  const memberView = metric === 'raid' && scope === 'members';
  const overlay = surface === 'overlay';
  const laneCount = overlay ? 0 : buildRaidBuffLanes(markers).length;

  return (
    <div className={overlay ? 'ol-trend-chart' : 'relative'}>
      <div
        ref={containerRef}
        role="img"
        aria-label={
          memberView
            ? 'Individual party member DPS for the displayed pull'
            : `${DPS_METRIC_LABELS[metric]} ${DPS_TREND_MODE_LABELS[mode].toLowerCase()} view across the current and previous pulls`
        }
        className={overlay ? 'ol-trend-canvas' : 'h-[176px] w-full'}
        // The plot keeps its 176 px; raid-buff lanes add height below it.
        style={laneCount > 0 ? { height: 176 + laneCount * RAID_BUFF_LANE_PX + 8 } : undefined}
      />
      {markers.length > 0 ? (
        <p className="sr-only">
          Timeline markers:{' '}
          {markers
            .map((marker) => `${formatDuration(marker.elapsedMs)} ${marker.label}`)
            .join('; ')}
        </p>
      ) : null}

      {status === 'loading' ? (
        <div
          className={
            overlay
              ? 'ol-trend-status'
              : 'pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] text-faint'
          }
        >
          Loading trend…
        </div>
      ) : null}

      {status === 'error' ? (
        <div
          className={
            overlay
              ? 'ol-trend-status is-error'
              : 'absolute inset-0 flex items-center justify-center rounded-lg border border-dashed border-border bg-black/20 px-4 text-center text-[11px] text-muted'
          }
        >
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
  const {
    metric,
    setMetric,
    mode,
    setMode,
    scope,
    setScope,
    memberView,
    memberLegend,
    currentValue,
    hasEnoughData,
    emptyMessage,
    metricOptions,
    modeOptions,
    scopeOptions,
  } = useDpsTrend(points);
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
            options={metricOptions}
            onChange={setMetric}
            ariaLabel="DPS trend metric"
            size="xs"
          />
          <Segmented
            value={mode}
            options={modeOptions}
            onChange={setMode}
            ariaLabel="DPS trend calculation"
            size="xs"
          />
          {metric === 'raid' ? (
            <Segmented
              value={scope}
              options={scopeOptions}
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
            <p className="text-[11px] text-muted">{emptyMessage}</p>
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
