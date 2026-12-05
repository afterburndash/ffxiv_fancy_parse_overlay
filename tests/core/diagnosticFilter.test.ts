import { describe, expect, it } from 'vitest';
import { isPlayerId, isPullDiagnosticEvent } from '@/core/events/diagnosticFilter';
import type { CombatEvent } from '@/core/models/events';

const PLAYER = '10FF0001';
const ENEMY = '4000BEEF';
const HIT = [{ kind: 'damage' as const, amount: 100, critical: false, directHit: false }];

function make(overrides: Partial<CombatEvent>): CombatEvent {
  return { id: 'x', timestamp: 0, eventType: 'unknown', summary: '', ...overrides };
}

describe('diagnosticFilter', () => {
  it('recognises player actor ids', () => {
    expect(isPlayerId(PLAYER)).toBe(true);
    expect(isPlayerId(ENEMY)).toBe(false);
    expect(isPlayerId(undefined)).toBe(false);
  });

  it.each([
    [{ eventType: 'ability', targetId: PLAYER, effects: HIT }, true],
    [{ eventType: 'ability', targetId: ENEMY, effects: HIT }, false],
    [{ eventType: 'ability', targetId: PLAYER, effects: [] }, false],
    [{ eventType: 'tick', targetId: PLAYER, effects: HIT }, true],
    [{ eventType: 'death', targetId: PLAYER }, true],
    [{ eventType: 'death', targetId: ENEMY }, false],
    [{ eventType: 'buff', targetId: PLAYER }, true],
    // A party debuff on the boss (Chain Stratagem) is kept; enemy-on-enemy is not.
    [{ eventType: 'buff', sourceId: PLAYER, targetId: ENEMY }, true],
    [{ eventType: 'buff', sourceId: ENEMY, targetId: ENEMY }, false],
    [{ eventType: 'buff-remove', targetId: ENEMY }, false],
    [{ eventType: 'in-combat' }, true],
    [{ eventType: 'director' }, true],
    [{ eventType: 'cast', sourceId: ENEMY }, true],
    [{ eventType: 'cast', sourceId: PLAYER }, false],
    [{ eventType: 'cast' }, false],
    [{ eventType: 'unknown' }, false],
  ] as [Partial<CombatEvent>, boolean][])('%o → %s', (overrides, expected) => {
    expect(isPullDiagnosticEvent(make(overrides))).toBe(expected);
  });
});
