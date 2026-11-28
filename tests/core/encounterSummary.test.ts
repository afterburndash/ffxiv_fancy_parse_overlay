import { describe, expect, it } from 'vitest';
import {
  buildDpsPoint,
  buildEncounterSummary,
} from '@/core/combat/encounterSummary';
import type { EncounterSnapshot } from '@/core/models/combat';

function snapshot(overrides: Partial<EncounterSnapshot> = {}): EncounterSnapshot {
  return {
    encounterId: 'pull-1',
    title: 'The Gilded Crucible',
    durationMs: 60_000,
    totalDamage: 600_000,
    raidDps: 10_000,
    combatants: [
      {
        id: 'Aria Voss',
        name: 'Aria Voss',
        job: 'DRG',
        dps: 14_400,
        damage: 864_000,
      },
      {
        id: 'Elowen Ash',
        name: 'Elowen Ash',
        job: 'WHM',
        dps: 4_600,
        damage: 276_000,
      },
    ],
    receivedAt: 1_700_000_000_000,
    source: 'live',
    ...overrides,
  };
}

describe('buildDpsPoint', () => {
  it('captures both raid and personal DPS for the same elapsed time', () => {
    const point = buildDpsPoint(snapshot(), 'Aria Voss');

    expect(point).toEqual({
      elapsedMs: 60_000,
      raidDps: 10_000,
      personalDps: 14_400,
      raidDamage: 600_000,
      personalDamage: 864_000,
      members: [
        {
          name: 'Aria Voss',
          job: 'DRG',
          dps: 14_400,
          damage: 864_000,
        },
        {
          name: 'Elowen Ash',
          job: 'WHM',
          dps: 4_600,
          damage: 276_000,
        },
      ],
      receivedAt: 1_700_000_000_000,
    });
  });

  it('matches the local player name case-insensitively', () => {
    const point = buildDpsPoint(snapshot(), 'aria voss');
    expect(point?.personalDps).toBe(14_400);
  });

  it('derives personal DPS from damage when the source omits it', () => {
    const point = buildDpsPoint(
      snapshot({
        combatants: [
          { id: 'Aria Voss', name: 'Aria Voss', damage: 540_000 },
        ],
      }),
      'Aria Voss',
    );

    expect(point?.personalDps).toBeCloseTo(9_000);
  });

  it('leaves personal DPS undefined when the player is not identified', () => {
    const point = buildDpsPoint(snapshot());
    expect(point?.raidDps).toBe(10_000);
    expect(point?.personalDps).toBeUndefined();
  });

  it('returns undefined without a positive duration or any metric', () => {
    expect(buildDpsPoint(snapshot({ durationMs: 0 }), 'Aria Voss')).toBeUndefined();
    expect(
      buildDpsPoint(
        snapshot({ raidDps: undefined, totalDamage: undefined, combatants: [] }),
        'Aria Voss',
      ),
    ).toBeUndefined();
  });

  it('still returns a point when only personal DPS is available', () => {
    const point = buildDpsPoint(
      snapshot({
        raidDps: undefined,
        totalDamage: undefined,
        combatants: [
          { id: 'Aria Voss', name: 'Aria Voss', dps: 9_000 },
        ],
      }),
      'Aria Voss',
    );

    expect(point?.raidDps).toBeUndefined();
    expect(point?.personalDps).toBe(9_000);
  });

  it('uses ACT’s YOU combatant as the local player fallback', () => {
    const point = buildDpsPoint(
      snapshot({
        combatants: [{ id: 'YOU', name: 'YOU', dps: 12_345 }],
      }),
      'Aria Voss',
    );

    expect(point?.personalDps).toBe(12_345);
  });

  it('maps YOU to the primary name and excludes jobless pets from member data', () => {
    const point = buildDpsPoint(
      snapshot({
        combatants: [
          {
            id: 'YOU',
            name: 'YOU',
            job: 'DRG',
            dps: 12_345,
            damage: 740_700,
          },
          { id: 'Carbuncle', name: 'Carbuncle', dps: 500, damage: 30_000 },
        ],
      }),
      'Aria Voss',
    );

    expect(point?.members).toEqual([
      {
        name: 'Aria Voss',
        job: 'DRG',
        dps: 12_345,
        damage: 740_700,
      },
    ]);
  });

  it('prefers an exact combatant name over the YOU alias', () => {
    const point = buildDpsPoint(
      snapshot({
        combatants: [
          { id: 'YOU', name: 'YOU', dps: 1 },
          { id: 'Aria Voss', name: 'Aria Voss', dps: 2 },
        ],
      }),
      'Aria Voss',
    );

    expect(point?.personalDps).toBe(2);
  });
});

describe('buildEncounterSummary', () => {
  it('keeps placeholders when totals are missing', () => {
    const summary = buildEncounterSummary(
      snapshot({
        totalDamage: undefined,
        totalHealing: undefined,
        raidDps: undefined,
        raidHps: undefined,
        combatants: [],
      }),
    );

    expect(summary.raidDps).toBeUndefined();
    expect(summary.totalDamage).toBeUndefined();
    expect(summary.deaths).toBeUndefined();
  });

  it('does not count Limit Break as a party member', () => {
    const summary = buildEncounterSummary(
      snapshot({
        combatants: [
          ...snapshot().combatants,
          { id: 'Limit Break', name: 'Limit Break', damage: 90_000 },
        ],
      }),
    );

    expect(summary.playerCount).toBe(2);
  });
});
