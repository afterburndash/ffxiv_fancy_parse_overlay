import { describe, expect, it } from 'vitest';
import { buildDeathRecaps } from '@/core/combat/deathRecap';
import type { ActionEffect, CombatEvent } from '@/core/models/events';

const START = 1_700_000_000_000;
const AERI = '10FF0001';
const BOSS = '4000BEEF';
let nextId = 0;

function at(seconds: number): number {
  return START + seconds * 1000;
}

function effect(kind: ActionEffect['kind'], amount?: number, critical = false): ActionEffect {
  return { kind, amount, critical, directHit: false };
}

function hit(seconds: number, effects: ActionEffect[], overrides: Partial<CombatEvent> = {}): CombatEvent {
  nextId += 1;
  return {
    id: `hit-${nextId}`,
    timestamp: at(seconds),
    eventType: 'ability',
    sourceId: BOSS,
    sourceName: 'The Gilded Warden',
    targetId: AERI,
    targetName: 'Aria Voss',
    actionName: 'Gilded Ruin',
    effects,
    targetHp: 40_000,
    targetMaxHp: 100_000,
    summary: '',
    ...overrides,
  };
}

function death(seconds: number): CombatEvent {
  nextId += 1;
  return {
    id: `death-${nextId}`,
    timestamp: at(seconds),
    eventType: 'death',
    sourceId: BOSS,
    sourceName: 'The Gilded Warden',
    targetId: AERI,
    targetName: 'Aria Voss',
    summary: '',
  };
}

function status(
  eventType: 'buff' | 'buff-remove',
  seconds: number,
  name: string,
  durationMs?: number,
): CombatEvent {
  nextId += 1;
  return {
    id: `status-${nextId}`,
    timestamp: at(seconds),
    eventType,
    actionId: name.length,
    actionName: name,
    sourceId: AERI,
    sourceName: 'Aria Voss',
    targetId: AERI,
    durationMs,
    summary: '',
  };
}

describe('buildDeathRecaps', () => {
  it('lists the hits inside the window, oldest first, ending with the killing blow', () => {
    const [recap] = buildDeathRecaps({
      startedAt: START,
      events: [
        hit(1, [effect('damage', 5_000)]),
        hit(20, [effect('damage', 30_000, true)]),
        hit(25, [effect('heal', 8_000)], { sourceName: 'Nyx Ardent', actionName: 'Cure II' }),
        hit(28, [effect('damage', 60_000), effect('damage', 1_000)]),
        death(28),
      ],
    });

    expect(recap).toMatchObject({
      elapsedMs: 28_000,
      victimName: 'Aria Voss',
      killerName: 'The Gilded Warden',
    });
    expect(recap?.hits.map((item) => [item.elapsedMs, item.kind, item.amount])).toEqual([
      [20_000, 'damage', 30_000],
      [25_000, 'heal', 8_000],
      [28_000, 'damage', 61_000],
    ]);
    expect(recap?.hits[0]?.critical).toBe(true);
    expect(recap?.hits[0]?.hpPercent).toBe(40);
  });

  it('returns a recap with no hits when nothing was logged before the death', () => {
    const [recap] = buildDeathRecaps({ startedAt: undefined, events: [death(5)] });
    expect(recap?.hits).toEqual([]);
    expect(recap?.elapsedMs).toBeUndefined();
  });

  it('does not carry hits from before a raise into the second death', () => {
    const recaps = buildDeathRecaps({
      startedAt: START,
      events: [
        hit(10, [effect('damage', 99_000)]),
        death(10),
        hit(14, [effect('damage', 1_000)]),
        death(15),
      ],
    });

    expect(recaps).toHaveLength(2);
    expect(recaps[1]?.hits.map((item) => item.amount)).toEqual([1_000]);
  });

  it('labels DoT ticks, reports instant death and keeps undecodable amounts undefined', () => {
    const [recap] = buildDeathRecaps({
      startedAt: START,
      events: [
        hit(1, [effect('damage', 900)], { eventType: 'tick', actionName: undefined }),
        hit(2, [effect('damage', undefined)]),
        hit(3, [effect('instant-death')], { actionName: 'Doom' }),
        hit(4, [], { actionName: 'Miss' }),
        death(3),
      ],
    });

    expect(recap?.hits.map((item) => [item.actionName, item.kind, item.amount])).toEqual([
      ['DoT tick', 'damage', 900],
      ['Gilded Ruin', 'damage', undefined],
      ['Doom', 'instant-death', undefined],
    ]);
  });

  it('lists statuses active at death, ignoring removed and expired ones', () => {
    const [recap] = buildDeathRecaps({
      startedAt: START,
      events: [
        status('buff', 0, 'Rampart', 20_000),
        status('buff', 1, 'Reprisal', 2_000),
        status('buff', 2, 'Vengeance', 15_000),
        status('buff-remove', 4, 'Vengeance'),
        status('buff', 5, 'Kardia'),
        death(6),
        // Death-generated removals arrive after line 25 and must not matter.
        status('buff-remove', 6, 'Rampart'),
      ],
    });

    expect(recap?.activeStatuses.map((item) => item.name)).toEqual(['Rampart', 'Kardia']);
  });
});
