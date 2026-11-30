import { useMemo, useState } from 'react';
import type { DpsPoint } from '@/core/models/combat';
import type { SegmentedOption } from '@/components/ui/segmented';
import {
  availablePointCount,
  buildDpsSeries,
  collectDpsMembers,
  lastSeriesValue,
  type DpsChartScope,
  type DpsMetric,
  type DpsTrendMode,
} from '@/core/combat/dpsSeries';

const DPS_METRIC_OPTIONS: readonly SegmentedOption<DpsMetric>[] = [
  { value: 'personal', label: 'Personal', ariaLabel: 'Show personal DPS' },
  { value: 'raid', label: 'Raid', ariaLabel: 'Show raid DPS' },
];

const DPS_MODE_OPTIONS: readonly SegmentedOption<DpsTrendMode>[] = [
  { value: 'total', label: 'Total', ariaLabel: 'Show fight-to-date average DPS' },
  { value: 'current', label: 'Current', ariaLabel: 'Show rolling current DPS' },
];

const DPS_SCOPE_OPTIONS: readonly SegmentedOption<DpsChartScope>[] = [
  { value: 'combined', label: 'Combined', ariaLabel: 'Show combined raid DPS' },
  {
    value: 'members',
    label: 'Members',
    ariaLabel: 'Show individual party member DPS',
  },
];

function emptyMessage(
  metric: DpsMetric,
  mode: DpsTrendMode,
  memberView: boolean,
): string {
  if (memberView) {
    return 'Party member lines appear once ACT reports combatants with jobs.';
  }
  if (mode === 'current') {
    return metric === 'personal'
      ? 'Current personal DPS appears after five seconds of snapshots for your character.'
      : 'Current raid DPS appears after five seconds of combat data.';
  }
  return metric === 'personal'
    ? 'Personal DPS appears after two combat snapshots for your character.'
    : 'The trend appears after a few seconds of combat data.';
}

/** Shared metric/mode/scope state and derived readings for every DPS trend panel. */
export function useDpsTrend(points: readonly DpsPoint[]) {
  const [metric, setMetric] = useState<DpsMetric>('personal');
  const [mode, setMode] = useState<DpsTrendMode>('total');
  const [scope, setScope] = useState<DpsChartScope>('combined');
  const memberView = metric === 'raid' && scope === 'members';

  const series = useMemo(
    () => buildDpsSeries(points, metric, mode),
    [points, metric, mode],
  );
  const memberLegend = useMemo(
    () => (memberView ? collectDpsMembers(points) : []),
    [points, memberView],
  );

  return {
    metric,
    setMetric,
    mode,
    setMode,
    scope,
    setScope,
    memberView,
    memberLegend,
    currentValue: lastSeriesValue(series),
    hasEnoughData:
      availablePointCount(series) >= 2 &&
      (!memberView || memberLegend.length > 0),
    emptyMessage: emptyMessage(metric, mode, memberView),
    metricOptions: DPS_METRIC_OPTIONS,
    modeOptions: DPS_MODE_OPTIONS,
    scopeOptions: DPS_SCOPE_OPTIONS,
  };
}
