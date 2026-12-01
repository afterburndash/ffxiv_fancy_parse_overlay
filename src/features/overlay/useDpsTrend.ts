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

/** External (e.g. persisted) control state; omit to keep it in the hook. */
export interface DpsTrendControls {
  metric: DpsMetric;
  mode: DpsTrendMode;
  scope: DpsChartScope;
  setMetric: (metric: DpsMetric) => void;
  setMode: (mode: DpsTrendMode) => void;
  setScope: (scope: DpsChartScope) => void;
}

/** Shared metric/mode/scope state and derived readings for every DPS trend panel. */
export function useDpsTrend(
  points: readonly DpsPoint[],
  controls?: DpsTrendControls,
) {
  const [localMetric, setLocalMetric] = useState<DpsMetric>('personal');
  const [localMode, setLocalMode] = useState<DpsTrendMode>('total');
  const [localScope, setLocalScope] = useState<DpsChartScope>('combined');
  const metric = controls?.metric ?? localMetric;
  const mode = controls?.mode ?? localMode;
  const scope = controls?.scope ?? localScope;
  const setMetric = controls?.setMetric ?? setLocalMetric;
  const setMode = controls?.setMode ?? setLocalMode;
  const setScope = controls?.setScope ?? setLocalScope;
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
