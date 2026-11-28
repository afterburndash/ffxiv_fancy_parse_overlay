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

  it('freezes the view through instancing and switches when the next pull starts', () => {
    const store = useCombatStore.getState();
    const oldCombatants = [
      {
        id: 'Aria Voss',
        name: 'Aria Voss',
        job: 'DRG' as const,
        dps: 14_200,
        damage: 300_000,
      },
      {
        id: 'Elowen Ash',
        name: 'Elowen Ash',
        job: 'WHM' as const,
        dps: 9_400,
        damage: 200_000,
      },
    ];

    store.applyEvent({ type: 'primary-player', player: { name: 'Aria Voss' } });
    store.applyEvent({
      type: 'party',
      members: [
        { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
        { id: '2', name: 'Elowen Ash', job: 'WHM', inParty: true },
      ],
      receivedAt: 1,
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: snapshot({
        encounterId: 'pull-a',
        active: true,
        durationMs: 2_000,
        combatants: oldCombatants,
      }),
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: snapshot({
        encounterId: 'pull-a',
        active: false,
        durationMs: 3_000,
        combatants: oldCombatants,
      }),
    });

    const { result } = renderHook(() => useOverlayViewModel());
    expect(result.current.viewingCompletedPull).toBe(true);
    expect(result.current.partyView.rows.map((row) => row.name)).toEqual([
      'Aria Voss',
      'Elowen Ash',
    ]);

    // Instance in: a new roster and a fresh inactive encounter arrive before
    // the next pull. The displayed party must not change.
    act(() => {
      store.applyEvent({
        type: 'party',
        members: [
          { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
          { id: '3', name: 'Bryn Teague', job: 'GNB', inParty: true },
          { id: '4', name: 'Cael Indalo', job: 'RDM', inParty: true },
          { id: '5', name: 'Dara Sol', job: 'SCH', inParty: true },
        ],
        receivedAt: 4,
      });
      store.applyEvent({
        type: 'snapshot',
        snapshot: snapshot({
          encounterId: 'pull-b',
          active: false,
          durationMs: 0,
          totalDamage: 0,
          combatants: [],
        }),
      });
    });

    expect(result.current.viewingCompletedPull).toBe(true);
    expect(result.current.partyView.rows.map((row) => row.name)).toEqual([
      'Aria Voss',
      'Elowen Ash',
    ]);

    // The next real pull goes active: now the current roster is shown.
    act(() => {
      store.applyEvent({
        type: 'snapshot',
        snapshot: snapshot({
          encounterId: 'pull-b',
          active: true,
          durationMs: 3_000,
          combatants: [
            {
              id: 'Aria Voss',
              name: 'Aria Voss',
              job: 'DRG',
              dps: 13_000,
            },
            {
              id: 'Bryn Teague',
              name: 'Bryn Teague',
              job: 'GNB',
              dps: 12_000,
            },
            {
              id: 'Cael Indalo',
              name: 'Cael Indalo',
              job: 'RDM',
              dps: 11_000,
            },
            {
              id: 'Dara Sol',
              name: 'Dara Sol',
              job: 'SCH',
              dps: 8_000,
            },
          ],
        }),
      });
    });

    expect(result.current.viewingCompletedPull).toBe(false);
    expect(result.current.partyView.rows.map((row) => row.name).sort()).toEqual([
      'Aria Voss',
      'Bryn Teague',
      'Cael Indalo',
      'Dara Sol',
    ]);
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
