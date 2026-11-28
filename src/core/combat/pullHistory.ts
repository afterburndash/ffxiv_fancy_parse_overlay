import type {
  DpsPoint,
  EncounterSnapshot,
  PullHistoryEntry,
} from '@/core/models/combat';

export type CurrentEncounterRef = Pick<
  EncounterSnapshot,
  'encounterId' | 'title'
>;

export interface TrendDisplay {
  points: readonly DpsPoint[];
  previousPulls: readonly PullHistoryEntry[];
  /** True when the chart is showing an archived pull because current data reset. */
  reviewingCompletedPull: boolean;
}

function normalizeTitle(title: string | undefined): string | undefined {
  const trimmed = title?.trim();
  return trimmed ? trimmed.toLocaleLowerCase('en-US') : undefined;
}

/**
 * Select prior pulls that belong in the current comparison chart.
 * ...
 */
export function selectComparisonPulls(
  pastPulls: readonly PullHistoryEntry[],
  current: CurrentEncounterRef | null,
  limit: number,
): PullHistoryEntry[] {
  if (limit <= 0) return [];

  const currentId = current?.encounterId;
  const currentTitle = normalizeTitle(current?.title);

  const eligible = pastPulls.filter((pull) => {
    if (currentId !== undefined && pull.encounterId === currentId) return false;
    if (currentTitle === undefined) return true;
    return normalizeTitle(pull.title) === currentTitle;
  });

  return eligible.slice(-limit);
}

/**
 * Choose the series rendered by the dashboard trend.
 *
 * ACT can emit a fresh/empty encounter immediately after a pull ends, causing
 * the live series to reset. When that happens, show the most recently archived
 * pull instead of hiding the chart. As soon as the new pull has at least two
 * points, the chart switches back to live data.
 */
export function buildTrendDisplay(
  currentPoints: readonly DpsPoint[],
  pastPulls: readonly PullHistoryEntry[],
  current: CurrentEncounterRef | null,
  limit: number,
): TrendDisplay {
  if (currentPoints.length >= 2) {
    return {
      points: currentPoints,
      previousPulls: selectComparisonPulls(pastPulls, current, limit),
      reviewingCompletedPull: false,
    };
  }

  const latestPast = pastPulls.at(-1);
  if (!latestPast) {
    return {
      points: currentPoints,
      previousPulls: selectComparisonPulls(pastPulls, current, limit),
      reviewingCompletedPull: false,
    };
  }

  const olderPulls = pastPulls.filter(
    (pull) => pull.encounterId !== latestPast.encounterId,
  );

  return {
    points: latestPast.points,
    previousPulls: selectComparisonPulls(
      olderPulls,
      { encounterId: latestPast.encounterId, title: latestPast.title },
      limit,
    ),
    reviewingCompletedPull: true,
  };
}
