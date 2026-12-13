import { describe, expect, it } from 'vitest';
import { addRunPull, combineDungeonRun, type DungeonRun } from '@/core/combat/dungeonRun';
import type { CompletedPull, EncounterSnapshot } from '@/core/models/combat';

function pull(id: string, durationMs: number, damage: Record<string, number>): CompletedPull {
  const snapshot: EncounterSnapshot = {
    encounterId: id,
    durationMs,
    active: false,
    deaths: 1,
    combatants: Object.entries(damage).map(([name, amount]) => ({
      id: name,
      name,
      damage: amount,
      critRate: 25,
      maxHitAmount: amount / 10,
      maxHitName: `${name} hit`,
    })),
    receivedAt: 1_000_000,
    source: 'live',
  };
  return { snapshot, party: [], completedAt: 1_000_000 };
}

const EMPTY_RUN: DungeonRun = { startedAt: 5, zoneName: 'Sastasha', pulls: [] };

describe('addRunPull', () => {
  it('ignores a pull that started before entering the dungeon', () => {
    // Ended at 1_000_000 after 60s, so it began before a zone change at 950_000.
    const raid = pull('raid', 60_000, { Aria: 1 });
    const run = { ...EMPTY_RUN, startedAt: 950_000 };
    expect(addRunPull(run, raid)).toBe(run);
  });
});

describe('combineDungeonRun', () => {
  it('returns undefined before any pull', () => {
    expect(combineDungeonRun(EMPTY_RUN, null, [])).toBeUndefined();
  });

  it('sums pulls and recomputes rates over combat time', () => {
    let run = addRunPull(EMPTY_RUN, pull('a', 10_000, { Aria: 100_000, Bo: 50_000 }));
    run = addRunPull(run, pull('b', 20_000, { Aria: 200_000 }));

    const combined = combineDungeonRun(run, null, [])!.snapshot;

    expect(combined.title).toBe('Run total · 2 pulls');
    expect(combined.zoneName).toBe('Sastasha');
    expect(combined.durationMs).toBe(30_000);
    expect(combined.totalDamage).toBe(350_000);
    expect(combined.deaths).toBe(2);
    const aria = combined.combatants.find((c) => c.name === 'Aria')!;
    expect(aria.damage).toBe(300_000);
    expect(aria.dps).toBe(10_000);
    expect(aria.maxHitAmount).toBe(20_000);
    expect(aria.damagePercent).toBeCloseTo(85.71, 1);
    expect(aria.critRate).toBeUndefined(); // not combinable
  });

  it('replaces a re-archived pull and includes the active pull', () => {
    let run = addRunPull(EMPTY_RUN, pull('a', 10_000, { Aria: 1 }));
    run = addRunPull(run, pull('a', 10_000, { Aria: 100_000 }));
    const live = { ...pull('b', 10_000, { Aria: 100_000 }).snapshot, active: true };

    const combined = combineDungeonRun(run, live, [])!.snapshot;

    expect(run.pulls).toHaveLength(1);
    expect(combined.active).toBe(true);
    expect(combined.totalDamage).toBe(200_000);
  });
});
