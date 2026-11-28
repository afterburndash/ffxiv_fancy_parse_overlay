import type { EChartsCoreOption } from 'echarts/core';
import { getJobDefinition } from '@/core/models/jobs';
import type {
  DpsMemberPoint,
  DpsPoint,
  PullHistoryEntry,
} from '@/core/models/combat';
import { hexToRgba } from '@/lib/color';
import { formatCompact, formatDuration, formatRate } from '@/lib/format';

export type DpsMetric = 'personal' | 'raid';
export type DpsTrendMode = 'total' | 'current';
export type DpsChartScope = 'combined' | 'members';
export type DpsChartPresentation = 'standard' | 'telemetry';

/** Rolling window used by the "Current" DPS view. */
export const CURRENT_DPS_WINDOW_MS = 5_000;

export interface DpsChartColors {
  accent: string;
  muted: string;
  foreground: string;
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
  colors: DpsChartColors;
  presentation?: DpsChartPresentation;
}

export const DPS_METRIC_LABELS: Record<DpsMetric, string> = {
  personal: 'Personal DPS',
  raid: 'Raid DPS',
};

export const DPS_TREND_MODE_LABELS: Record<DpsTrendMode, string> = {
  total: 'Total',
  current: 'Current',
};

export const DPS_SCOPE_LABELS: Record<DpsChartScope, string> = {
  combined: 'Combined',
  members: 'Members',
};

export function metricValue(
  point: DpsPoint,
  metric: DpsMetric,
): number | undefined {
  return metric === 'personal' ? point.personalDps : point.raidDps;
}

export function damageValue(
  point: DpsPoint,
  metric: DpsMetric,
): number | undefined {
  return metric === 'personal' ? point.personalDamage : point.raidDamage;
}

/**
 * Compute the rolling DPS ending at a point.
 *
 * The chart receives one CombatData snapshot per second. A cumulative average
 * hides bursts and deaths, so "Current" uses the damage delta across a trailing
 * five-second window. Points before the window has enough history return
 * `undefined` and render as a gap.
 */
function rollingDamageRate(
  points: readonly DpsPoint[],
  index: number,
  getDamage: (point: DpsPoint) => number | undefined,
): number | undefined {
  const point = points[index];
  if (!point) return undefined;

  const currentDamage = getDamage(point);
  if (currentDamage === undefined) return undefined;

  const targetElapsed = point.elapsedMs - CURRENT_DPS_WINDOW_MS;
  let start: DpsPoint | undefined;

  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const candidate = points[cursor];
    if (!candidate) continue;
    if (candidate.elapsedMs <= targetElapsed) {
      start = candidate;
      break;
    }
  }

  if (!start) return undefined;

  const startDamage = getDamage(start);
  const elapsedMs = point.elapsedMs - start.elapsedMs;
  if (startDamage === undefined || elapsedMs <= 0) return undefined;

  return Math.max(0, (currentDamage - startDamage) / (elapsedMs / 1000));
}

export function rollingMetricValue(
  points: readonly DpsPoint[],
  index: number,
  metric: DpsMetric,
): number | undefined {
  return rollingDamageRate(points, index, (point) =>
    damageValue(point, metric),
  );
}

function memberKey(name: string): string {
  return name.trim().toLocaleLowerCase('en-US');
}

export function findDpsMember(
  point: DpsPoint,
  name: string,
): DpsMemberPoint | undefined {
  const key = memberKey(name);
  return point.members?.find((member) => memberKey(member.name) === key);
}

export function rollingMemberValue(
  points: readonly DpsPoint[],
  index: number,
  name: string,
): number | undefined {
  return rollingDamageRate(points, index, (point) =>
    findDpsMember(point, name)?.damage,
  );
}

export interface DpsMemberSeries {
  name: string;
  job?: DpsMemberPoint['job'];
  data: Array<[number, number | null]>;
}

/**
 * Collect the union of members across the displayed points. Unioning keeps a
 * member's earlier line visible if they leave the encounter mid-pull.
 */
export function collectDpsMembers(
  points: readonly DpsPoint[],
): Array<Pick<DpsMemberPoint, 'name' | 'job'>> {
  const members = new Map<string, Pick<DpsMemberPoint, 'name' | 'job'>>();

  for (const point of points) {
    for (const member of point.members ?? []) {
      const key = memberKey(member.name);
      if (!members.has(key)) {
        members.set(key, { name: member.name, job: member.job });
      }
    }
  }

  return [...members.values()];
}

/** Build one line per party member for the active pull. */
export function buildMemberDpsSeries(
  points: readonly DpsPoint[],
  mode: DpsTrendMode,
): DpsMemberSeries[] {
  return collectDpsMembers(points).map((member) => ({
    ...member,
    data: points.map((point, index) => {
      const value =
        mode === 'total'
          ? findDpsMember(point, member.name)?.dps
          : rollingMemberValue(points, index, member.name);
      return [point.elapsedMs, value ?? null] as [number, number | null];
    }),
  }));
}

/** Build the chart series for the active or archived pull. */
export function buildDpsSeries(
  points: readonly DpsPoint[],
  metric: DpsMetric,
  mode: DpsTrendMode,
): Array<[number, number | null]> {
  return points.map((point, index) => {
    const value =
      mode === 'total'
        ? metricValue(point, metric)
        : rollingMetricValue(points, index, metric);
    return [point.elapsedMs, value ?? null];
  });
}

/** Latest non-null value in a built series. */
export function lastSeriesValue(
  data: readonly (readonly [number, number | null])[],
): number | undefined {
  for (let index = data.length - 1; index >= 0; index -= 1) {
    const value = data[index]?.[1];
    if (value !== null && value !== undefined) return value;
  }
  return undefined;
}

export function lastMetricValue(
  points: readonly DpsPoint[],
  metric: DpsMetric,
): number | undefined {
  for (let index = points.length - 1; index >= 0; index -= 1) {
    const point = points[index];
    if (!point) continue;
    const value = metricValue(point, metric);
    if (value !== undefined) return value;
  }
  return undefined;
}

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
  colors,
  presentation = 'standard',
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

  return {
    animationDuration: 280,
    animationEasing: 'cubicOut',
    grid: { left: telemetry ? 52 : 46, right: 14, top: 16, bottom: 26 },
    tooltip: {
      trigger: 'axis',
      backgroundColor:
        colors.tooltipBackground ?? 'rgba(8, 12, 18, 0.94)',
      borderColor: colorWithAlpha(primaryColor, 0.28),
      borderWidth: 1,
      padding: [8, 10],
      textStyle: { color: colors.foreground, fontSize: 11 },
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
        fontSize: 9,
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
        fontSize: 9,
        formatter: (value: number) => formatCompact(value),
      },
      splitLine: {
        lineStyle: {
          color: colors.gridLine,
          type: telemetry ? 'solid' : 'dashed',
        },
      },
    },
    series: memberView ? memberSeries : [...previousSeries, currentSeries],
  };
}
