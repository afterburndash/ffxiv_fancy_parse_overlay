import { describe, expect, it } from 'vitest';
import {
  buildDpsChartOption,
  type DpsChartOptionInput,
} from '@/features/overlay/dpsChartOptions';
import {
  availablePointCount,
  buildDpsSeries,
  buildMemberDpsSeries,
  collectDpsMembers,
  lastMetricValue,
  lastSeriesValue,
  metricValue,
  rollingMetricValue,
} from '@/core/combat/dpsSeries';
import type { DpsPoint, PullHistoryEntry } from '@/core/models/combat';

const COLORS = {
  accent: '#7ee7f5',
  muted: '#93a6b9',
  foreground: '#e8f1f8',
  gridLine: 'rgba(255,255,255,0.055)',
};

const CURRENT: DpsPoint[] = [
  { elapsedMs: 1_000, raidDps: 80_000, personalDps: 14_000, receivedAt: 1 },
  { elapsedMs: 2_000, raidDps: 82_000, personalDps: 14_500, receivedAt: 2 },
];

function prior(
  id: string,
  personalDps: number,
  raidDps: number,
  durationMs = 2_000,
): PullHistoryEntry {
  return {
    encounterId: id,
    title: 'The Gilded Crucible',
    durationMs,
    completedAt: 1,
    points: [
      { elapsedMs: 1_000, raidDps, personalDps, receivedAt: 1 },
      { elapsedMs: durationMs, raidDps: raidDps + 1, personalDps: personalDps + 1, receivedAt: 2 },
    ],
  };
}

function build(overrides: Partial<DpsChartOptionInput> = {}) {
  return buildDpsChartOption({
    points: CURRENT,
    previousPulls: [prior('a', 12_000, 78_000), prior('b', 13_000, 79_000, 3_000)],
    metric: 'personal',
    mode: 'total',
    scope: 'combined',
    durationMs: 2_000,
    colors: COLORS,
    ...overrides,
  }) as {
    series: Array<{
      name: string;
      data: Array<[number, number | null]>;
      lineStyle: { color: string; width: number };
    }>;
    xAxis: { max: number };
    yAxis: { min: number };
  };
}

describe('dpsChartOptions', () => {
  it('reads the selected metric from a point', () => {
    const point = CURRENT[0];
    expect(point).toBeDefined();
    if (!point) return;

    expect(metricValue(point, 'personal')).toBe(14_000);
    expect(metricValue(point, 'raid')).toBe(80_000);
    expect(metricValue({ ...point, personalDps: undefined }, 'personal')).toBeUndefined();
  });

  it('finds the latest non-missing value for the selected metric', () => {
    const points: DpsPoint[] = [
      { elapsedMs: 1_000, raidDps: 100, receivedAt: 1 },
      { elapsedMs: 2_000, raidDps: 110, personalDps: 12, receivedAt: 2 },
      { elapsedMs: 3_000, raidDps: 120, receivedAt: 3 },
    ];

    expect(lastMetricValue(points, 'personal')).toBe(12);
    expect(lastMetricValue(points, 'raid')).toBe(120);
    expect(lastMetricValue([], 'raid')).toBeUndefined();
  });

  it('builds grey prior-pull series beneath the accented current pull', () => {
    const option = build();
    expect(option.series).toHaveLength(3);

    const [oldest, newest, current] = option.series;
    expect(oldest?.name).toBe('Prior pull 1');
    expect(newest?.name).toBe('Prior pull 2');
    expect(current?.name).toBe('Current pull');
    expect(current?.lineStyle.color).toBe(COLORS.accent);
    expect(current?.lineStyle.width).toBe(2.2);
    expect(oldest?.lineStyle.color).toMatch(/^rgba\(/);
    expect(oldest?.lineStyle.color).not.toBe(newest?.lineStyle.color);
    expect(oldest?.data[0]?.[1]).toBe(12_000);
    expect(current?.data[0]?.[1]).toBe(14_000);
  });

  it('switches all series to raid DPS', () => {
    const option = build({ metric: 'raid' });

    expect(option.series[0]?.data[0]?.[1]).toBe(78_000);
    expect(option.series[2]?.data[0]?.[1]).toBe(80_000);
  });

  it('draws ten prior pulls with progressively lower opacity for older pulls', () => {
    const previousPulls = Array.from({ length: 10 }, (_, index) =>
      prior(`prior-${index}`, 12_000 + index * 100, 78_000 + index * 100),
    );

    const option = build({ previousPulls });
    expect(option.series).toHaveLength(11);
    expect(option.series[0]?.name).toBe('Prior pull 1');
    expect(option.series[9]?.name).toBe('Prior pull 10');
    expect(option.series[10]?.name).toBe('Current pull');

    const alphaOf = (color: string): number => {
      const match = /rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/.exec(color);
      return match?.[1] ? Number(match[1]) : Number.NaN;
    };

    const opacities = option.series
      .slice(0, 10)
      .map((series) => alphaOf(series.lineStyle.color));

    for (let index = 1; index < opacities.length; index += 1) {
      expect(opacities[index]).toBeGreaterThan(opacities[index - 1] ?? 0);
    }
    expect(opacities[9]).toBeGreaterThan(opacities[0] ?? 0);
  });

  it('uses the longest pull for the shared elapsed-time axis', () => {
    const option = build({ durationMs: 1_500 });
    expect(option.xAxis.max).toBe(3_000);
    expect(option.yAxis.min).toBe(0);
  });

  it('leaves missing metric values as null gaps', () => {
    const option = build({
      points: [
        { elapsedMs: 1_000, raidDps: 80_000, receivedAt: 1 },
        { elapsedMs: 2_000, raidDps: 82_000, receivedAt: 2 },
      ],
    });

    expect(option.series.at(-1)?.data[0]?.[1]).toBeNull();
  });

  it('computes rolling current DPS from cumulative damage deltas', () => {
    const damages = [1_000, 3_000, 3_000, 4_000, 5_000, 9_000, 9_000];
    const points: DpsPoint[] = damages.map((damage, index) => ({
      elapsedMs: (index + 1) * 1_000,
      raidDamage: damage,
      personalDamage: damage,
      receivedAt: index,
    }));

    // The first four seconds do not have a full five-second window yet.
    expect(rollingMetricValue(points, 3, 'raid')).toBeUndefined();
    // At six seconds, compare against the one-second point.
    expect(rollingMetricValue(points, 5, 'raid')).toBeCloseTo(1_600);
    // At seven seconds, compare against the two-second point.
    expect(rollingMetricValue(points, 6, 'raid')).toBeCloseTo(1_200);

    const series = buildDpsSeries(points, 'raid', 'current');
    expect(series[0]?.[1]).toBeNull();
    expect(series[5]?.[1]).toBeCloseTo(1_600);
    expect(lastSeriesValue(series)).toBeCloseTo(1_200);
  });

  it('uses a rolling window for prior pulls in current mode', () => {
    const previousPulls: PullHistoryEntry[] = [
      {
        encounterId: 'prior',
        title: 'The Gilded Crucible',
        durationMs: 7_000,
        completedAt: 1,
        points: [
          { elapsedMs: 1_000, raidDamage: 1_000, receivedAt: 1 },
          { elapsedMs: 6_000, raidDamage: 9_000, receivedAt: 2 },
          { elapsedMs: 7_000, raidDamage: 9_000, receivedAt: 3 },
        ],
      },
    ];

    const option = build({
      points: CURRENT,
      previousPulls,
      metric: 'raid',
      mode: 'current',
    });

    expect(option.series[0]?.data[1]?.[1]).toBeCloseTo(1_600);
  });

  it('builds one job-colored line per party member in member scope', () => {
    const points: DpsPoint[] = [
      {
        elapsedMs: 1_000,
        receivedAt: 1,
        members: [
          { name: 'Aria Voss', job: 'DRG', dps: 14_000, damage: 14_000 },
          { name: 'Elowen Ash', job: 'WHM', dps: 9_000, damage: 9_000 },
        ],
      },
      {
        elapsedMs: 2_000,
        receivedAt: 2,
        members: [
          { name: 'Aria Voss', job: 'DRG', dps: 14_500, damage: 29_000 },
          { name: 'Elowen Ash', job: 'WHM', dps: 9_300, damage: 18_600 },
        ],
      },
    ];

    const option = build({
      points,
      previousPulls: [prior('a', 12_000, 78_000)],
      metric: 'raid',
      scope: 'members',
    });

    expect(option.series).toHaveLength(2);
    expect(option.series.map((series) => series.name)).toEqual([
      'Aria Voss',
      'Elowen Ash',
    ]);
    expect(option.series[0]?.lineStyle.color).toBe('#4164CD');
    expect(option.series[1]?.lineStyle.color).toBe('#FFF0DC');
    expect(option.series[0]?.data[1]?.[1]).toBe(14_500);
  });

  it('builds total and rolling member series independently', () => {
    const damages = [1_000, 3_000, 3_000, 4_000, 5_000, 9_000, 9_000];
    const points: DpsPoint[] = damages.map((damage, index) => ({
      elapsedMs: (index + 1) * 1_000,
      receivedAt: index,
      members: [
        {
          name: 'Aria Voss',
          job: 'DRG',
          dps: 14_000 + index * 100,
          damage,
        },
      ],
    }));

    const total = buildMemberDpsSeries(points, 'total');
    expect(total[0]?.data.at(-1)?.[1]).toBe(14_600);

    const current = buildMemberDpsSeries(points, 'current');
    expect(current[0]?.data[0]?.[1]).toBeNull();
    expect(current[0]?.data[5]?.[1]).toBeCloseTo(1_600);
    expect(collectDpsMembers(points)).toEqual([
      { name: 'Aria Voss', job: 'DRG' },
    ]);
  });

  it('matches members case-insensitively and counts available points', () => {
    const points: DpsPoint[] = [
      { elapsedMs: 1_000, receivedAt: 1, members: [{ name: 'Aria Voss', dps: 10 }] },
      { elapsedMs: 2_000, receivedAt: 2, members: [{ name: ' aria voss ', dps: 20 }] },
      { elapsedMs: 3_000, receivedAt: 3 },
    ];

    const [aria] = buildMemberDpsSeries(points, 'total');
    expect(aria?.data.map((entry) => entry[1])).toEqual([10, 20, null]);
    expect(availablePointCount(aria?.data ?? [])).toBe(2);
  });
});

describe('telemetry chart presentation', () => {
  interface TelemetryOption {
    grid: { left: number };
    xAxis: { splitLine: { show: boolean } };
    yAxis: { splitLine: { lineStyle: { type: string } } };
    series: Array<{
      name: string;
      data: Array<[number, number | null]>;
      lineStyle: { color: string; width: number };
    }>;
  }

  function buildFull(overrides: Partial<DpsChartOptionInput> = {}): TelemetryOption {
    return buildDpsChartOption({
      points: CURRENT,
      previousPulls: [prior('a', 12_000, 78_000), prior('b', 13_000, 79_000, 3_000)],
      metric: 'personal',
      mode: 'total',
      scope: 'combined',
      durationMs: 2_000,
      colors: COLORS,
      ...overrides,
    }) as unknown as TelemetryOption;
  }

  it('keeps the exact same series data as the Standard chart', () => {
    const standard = buildFull();
    const telemetry = buildFull({
      presentation: 'telemetry',
      colors: {
        ...COLORS,
        primary: '#9fc6be',
        comparison: '#5b6264',
        axis: '#7b8283',
      },
    });

    expect(telemetry.series.map((entry) => entry.data)).toEqual(
      standard.series.map((entry) => entry.data),
    );
  });

  it('uses instrument-style grid, axes and a stronger primary line', () => {
    const option = buildFull({ presentation: 'telemetry' });
    const standard = buildFull();
    const current = option.series.at(-1);

    expect(option.grid.left).toBe(52);
    expect(standard.grid.left).toBe(46);
    expect(option.xAxis.splitLine.show).toBe(true);
    expect(standard.xAxis.splitLine.show).toBe(false);
    expect(option.yAxis.splitLine.lineStyle.type).toBe('solid');
    expect(standard.yAxis.splitLine.lineStyle.type).toBe('dashed');
    expect(current?.lineStyle.width).toBe(2.4);
    expect(standard.series.at(-1)?.lineStyle.width).toBe(2.2);
  });

  it('draws timeline markers as a separate mark-line series, deaths solid', () => {
    const option = build({
      markers: [
        { id: 'a', elapsedMs: 1_000, kind: 'death', label: 'Aria Voss died' },
        { id: 'b', elapsedMs: 1_500, kind: 'boss-cast', label: 'Gilded Ruin' },
      ],
    }) as unknown as {
      series: Array<{
        name: string;
        markLine?: {
          data: Array<{ name: string; xAxis: number; lineStyle: { type: string } }>;
        };
      }>;
    };

    expect(option.series).toHaveLength(4);
    const timeline = option.series.at(-1);
    expect(timeline?.name).toBe('Timeline');
    expect(
      timeline?.markLine?.data.map((line) => [line.xAxis, line.name, line.lineStyle.type]),
    ).toEqual([
      [1_000, 'Aria Voss died', 'solid'],
      [1_500, 'Gilded Ruin', 'dashed'],
    ]);
    expect(build({ markers: [] }).series).toHaveLength(3);
  });

  it('draws raid buffs as one lane per player buff below the plot, not as lines', () => {
    const litany = (id: string, elapsedMs: number) => ({
      id,
      elapsedMs,
      kind: 'raid-buff' as const,
      label: 'Battle Litany · Aria Voss',
      status: 'Battle Litany',
      durationMs: 20_000,
    });
    const option = build({
      markers: [
        litany('a', 10_000),
        { id: 'b', elapsedMs: 11_000, kind: 'raid-buff', label: 'Mystery · Nyx', status: 'Mystery' },
        litany('c', 130_000),
      ],
    }) as unknown as {
      grid: unknown[];
      yAxis: Array<{ data?: string[]; axisLabel: { formatter: (v: string, i: number) => string } }>;
      series: Array<{ name: string; xAxisIndex?: number; data: unknown[]; markLine?: unknown }>;
    };

    expect(option.grid).toHaveLength(2);
    expect(option.series.some((series) => series.markLine)).toBe(false);
    expect(option.yAxis[1]?.data).toEqual(['Battle Litany · Aria Voss', 'Mystery · Nyx']);
    const lanes = option.series.filter((series) => series.xAxisIndex === 1);
    expect(lanes.map((lane) => lane.data)).toEqual([
      [[10_000, 'Battle Litany · Aria Voss'], [30_000, 'Battle Litany · Aria Voss'], '-',
        [130_000, 'Battle Litany · Aria Voss'], [150_000, 'Battle Litany · Aria Voss'], '-'],
      // Unknown duration: a 1 s stub.
      [[11_000, 'Mystery · Nyx'], [12_000, 'Mystery · Nyx'], '-'],
    ]);
    // Bundled icon for known buffs, a two-letter abbreviation otherwise.
    expect(option.yAxis[1]?.axisLabel.formatter('', 0)).toBe('{i0|}');
    expect(option.yAxis[1]?.axisLabel.formatter('', 1)).toBe('MY');
  });
});

