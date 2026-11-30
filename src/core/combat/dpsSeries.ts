import type { DpsMemberPoint, DpsPoint } from '@/core/models/combat';

export type DpsMetric = 'personal' | 'raid';
export type DpsTrendMode = 'total' | 'current';
export type DpsChartScope = 'combined' | 'members';

/** Rolling window used by the "Current" DPS view. */
const CURRENT_DPS_WINDOW_MS = 5_000;

type DpsSeriesData = Array<[number, number | null]>;

export function metricValue(
  point: DpsPoint,
  metric: DpsMetric,
): number | undefined {
  return metric === 'personal' ? point.personalDps : point.raidDps;
}

function damageValue(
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
  getDamage: (pointIndex: number) => number | undefined,
): number | undefined {
  const point = points[index];
  if (!point) return undefined;

  const currentDamage = getDamage(index);
  if (currentDamage === undefined) return undefined;

  const targetElapsed = point.elapsedMs - CURRENT_DPS_WINDOW_MS;
  let startIndex = -1;

  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const candidate = points[cursor];
    if (candidate && candidate.elapsedMs <= targetElapsed) {
      startIndex = cursor;
      break;
    }
  }

  const start = points[startIndex];
  if (!start) return undefined;

  const startDamage = getDamage(startIndex);
  const elapsedMs = point.elapsedMs - start.elapsedMs;
  if (startDamage === undefined || elapsedMs <= 0) return undefined;

  return Math.max(0, (currentDamage - startDamage) / (elapsedMs / 1000));
}

export function rollingMetricValue(
  points: readonly DpsPoint[],
  index: number,
  metric: DpsMetric,
): number | undefined {
  return rollingDamageRate(points, index, (pointIndex) => {
    const point = points[pointIndex];
    return point ? damageValue(point, metric) : undefined;
  });
}

function memberKey(name: string): string {
  return name.trim().toLocaleLowerCase('en-US');
}

/** Index each point's members by normalized name once per series build. */
function indexMembers(
  points: readonly DpsPoint[],
): Array<Map<string, DpsMemberPoint>> {
  return points.map(
    (point) =>
      new Map(
        (point.members ?? []).map((member) => [memberKey(member.name), member]),
      ),
  );
}

interface DpsMemberSeries {
  name: string;
  job?: DpsMemberPoint['job'];
  data: DpsSeriesData;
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
  const indexed = indexMembers(points);

  return collectDpsMembers(points).map((member) => {
    const key = memberKey(member.name);
    const damageAt = (pointIndex: number) =>
      indexed[pointIndex]?.get(key)?.damage;

    return {
      ...member,
      data: points.map((point, index) => {
        const value =
          mode === 'total'
            ? indexed[index]?.get(key)?.dps
            : rollingDamageRate(points, index, damageAt);
        return [point.elapsedMs, value ?? null] as [number, number | null];
      }),
    };
  });
}

/** Build the chart series for the active or archived pull. */
export function buildDpsSeries(
  points: readonly DpsPoint[],
  metric: DpsMetric,
  mode: DpsTrendMode,
): DpsSeriesData {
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

/** Number of points in a built series that carry a value. */
export function availablePointCount(
  data: readonly (readonly [number, number | null])[],
): number {
  return data.reduce(
    (count, entry) => (entry[1] === null ? count : count + 1),
    0,
  );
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
