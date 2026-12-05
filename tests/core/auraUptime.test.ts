import { describe, expect, it } from 'vitest';
import { buildAuraUptime } from '@/core/combat/auraUptime';
import type { CombatEvent } from '@/core/models/events';

const START = 1_700_000_000_000;
const ARIA = '10FF0001';
const NYX = '10FF0007';
const SAGE = '10FF0004';
const BOSS = '4000BEEF';
let nextId = 0;

function status(
  eventType: 'buff' | 'buff-remove',
  seconds: number,
  name: string,
  overrides: Partial<CombatEvent> = {},
): CombatEvent {
  nextId += 1;
  return {
    id: `s-${nextId}`,
    timestamp: START + seconds * 1000,
    eventType,
    actionId: [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0),
    actionName: name,
    sourceId: NYX,
    sourceName: 'Nyx Ardent',
    targetId: ARIA,
    targetName: 'Aria Voss',
    summary: '',
    ...overrides,
  };
}

/** A pull of exactly `seconds`, ended by a combat-off line 260. */
function pull(seconds: number, events: CombatEvent[]) {
  return buildAuraUptime({
    startedAt: START,
    events: [
      ...events,
      {
        id: 'end',
        timestamp: START + seconds * 1000,
        eventType: 'in-combat',
        inActCombat: false,
        actCombatChanged: true,
        summary: '',
      },
    ],
  });
}

function uptimes(result: ReturnType<typeof buildAuraUptime>, targetId = ARIA) {
  return Object.fromEntries(
    result.targets
      .find((target) => target.targetId === targetId)
      ?.auras.map((aura) => [aura.name, Math.round(aura.uptimePercent * 10) / 10]) ?? [],
  );
}

describe('buildAuraUptime', () => {
  it('returns nothing without a pull start or duration', () => {
    expect(buildAuraUptime({ startedAt: undefined, events: [] })).toEqual({
      durationMs: undefined,
      targets: [],
    });
  });

  it('measures a gain/remove pair and caps a missing removal at the duration', () => {
    const result = pull(100, [
      status('buff', 10, 'Battle Litany', { durationMs: 20_000 }),
      status('buff-remove', 30, 'Battle Litany'),
      status('buff', 50, 'Embolden', { durationMs: 15_000 }),
    ]);

    expect(result.durationMs).toBe(100_000);
    expect(uptimes(result)).toEqual({ 'Battle Litany': 20, Embolden: 15 });
  });

  it('extends on refresh without a removal and ends open statuses at pull end', () => {
    const result = pull(100, [
      status('buff', 0, 'Kardion', { durationMs: 30_000 }),
      status('buff', 25, 'Kardion', { durationMs: 30_000 }),
      status('buff', 90, 'Stance'),
    ]);

    expect(uptimes(result)).toEqual({ Kardion: 55, Stance: 10 });
    expect(result.targets[0]?.auras[0]?.applications).toBe(2);
  });

  it('merges overlapping sources instead of double counting', () => {
    const result = pull(100, [
      status('buff', 0, 'Regen', { durationMs: 40_000 }),
      status('buff', 20, 'Regen', { sourceId: SAGE, sourceName: 'Sol Reyes', durationMs: 40_000 }),
    ]);

    const [regen] = result.targets[0]?.auras ?? [];
    expect(regen?.uptimePercent).toBe(60);
    expect(regen?.sourceNames).toEqual(['Nyx Ardent', 'Sol Reyes']);
  });

  it('counts a removal without a gain from pull start and flags enemy debuffs', () => {
    const result = pull(100, [
      status('buff-remove', 40, 'Food'),
      status('buff', 60, 'Vulnerability Up', { sourceId: BOSS, sourceName: 'Boss', durationMs: 10_000 }),
    ]);

    expect(uptimes(result)).toEqual({ Food: 40, 'Vulnerability Up': 10 });
    const vuln = result.targets[0]?.auras.find((aura) => aura.name === 'Vulnerability Up');
    expect(vuln?.fromEnemy).toBe(true);
  });

  it('ends a re-applied status at its old expiry when the removal was missed', () => {
    const result = pull(100, [
      status('buff', 0, 'Embolden', { durationMs: 10_000 }),
      status('buff', 50, 'Embolden', { durationMs: 10_000 }),
    ]);
    expect(uptimes(result)).toEqual({ Embolden: 20 });
  });

  it('uses the last event as pull end while the pull is running', () => {
    const result = buildAuraUptime({
      startedAt: START,
      events: [status('buff', 0, 'Embolden'), status('buff', 50, 'Kardia')],
    });
    expect(result.durationMs).toBe(50_000);
    expect(uptimes(result)).toEqual({ Embolden: 100 });
  });
});
