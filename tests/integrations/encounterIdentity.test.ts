import { describe, expect, it } from 'vitest';
import type { EncounterSnapshot } from '@/core/models/combat';
import {
  isWipeDirectorCommand,
  shouldStartNewEncounter,
} from '@/integrations/overlayplugin/encounterIdentity';

function makeSnapshot(
  overrides: Partial<EncounterSnapshot> = {},
): EncounterSnapshot {
  return {
    encounterId: 'live-1',
    title: 'The Same Boss',
    zoneName: 'The Aetherial Crucible',
    durationMs: 30_000,
    totalDamage: 2_000_000,
    active: true,
    combatants: [],
    receivedAt: 1_700_000_000_000,
    source: 'live',
    ...overrides,
  };
}

describe('shouldStartNewEncounter', () => {
  it('does not split a normal continuation of the same pull', () => {
    const previous = makeSnapshot();
    const next = makeSnapshot({
      durationMs: 31_000,
      totalDamage: 2_100_000,
      receivedAt: previous.receivedAt + 1_000,
    });

    expect(shouldStartNewEncounter(previous, next)).toBe(false);
  });

  it('starts a new encounter when ACT combat started, even if heuristics agree it continues', () => {
    const previous = makeSnapshot();
    const next = makeSnapshot({ durationMs: 31_000, totalDamage: 2_100_000 });

    expect(shouldStartNewEncounter(previous, next, true)).toBe(true);
    expect(shouldStartNewEncounter(undefined, next, true)).toBe(false);
  });

  it('starts a new encounter when the title changes', () => {
    expect(
      shouldStartNewEncounter(
        makeSnapshot(),
        makeSnapshot({ title: 'Another Boss' }),
      ),
    ).toBe(true);
  });

  it('starts a new encounter when combat reactivates', () => {
    expect(
      shouldStartNewEncounter(
        makeSnapshot({ active: false }),
        makeSnapshot({ active: true }),
      ),
    ).toBe(true);
  });

  it('starts a new encounter when the duration resets', () => {
    expect(
      shouldStartNewEncounter(makeSnapshot(), makeSnapshot({ durationMs: 0 })),
    ).toBe(true);
  });

  it('ignores sub-second duration jitter', () => {
    expect(
      shouldStartNewEncounter(
        makeSnapshot(),
        makeSnapshot({ durationMs: 29_500 }),
      ),
    ).toBe(false);
  });

  it('starts a new encounter when cumulative damage resets', () => {
    expect(
      shouldStartNewEncounter(
        makeSnapshot(),
        makeSnapshot({ totalDamage: 1_000, durationMs: 1_000 }),
      ),
    ).toBe(true);
  });

  it('ignores ordinary damage growth and tiny early-pull totals', () => {
    expect(
      shouldStartNewEncounter(
        makeSnapshot(),
        makeSnapshot({ totalDamage: 2_050_000 }),
      ),
    ).toBe(false);
    expect(
      shouldStartNewEncounter(
        makeSnapshot({ totalDamage: 500 }),
        makeSnapshot({ totalDamage: 100 }),
      ),
    ).toBe(false);
  });

  it('does not split a pull when a signal is missing', () => {
    expect(
      shouldStartNewEncounter(
        makeSnapshot(),
        makeSnapshot({ totalDamage: undefined, zoneName: undefined }),
      ),
    ).toBe(false);
  });

  it('starts a new encounter when the zone changes but the title does not', () => {
    expect(
      shouldStartNewEncounter(
        makeSnapshot(),
        makeSnapshot({ zoneName: 'Empyreum' }),
      ),
    ).toBe(true);
  });

  it('recognizes an empty out-of-combat snapshot after a pull', () => {
    const ended = makeSnapshot({
      title: undefined,
      durationMs: 0,
      totalDamage: 0,
      active: false,
      combatants: [],
    });

    expect(shouldStartNewEncounter(makeSnapshot(), ended)).toBe(true);
  });

  it('after a wipe, splits only once cumulative damage rises again', () => {
    const wiped = makeSnapshot();
    const idle = makeSnapshot({ durationMs: 31_000 });
    const resumed = makeSnapshot({ durationMs: 32_000, totalDamage: 2_050_000 });

    expect(shouldStartNewEncounter(wiped, idle, false, true)).toBe(false);
    expect(shouldStartNewEncounter(idle, resumed, false, true)).toBe(true);
    expect(shouldStartNewEncounter(idle, resumed, false, false)).toBe(false);
    expect(
      shouldStartNewEncounter(idle, makeSnapshot({ totalDamage: undefined }), false, true),
    ).toBe(false);
  });
});

describe('isWipeDirectorCommand', () => {
  it('matches cactbot wipe commands only', () => {
    expect(isWipeDirectorCommand('4000000F')).toBe(true);
    expect(isWipeDirectorCommand('4000000f')).toBe(true);
    expect(isWipeDirectorCommand('40000010')).toBe(true);
    expect(isWipeDirectorCommand('40000003')).toBe(false);
    expect(isWipeDirectorCommand('40000001')).toBe(false);
    expect(isWipeDirectorCommand(undefined)).toBe(false);
  });
});
