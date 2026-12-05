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
import { raidBuffAbbreviation, raidBuffIconSrc } from './raidBuffIcons';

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

/** Pixel height of one raid-buff lane below the plot. */
export const RAID_BUFF_LANE_PX = 16;

export interface RaidBuffLane {
  /** `Status · Player`; one lane per player's buff. */
  key: string;
  status: string;
  windows: { startMs: number; endMs: number }[];
}

/** Raid-buff markers grouped into lanes in order of first use. */
export function buildRaidBuffLanes(markers: readonly TimelineMarker[]): RaidBuffLane[] {
  const lanes = new Map<string, RaidBuffLane>();
  for (const marker of markers) {
    if (marker.kind !== 'raid-buff' || !marker.status) continue;
    let lane = lanes.get(marker.label);
    if (!lane) {
      lane = { key: marker.label, status: marker.status, windows: [] };
      lanes.set(marker.label, lane);
    }
    // Missing duration: draw a short stub so the use is still visible.
    lane.windows.push({
      startMs: marker.elapsedMs,
      endMs: marker.elapsedMs + (marker.durationMs ?? 1_000),
    });
  }
  return [...lanes.values()];
}

function colorWithAlpha(color: string, alpha: number): string {
  return hexToRgba(color, alpha);
}

interface TooltipItem {
  axisValue?: unknown;
  value?: unknown;
  seriesName?: string;
  color?: string;
}

function buildTooltip(
  params: unknown,
  metric: DpsMetric,
  mode: DpsTrendMode,
  lanes: readonly RaidBuffLane[],
): string {
  const list = (Array.isArray(params) ? params : [params]).filter(
    (item): item is TooltipItem => typeof item === 'object' && item !== null,
  );

  const firstValue = list.find((item) => Array.isArray(item.value))?.value;
  if (!Array.isArray(firstValue)) return '';

  // Prefer the pointer position: buff-lane points snap to window edges.
  const elapsed = Number(list[0]?.axisValue ?? firstValue[0]);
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

  const activeBuffs = lanes.filter((lane) =>
    lane.windows.some((window) => elapsed >= window.startMs && elapsed <= window.endMs),
  );
  if (activeBuffs.length > 0) {
    rows.push(
      `<div style="margin-top:6px;font-size:9px;letter-spacing:.12em;text-transform:uppercase;opacity:.58">Buffs up</div>` +
        activeBuffs.map((lane) => `<div style="margin-top:2px;opacity:.86">${lane.key}</div>`).join(''),
    );
  }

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
  // Raid buffs get their own lanes below the plot instead of vertical lines.
  const lineMarkers = markers.filter((marker) => marker.kind !== 'raid-buff');
  const lanes = tight ? [] : buildRaidBuffLanes(markers);
  const stripHeight = lanes.length * RAID_BUFF_LANE_PX;
  const hasStrip = lanes.length > 0;

  const markerSeries = lineMarkers.length === 0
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
            data: lineMarkers.map((marker) => ({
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

  const buffColor = colorWithAlpha(primaryColor, 0.6);
  const laneSeries = lanes.map((lane) => ({
    name: lane.key,
    type: 'line' as const,
    xAxisIndex: 1,
    yAxisIndex: 1,
    // Each window is a thick segment; '-' breaks the line between windows.
    data: lane.windows.flatMap((window) => [
      [window.startMs, lane.key],
      [window.endMs, lane.key],
      '-',
    ]),
    symbol: 'none',
    connectNulls: false,
    silent: true,
    animation: false,
    lineStyle: { width: RAID_BUFF_LANE_PX - 6, color: buffColor, cap: 'butt' as const },
    itemStyle: { color: buffColor },
    z: 2,
  }));

  const xMax = maxElapsed(points, memberView ? [] : previousPulls, durationMs);
  const xAxisLabel = {
    color: axisColor,
    fontSize: 9 * textScale,
    ...(tight ? { margin: 4 } : {}),
    formatter: (value: number) => formatDuration(value),
  };
  const xSplitLine = telemetry
    ? { show: true, lineStyle: { color: colors.gridLine, type: 'solid' } }
    : { show: false };
  const xAxisBase = { type: 'value', min: 0, max: xMax, axisLine: { show: false }, axisTick: { show: false } };
  const iconRich = Object.fromEntries(
    lanes.flatMap((lane, index) => {
      const src = raidBuffIconSrc(lane.status);
      return src ? [[`i${index}`, { height: RAID_BUFF_LANE_PX - 2, width: (RAID_BUFF_LANE_PX - 2) * 0.75, backgroundColor: { image: src } }]] : [];
    }),
  );
  const mainGrid = tight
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
        bottom: Math.round(26 * textScale) + (hasStrip ? stripHeight + 8 : 0),
      };

  const valueYAxis = {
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
  };
  const laneYAxis = {
    type: 'category',
    gridIndex: 1,
    inverse: true,
    data: lanes.map((lane) => lane.key),
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { show: false },
    axisLabel: {
      margin: 6,
      color: axisColor,
      fontSize: 8 * textScale,
      fontWeight: 600,
      rich: iconRich,
      formatter: (_: string, index: number) => {
        const lane = lanes[index];
        if (!lane) return '';
        return iconRich[`i${index}`] ? `{i${index}|}` : raidBuffAbbreviation(lane.status);
      },
    },
  };

  return {
    animationDuration: 280,
    animationEasing: 'cubicOut',
    grid: hasStrip
      ? [
          mainGrid,
          { left: mainGrid.left, right: mainGrid.right, bottom: Math.round(26 * textScale), height: stripHeight },
        ]
      : mainGrid,
    // Hovering the buff lanes drives the same tooltip as the plot.
    ...(hasStrip ? { axisPointer: { link: [{ xAxisIndex: 'all' }] } } : {}),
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
      formatter: (params: unknown) => buildTooltip(params, metric, mode, lanes),
    },
    xAxis: hasStrip
      ? [
          { ...xAxisBase, axisLabel: { show: false }, splitLine: xSplitLine },
          { ...xAxisBase, gridIndex: 1, axisLabel: xAxisLabel, splitLine: xSplitLine },
        ]
      : { ...xAxisBase, axisLabel: xAxisLabel, splitLine: xSplitLine },
    yAxis: hasStrip ? [valueYAxis, laneYAxis] : valueYAxis,
    series: [
      ...(memberView ? memberSeries : [...previousSeries, currentSeries]),
      ...markerSeries,
      ...laneSeries,
    ],
  };
}
