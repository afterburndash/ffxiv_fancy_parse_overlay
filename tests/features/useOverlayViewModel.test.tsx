import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type {
  CompletedPull,
  EncounterSnapshot,
  PartyMember,
} from '@/core/models/combat';
import { useOverlayViewModel } from '@/features/overlay/useOverlayViewModel';
import { useCombatStore } from '@/store/combatStore';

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
    totalDamage: 600_000,
    raidDps: 1_818,
    combatants: [
      {
        id: 'Aria Voss',
        name: 'Aria Voss',
        job: 'DRG',
        dps: 14_200,
        damage: 360_000,
      },
      {
        id: 'Elowen Ash',
        name: 'Elowen Ash',
        job: 'WHM',
        dps: 9_400,
        damage: 240_000,
      },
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

describe('useOverlayViewModel', () => {
  beforeEach(() => {
    useCombatStore.getState().resetSession();
  });

  it('renders the archived party while ACT reports a cleared encounter', () => {
    useCombatStore.setState({
      primaryPlayer: { name: 'Aria Voss' },
      snapshot: snapshot({
        encounterId: 'pull-b',
        active: false,
        durationMs: 0,
        totalDamage: undefined,
        raidDps: undefined,
        combatants: [],
      }),
      party: [{ id: '1', name: 'Aria Voss', job: 'DRG', inParty: true }],
      lastCompletedPull: COMPLETED,
    });

    const { result } = renderHook(() => useOverlayViewModel());

    expect(result.current.viewingCompletedPull).toBe(true);
    expect(result.current.summary.durationMs).toBe(330_000);
    expect(result.current.partyView.rows.map((row) => row.name)).toEqual([
      'Aria Voss',
      'Elowen Ash',
    ]);
    expect(result.current.partyView.rows[1]?.dps).toBe(9_400);
  });

  it('switches back to live data when a new pull becomes active', () => {
    useCombatStore.setState({
      primaryPlayer: { name: 'Aria Voss' },
      snapshot: snapshot({
        encounterId: 'pull-b',
        active: true,
        durationMs: 5_000,
        combatants: [
          { id: 'Aria Voss', name: 'Aria Voss', job: 'DRG', dps: 11_000 },
        ],
      }),
      party: [{ id: '1', name: 'Aria Voss', job: 'DRG', inParty: true }],
      lastCompletedPull: COMPLETED,
    });

    const { result } = renderHook(() => useOverlayViewModel());

    expect(result.current.viewingCompletedPull).toBe(false);
    expect(result.current.partyView.rows.map((row) => row.name)).toEqual([
      'Aria Voss',
    ]);
    expect(result.current.partyView.rows[0]?.dps).toBe(11_000);
  });

  it('updates when the store leaves the intermission', () => {
    useCombatStore.setState({
      primaryPlayer: { name: 'Aria Voss' },
      snapshot: snapshot({ encounterId: 'pull-b', active: false }),
      party: PARTY,
      lastCompletedPull: COMPLETED,
    });

    const { result } = renderHook(() => useOverlayViewModel());
    expect(result.current.viewingCompletedPull).toBe(true);

    act(() => {
      useCombatStore.setState({
        snapshot: snapshot({
          encounterId: 'pull-c',
          active: true,
          durationMs: 1_000,
          combatants: [
            { id: 'Aria Voss', name: 'Aria Voss', job: 'DRG', dps: 12_000 },
          ],
        }),
        party: [{ id: '1', name: 'Aria Voss', job: 'DRG', inParty: true }],
        lastCompletedPull: null,
      });
    });

    expect(result.current.viewingCompletedPull).toBe(false);
    expect(result.current.partyView.rows).toHaveLength(1);
  });
});
