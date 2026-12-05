import type { EChartsCoreOption } from 'echarts/core';
import { getJobDefinition } from '@/core/models/jobs';
import type { DpsPoint, PullHistoryEntry } from '@/core/models/combat';
import {
  buildDpsSeries,
  buildMemberDpsSeries,
  type DpsChartScope,
  type DpsMetric,
  type DpsTrendMode,
} from '@/core/combat/dpsSeries';
import type {
  TimelineMarker,
  TimelineMarkerKind,
} from '@/core/combat/timelineMarkers';
import { hexToRgba } from '@/lib/color';
import { formatCompact, formatDuration, formatRate } from '@/lib/format';

export type { DpsChartScope, DpsMetric, DpsTrendMode };
export type DpsChartPresentation = 'standard' | 'telemetry';

export interface DpsChartColors {
  accent: string;
  muted: string;
  foreground: string;
  /** Death markers; falls back to `foreground`. */
  danger?: string;
  gridLine: string;
  /** Graphic Realism overrides. Standard callers omit them. */
  primary?: string;
  comparison?: string;
  axis?: string;
  tooltipBackground?: string;
}

export interface DpsChartOptionInput {
  points: readonly DpsPoint[];
  previousPulls: readonly PullHistoryEntry[];
  metric: DpsMetric;
  mode: DpsTrendMode;
  scope: DpsChartScope;
  durationMs?: number;
  /** Current-pull encounter markers drawn as vertical lines. */
  markers?: readonly TimelineMarker[];
  colors: DpsChartColors;
  presentation?: DpsChartPresentation;
  /** Multiplies chart text and the margins that hold it. Defaults to 1. */
  textScale?: number;
  /**
   * Minimal margins sized to the axis labels, for space-constrained surfaces
   * (the compact overlay). Labels sit closer to the axes.
   */
  tight?: boolean;
}

export const DPS_METRIC_LABELS: Record<DpsMetric, string> = {
  personal: 'Personal DPS',
  raid: 'Raid DPS',
};

export const DPS_TREND_MODE_LABELS: Record<DpsTrendMode, string> = {
  total: 'Total',
  current: 'Current',
};

function colorWithAlpha(color: string, alpha: number): string {
  return hexToRgba(color, alpha);
}

interface TooltipItem {
  value?: unknown;
  seriesName?: string;
  color?: string;
}

function buildTooltip(
  params: unknown,
  metric: DpsMetric,
  mode: DpsTrendMode,
): string {
  const list = (Array.isArray(params) ? params : [params]).filter(
    (item): item is TooltipItem => typeof item === 'object' && item !== null,
  );

  const firstValue = list.find((item) => Array.isArray(item.value))?.value;
  if (!Array.isArray(firstValue)) return '';

  const elapsed = Number(firstValue[0]);
  if (!Number.isFinite(elapsed)) return '';

  const rows = list.flatMap((item) => {
    if (!Array.isArray(item.value)) return [];
    const value = Number(item.value[1]);
    if (!Number.isFinite(value)) return [];

    const color = item.color ?? 'currentColor';
    return [
      `<div style="display:flex;align-items:center;gap:8px;justify-content:space-between;margin-top:4px;min-width:150px">` +
        `<span style="display:inline-flex;align-items:center;gap:5px;opacity:.72">` +
        `<span style="width:7px;height:2px;border-radius:2px;background:${color}"></span>` +
        `${item.seriesName ?? ''}</span>` +
        `<strong style="font-variant-numeric:tabular-nums">${formatRate(value)}</strong>` +
        `</div>`,
    ];
  });

  if (rows.length === 0) return '';

  return (
    `<div style="font-size:9px;letter-spacing:.12em;text-transform:uppercase;opacity:.58">` +
    `${DPS_METRIC_LABELS[metric]} · ${DPS_TREND_MODE_LABELS[mode]} · ${formatDuration(elapsed)}` +
    `</div>${rows.join('')}`
  );
}

function maxElapsed(
  points: readonly DpsPoint[],
  previousPulls: readonly PullHistoryEntry[],
  durationMs: number | undefined,
): number {
  let maximum = Math.max(durationMs ?? 0, points.at(-1)?.elapsedMs ?? 0);

  for (const pull of previousPulls) {
    maximum = Math.max(maximum, pull.durationMs, pull.points.at(-1)?.elapsedMs ?? 0);
  }

  return Math.max(1_000, maximum);
}

/**
 * Build the ECharts option for the pull-comparison trend.
 *
 * Previous pulls are deliberately low-contrast grey lines, with opacity
 * increasing for more recent pulls. The active pull is the only accented line
 * and carries the subtle area fill. In member scope, the active pull is replaced
 * by one job-colored line per party member; prior pulls are hidden to avoid an
 * unreadable number of series.
 */
export function buildDpsChartOption({
  points,
  previousPulls,
  metric,
  mode,
  scope,
  durationMs,
  markers = [],
  colors,
  presentation = 'standard',
  textScale = 1,
  tight = false,
}: DpsChartOptionInput): EChartsCoreOption {
  const telemetry = presentation === 'telemetry';
  const primaryColor = colors.primary ?? colors.accent;
  const comparisonColor = colors.comparison ?? colors.muted;
  const axisColor = colors.axis ?? colors.muted;
  const memberView = metric === 'raid' && scope === 'members';
  const currentData = buildDpsSeries(points, metric, mode);

  const previousSeries = memberView
    ? []
    : previousPulls.map((pull, index) => {
        const recency = previousPulls.length <= 1
          ? 1
          : (index + 1) / previousPulls.length;
        const alpha = 0.12 + recency * 0.24;
        const color = colorWithAlpha(comparisonColor, alpha);

        return {
          name:
            previousPulls.length > 1 ? `Prior pull ${index + 1}` : 'Prior pull',
          type: 'line' as const,
          data: buildDpsSeries(pull.points, metric, mode),
          smooth: 0.2,
          showSymbol: false,
          connectNulls: false,
          silent: false,
          lineStyle: { width: 1.25, color },
          itemStyle: { color },
          emphasis: { disabled: true },
          z: 1,
        };
      });

  const memberSeries = memberView
    ? buildMemberDpsSeries(points, mode).map((member) => {
        const color = getJobDefinition(member.job)?.color ?? colors.muted;

        return {
          name: member.name,
          type: 'line' as const,
          data: member.data,
          smooth: 0.2,
          showSymbol: false,
          connectNulls: false,
          lineStyle: { width: 1.6, color },
          itemStyle: { color },
          emphasis: { focus: 'series' as const },
          z: 2,
        };
      })
    : [];

  const currentSeries = {
    name: 'Current pull',
    type: 'line' as const,
    data: currentData,
    smooth: telemetry ? 0.08 : 0.22,
    showSymbol: false,
    connectNulls: false,
    lineStyle: { width: telemetry ? 2.4 : 2.2, color: primaryColor },
    itemStyle: { color: primaryColor },
    areaStyle: {
      color: {
        type: 'linear' as const,
        x: 0,
        y: 0,
        x2: 0,
        y2: 1,
        colorStops: [
          { offset: 0, color: colorWithAlpha(primaryColor, telemetry ? 0.08 : 0.2) },
          { offset: 1, color: colorWithAlpha(primaryColor, 0) },
        ],
      },
    },
    emphasis: { focus: 'series' as const },
    z: 3,
  };

  const markerColors: Record<TimelineMarkerKind, string> = {
    death: colors.danger ?? colors.foreground,
    'raid-buff': primaryColor,
    'boss-cast': axisColor,
    wipe: colors.foreground,
    victory: colors.foreground,
  };
  const markerSeries = markers.length === 0
    ? []
    : [
        {
          name: 'Timeline',
          type: 'line' as const,
          data: [],
          z: 4,
          markLine: {
            symbol: 'none',
            animation: false,
            label: { show: false },
            emphasis: {
              label: {
                show: true,
                formatter: '{b}',
                position: 'insideEndTop' as const,
                color: colors.foreground,
                fontSize: 10 * textScale,
              },
            },
            data: markers.map((marker) => ({
              name: marker.label,
              xAxis: marker.elapsedMs,
              lineStyle: {
                width: 1,
                type: marker.kind === 'death' ? ('solid' as const) : ('dashed' as const),
                color: colorWithAlpha(
                  markerColors[marker.kind],
                  marker.kind === 'boss-cast' ? 0.35 : 0.75,
                ),
              },
            })),
          },
        },
      ];

  return {
    animationDuration: 280,
    animationEasing: 'cubicOut',
    grid: tight
      ? {
          left: Math.round(27 * textScale),
          right: Math.round(12 * textScale),
          top: Math.round(7 * textScale),
          bottom: Math.round(15 * textScale),
        }
      : {
          left: Math.round((telemetry ? 52 : 46) * textScale),
          right: 14,
          top: 16,
          bottom: Math.round(26 * textScale),
        },
    tooltip: {
      trigger: 'axis',
      backgroundColor:
        colors.tooltipBackground ?? 'rgba(8, 12, 18, 0.94)',
      borderColor: colorWithAlpha(primaryColor, 0.28),
      borderWidth: 1,
      padding: [8, 10],
      textStyle: { color: colors.foreground, fontSize: 11 * textScale },
      axisPointer: {
        type: 'line',
        lineStyle: { color: colorWithAlpha(primaryColor, 0.32) },
      },
      formatter: (params: unknown) => buildTooltip(params, metric, mode),
    },
    xAxis: {
      type: 'value',
      min: 0,
      max: maxElapsed(points, memberView ? [] : previousPulls, durationMs),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: axisColor,
        fontSize: 9 * textScale,
        ...(tight ? { margin: 4 } : {}),
        formatter: (value: number) => formatDuration(value),
      },
      splitLine: telemetry
        ? { show: true, lineStyle: { color: colors.gridLine, type: 'solid' } }
        : { show: false },
    },
    yAxis: {
      type: 'value',
      min: 0,
      splitNumber: 3,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: axisColor,
        fontSize: 9 * textScale,
        ...(tight ? { margin: 4 } : {}),
        formatter: (value: number) => formatCompact(value),
      },
      splitLine: {
        lineStyle: {
          color: colors.gridLine,
          type: telemetry ? 'solid' : 'dashed',
        },
      },
    },
    series: [
      ...(memberView ? memberSeries : [...previousSeries, currentSeries]),
      ...markerSeries,
    ],
  };
}
