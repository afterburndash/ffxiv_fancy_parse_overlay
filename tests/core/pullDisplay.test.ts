import { describe, expect, it } from 'vitest';
import { selectPullDisplay } from '@/core/combat/pullDisplay';
import type {
  CompletedPull,
  EncounterSnapshot,
  PartyMember,
} from '@/core/models/combat';

const PARTY: PartyMember[] = [
  { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
  { id: '2', name: 'Elowen Ash', job: 'WHM', inParty: true },
];

function snapshot(overrides: Partial<EncounterSnapshot> = {}): EncounterSnapshot {
  return {
    encounterId: 'pull-a',
    title: 'The Gilded Crucible',
    durationMs: 330_000,
    active: false,
    combatants: [
      { id: 'Aria Voss', name: 'Aria Voss', job: 'DRG', dps: 14_200 },
      { id: 'Elowen Ash', name: 'Elowen Ash', job: 'WHM', dps: 9_400 },
    ],
    receivedAt: 1,
    source: 'live',
    ...overrides,
  };
}

const COMPLETED: CompletedPull = {
  snapshot: snapshot(),
  party: PARTY,
  completedAt: 1,
};

describe('selectPullDisplay', () => {
  it('shows the archived pull while the live encounter is inactive', () => {
    const empty = snapshot({
      encounterId: 'pull-b',
      active: false,
      durationMs: 0,
      combatants: [],
    });

    const display = selectPullDisplay(empty, [], COMPLETED);

    expect(display.snapshot).toBe(COMPLETED.snapshot);
    expect(display.party).toBe(PARTY);
    expect(display.viewingCompletedPull).toBe(true);
  });

  it('keeps live data when a new pull is active', () => {
    const active = snapshot({
      encounterId: 'pull-b',
      active: true,
      durationMs: 1_000,
      combatants: [{ id: 'Aria Voss', name: 'Aria Voss', job: 'DRG' }],
    });

    const display = selectPullDisplay(active, PARTY, COMPLETED);

    expect(display.snapshot).toBe(active);
    expect(display.party).toBe(PARTY);
    expect(display.viewingCompletedPull).toBe(false);
  });

  it('shows current data when there is no completed archive', () => {
    const current = snapshot({ active: undefined });

    const display = selectPullDisplay(current, PARTY, null);

    expect(display.snapshot).toBe(current);
    expect(display.party).toBe(PARTY);
    expect(display.viewingCompletedPull).toBe(false);
  });

  it('ignores the current roster for an ended pull it never archived', () => {
    // Overlay reloaded after a dungeon: ACT replays the 8-player pull while
    // the roster has already collapsed to the local player.
    const ended = snapshot({ active: false });
    const solo = PARTY.slice(0, 1);

    const display = selectPullDisplay(ended, solo, null);

    expect(display.snapshot).toBe(ended);
    expect(display.party).toEqual([]);
    expect(display.viewingCompletedPull).toBe(false);
  });

  it('falls back to the archive if the live snapshot has been reset', () => {
    const display = selectPullDisplay(null, [], COMPLETED);

    expect(display.snapshot).toBe(COMPLETED.snapshot);
    expect(display.party).toBe(PARTY);
    expect(display.viewingCompletedPull).toBe(true);
  });
});
