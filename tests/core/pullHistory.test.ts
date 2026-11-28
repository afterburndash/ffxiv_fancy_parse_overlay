import { describe, expect, it } from 'vitest';
import { COMPARISON_PULL_LIMIT } from '@/config/app';
import {
  buildTrendDisplay,
  selectComparisonPulls,
} from '@/core/combat/pullHistory';
import type { DpsPoint, PullHistoryEntry } from '@/core/models/combat';

function pull(
  encounterId: string,
  title: string,
  durationMs = 60_000,
): PullHistoryEntry {
  return {
    encounterId,
    title,
    durationMs,
    completedAt: 1,
    points: [
      { elapsedMs: 1_000, raidDps: 100, personalDps: 120, receivedAt: 1 },
      { elapsedMs: durationMs, raidDps: 110, personalDps: 130, receivedAt: 2 },
    ],
  };
}

describe('buildTrendDisplay', () => {
  const currentPoints: DpsPoint[] = [
    { elapsedMs: 1_000, raidDps: 100, personalDps: 120, receivedAt: 1 },
    { elapsedMs: 2_000, raidDps: 110, personalDps: 130, receivedAt: 2 },
  ];

  it('uses live points when the current pull has at least two samples', () => {
    const display = buildTrendDisplay(
      currentPoints,
      [pull('previous', 'The Gilded Crucible')],
      { encounterId: 'current', title: 'The Gilded Crucible' },
      5,
    );

    expect(display.points).toBe(currentPoints);
    expect(display.previousPulls).toHaveLength(1);
    expect(display.reviewingCompletedPull).toBe(false);
  });

  it('falls back to the latest archived pull when live history resets', () => {
    const previous = pull('previous', 'The Gilded Crucible');
    const older = pull('older', 'The Gilded Crucible');

    const display = buildTrendDisplay(
      [],
      [older, previous],
      { encounterId: 'empty-next', title: 'The Gilded Crucible' },
      5,
    );

    expect(display.points).toBe(previous.points);
    expect(display.previousPulls.map((entry) => entry.encounterId)).toEqual([
      'older',
    ]);
    expect(display.reviewingCompletedPull).toBe(true);
  });

  it('keeps current points when no archive exists yet', () => {
    const onePoint = currentPoints.slice(0, 1);
    const display = buildTrendDisplay(
      onePoint,
      [],
      { encounterId: 'current', title: 'The Gilded Crucible' },
      5,
    );

    expect(display.points).toBe(onePoint);
    expect(display.reviewingCompletedPull).toBe(false);
  });
});

describe('selectComparisonPulls', () => {
  it('returns earlier pulls with the same title, oldest first', () => {
    const pulls = [
      pull('one', 'The Gilded Crucible'),
      pull('two', 'The Gilded Crucible'),
      pull('other', 'Another Encounter'),
      pull('three', 'the gilded crucible'),
    ];

    const selected = selectComparisonPulls(
      pulls,
      { encounterId: 'current', title: 'The Gilded Crucible' },
      5,
    );

    expect(selected.map((entry) => entry.encounterId)).toEqual([
      'one',
      'two',
      'three',
    ]);
  });

  it('excludes the pull currently displayed', () => {
    const pulls = [
      pull('previous', 'The Gilded Crucible'),
      pull('current', 'The Gilded Crucible'),
    ];

    const selected = selectComparisonPulls(
      pulls,
      { encounterId: 'current', title: 'The Gilded Crucible' },
      5,
    );

    expect(selected.map((entry) => entry.encounterId)).toEqual(['previous']);
  });

  it('returns the newest limit entries', () => {
    const pulls = Array.from({ length: 8 }, (_, index) =>
      pull(`pull-${index}`, 'The Gilded Crucible'),
    );

    const selected = selectComparisonPulls(
      pulls,
      { encounterId: 'current', title: 'The Gilded Crucible' },
      3,
    );

    expect(selected.map((entry) => entry.encounterId)).toEqual([
      'pull-5',
      'pull-6',
      'pull-7',
    ]);
  });

  it('falls back to recent pulls when the current title is unknown', () => {
    const pulls = [pull('one', 'A'), pull('two', 'B')];

    const selected = selectComparisonPulls(
      pulls,
      { encounterId: 'current' },
      5,
    );

    expect(selected).toHaveLength(2);
  });

  it('supports the ten-pull comparison window', () => {
    const pulls = Array.from({ length: 15 }, (_, index) =>
      pull(`pull-${index}`, 'The Gilded Crucible'),
    );

    const selected = selectComparisonPulls(
      pulls,
      { encounterId: 'current', title: 'The Gilded Crucible' },
      COMPARISON_PULL_LIMIT,
    );

    expect(COMPARISON_PULL_LIMIT).toBe(10);
    expect(selected).toHaveLength(10);
    expect(selected[0]?.encounterId).toBe('pull-5');
    expect(selected.at(-1)?.encounterId).toBe('pull-14');
  });

  it('returns nothing for a non-positive limit', () => {
    expect(
      selectComparisonPulls(
        [pull('one', 'X')],
        { encounterId: 'current', title: 'X' },
        0,
      ),
    ).toEqual([]);
  });
});
