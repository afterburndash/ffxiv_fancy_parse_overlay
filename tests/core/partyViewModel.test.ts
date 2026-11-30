import { describe, expect, it } from 'vitest';
import { buildPartyViewModel } from '@/core/combat/partyViewModel';
import type {
  CombatantSnapshot,
  EncounterSnapshot,
  PartyMember,
} from '@/core/models/combat';

function snapshot(
  combatants: CombatantSnapshot[],
  overrides: Partial<EncounterSnapshot> = {},
): EncounterSnapshot {
  return {
    encounterId: 'test',
    durationMs: 60_000,
    totalDamage: 600_000,
    totalHealing: 100_000,
    combatants,
    receivedAt: 1,
    source: 'live',
    ...overrides,
  };
}

describe('buildPartyViewModel', () => {
  it('exposes ACT Last10DPS as recentDps and keeps it undefined when absent', () => {
    const view = buildPartyViewModel({
      snapshot: snapshot([
        { id: 'A', name: 'A', job: 'DRG', damage: 2, last10Dps: 99_472 },
        { id: 'B', name: 'B', job: 'WHM', damage: 1 },
      ]),
      party: [],
      primaryPlayer: null,
    });

    expect(view.rows.map((row) => row.recentDps)).toEqual([99_472, undefined]);
  });

  it('flags dead rows and treats unknown deaths as alive', () => {
    const view = buildPartyViewModel({
      snapshot: snapshot([
        { id: 'A', name: 'A', job: 'DRG', damage: 3, deaths: 1 },
        { id: 'B', name: 'B', job: 'WHM', damage: 2, deaths: 0 },
        { id: 'C', name: 'C', job: 'SCH', damage: 1 },
      ]),
      party: [],
      primaryPlayer: null,
    });

    expect(view.rows.map((row) => row.isDead)).toEqual([true, false, false]);
  });

  it('merges the roster with combat data and sorts by damage', () => {
    const party: PartyMember[] = [
      { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
      { id: '2', name: 'Elowen Ash', job: 'WHM', inParty: true },
    ];
    const combatants: CombatantSnapshot[] = [
      { id: 'Elowen Ash', name: 'Elowen Ash', job: 'WHM', damage: 50_000 },
      { id: 'Aria Voss', name: 'Aria Voss', job: 'DRG', damage: 500_000 },
    ];

    const view = buildPartyViewModel({
      snapshot: snapshot(combatants),
      party,
      primaryPlayer: { name: 'Elowen Ash' },
    });

    expect(view.rows.map((row) => row.name)).toEqual([
      'Aria Voss',
      'Elowen Ash',
    ]);
    expect(view.rows[0]?.barPercent).toBe(100);
    expect(view.rows[1]?.barPercent).toBeCloseTo(10);
    expect(view.rows[1]?.isPrimary).toBe(true);
    expect(view.localPlayer.name).toBe('Elowen Ash');
    expect(view.localPlayer.isIdentified).toBe(true);
    expect(view.localPlayer.role).toBe('healer');
  });

  it('derives DPS from damage and duration when the source omits it', () => {
    const party: PartyMember[] = [
      { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
    ];

    const view = buildPartyViewModel({
      snapshot: snapshot([
        { id: 'Aria Voss', name: 'Aria Voss', damage: 540_000 },
      ]),
      party,
      primaryPlayer: null,
    });

    expect(view.rows[0]?.dps).toBeCloseTo(9_000);
    expect(view.rows[0]?.damagePercent).toBeCloseTo(90);
    expect(view.rows[0]?.hasCombatData).toBe(true);
  });

  it('uses placeholders instead of fabricating statistics', () => {
    const party: PartyMember[] = [
      { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
    ];

    const view = buildPartyViewModel({
      snapshot: null,
      party,
      primaryPlayer: { name: 'Aria Voss' },
    });

    expect(view.rows).toHaveLength(1);
    expect(view.rows[0]?.dps).toBeUndefined();
    expect(view.rows[0]?.damagePercent).toBeUndefined();
    expect(view.rows[0]?.hasCombatData).toBe(false);
    expect(view.localPlayer.dps).toBeUndefined();
    expect(view.localPlayer.hasCombatData).toBe(false);
  });

  it('excludes non-roster combatants such as pets when a roster exists', () => {
    const party: PartyMember[] = [
      { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
    ];
    const combatants: CombatantSnapshot[] = [
      { id: 'Aria Voss', name: 'Aria Voss', damage: 100 },
      { id: 'Carbuncle', name: 'Carbuncle', damage: 900 },
    ];

    const view = buildPartyViewModel({
      snapshot: snapshot(combatants),
      party,
      primaryPlayer: null,
    });

    expect(view.rows.map((row) => row.name)).toEqual(['Aria Voss']);
  });

  it('recovers a job-bearing combatant missing from a stale roster', () => {
    const party: PartyMember[] = [
      { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
      { id: '2', name: 'Elowen Ash', job: 'WHM', inParty: true },
    ];
    const combatants: CombatantSnapshot[] = [
      { id: 'Aria Voss', name: 'Aria Voss', job: 'DRG', damage: 500_000 },
      { id: 'Elowen Ash', name: 'Elowen Ash', job: 'WHM', damage: 100_000 },
      {
        id: 'Suri Swiftclaw',
        name: 'Suri Swiftclaw',
        job: 'SAM',
        damage: 400_000,
      },
    ];

    const view = buildPartyViewModel({
      snapshot: snapshot(combatants),
      party,
      primaryPlayer: null,
    });

    expect(view.rows).toHaveLength(3);
    expect(view.rows.map((entry) => entry.name)).toContain('Suri Swiftclaw');
  });

  it('does not recover a jobless pet missing from the roster', () => {
    const party: PartyMember[] = [
      { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
      { id: '2', name: 'Elowen Ash', job: 'WHM', inParty: true },
    ];
    const combatants: CombatantSnapshot[] = [
      { id: 'Aria Voss', name: 'Aria Voss', job: 'DRG', damage: 500_000 },
      { id: 'Elowen Ash', name: 'Elowen Ash', job: 'WHM', damage: 100_000 },
      { id: 'Carbuncle', name: 'Carbuncle', damage: 40_000 },
    ];

    const view = buildPartyViewModel({
      snapshot: snapshot(combatants),
      party,
      primaryPlayer: null,
    });

    expect(view.rows).toHaveLength(2);
    expect(view.rows.map((entry) => entry.name)).not.toContain('Carbuncle');
  });

  it('includes Limit Break damage alongside the party without admitting pets', () => {
    const party: PartyMember[] = [
      { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
      { id: '2', name: 'Elowen Ash', job: 'WHM', inParty: true },
    ];
    const combatants: CombatantSnapshot[] = [
      { id: 'Aria Voss', name: 'Aria Voss', job: 'DRG', damage: 500_000 },
      { id: 'Elowen Ash', name: 'Elowen Ash', job: 'WHM', damage: 100_000 },
      { id: 'Limit Break', name: 'Limit Break', damage: 300_000 },
      { id: 'Carbuncle', name: 'Carbuncle', damage: 40_000 },
    ];

    const view = buildPartyViewModel({
      snapshot: snapshot(combatants),
      party,
      primaryPlayer: null,
    });

    expect(view.rows.map((row) => row.name)).toEqual([
      'Aria Voss',
      'Limit Break',
      'Elowen Ash',
    ]);
    const limitBreak = view.rows.find((row) => row.name === 'Limit Break');
    expect(limitBreak?.damage).toBe(300_000);
    expect(limitBreak?.jobName).toBe('Limit Break');
    expect(limitBreak?.barPercent).toBeCloseTo(60);
    expect(limitBreak?.isPrimary).toBe(false);
  });

  it('falls back to combatants when no roster is available', () => {
    const view = buildPartyViewModel({
      snapshot: snapshot([
        { id: 'Aria Voss', name: 'Aria Voss', job: 'DRG', damage: 900 },
        { id: 'Elowen Ash', name: 'Elowen Ash', job: 'WHM', damage: 100 },
      ]),
      party: [],
      primaryPlayer: null,
    });

    expect(view.rows.map((row) => row.name)).toEqual([
      'Aria Voss',
      'Elowen Ash',
    ]);
  });

  it('ignores roster members flagged as not in the party', () => {
    const party: PartyMember[] = [
      { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
      { id: '2', name: 'Elowen Ash', job: 'WHM', inParty: false },
    ];

    const view = buildPartyViewModel({
      snapshot: snapshot([]),
      party,
      primaryPlayer: null,
    });

    expect(view.rows.map((row) => row.name)).toEqual(['Aria Voss']);
  });

  it('keeps the primary player visible even without a roster entry', () => {
    const party: PartyMember[] = [
      { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
    ];

    const view = buildPartyViewModel({
      snapshot: snapshot([
        { id: 'Nyx Ardent', name: 'Nyx Ardent', job: 'BRD', damage: 400 },
      ]),
      party,
      primaryPlayer: { name: 'Nyx Ardent' },
    });

    expect(view.rows.some((row) => row.name === 'Nyx Ardent')).toBe(true);
    expect(view.localPlayer.name).toBe('Nyx Ardent');
    expect(view.localPlayer.hasCombatData).toBe(true);
  });

  it('matches names case-insensitively', () => {
    const view = buildPartyViewModel({
      snapshot: snapshot([
        { id: 'ARIA VOSS', name: 'Aria Voss', job: 'DRG', damage: 100 },
      ]),
      party: [{ id: '1', name: 'aria voss', job: 'DRG', inParty: true }],
      primaryPlayer: { name: 'Aria Voss' },
    });

    expect(view.rows).toHaveLength(1);
    expect(view.localPlayer.hasCombatData).toBe(true);
  });

  it('maps ACT’s YOU combatant to the primary player row', () => {
    const view = buildPartyViewModel({
      snapshot: snapshot([
        {
          id: 'YOU',
          name: 'YOU',
          job: 'DRG',
          dps: 14_200,
          damage: 852_000,
          damagePercent: 100,
        },
      ]),
      party: [{ id: '1', name: 'Aria Voss', job: 'DRG', inParty: true }],
      primaryPlayer: { name: 'Aria Voss' },
    });

    expect(view.rows).toHaveLength(1);
    expect(view.rows[0]?.name).toBe('Aria Voss');
    expect(view.rows[0]?.hasCombatData).toBe(true);
    expect(view.rows[0]?.dps).toBe(14_200);
    expect(view.localPlayer.dps).toBe(14_200);
    expect(view.rows.some((row) => row.name === 'YOU')).toBe(false);
  });

  it('does not create a duplicate YOU row when no roster exists', () => {
    const view = buildPartyViewModel({
      snapshot: snapshot([
        { id: 'YOU', name: 'YOU', job: 'DRG', dps: 11_000, damage: 660_000 },
      ]),
      party: [],
      primaryPlayer: { name: 'Aria Voss' },
    });

    expect(view.rows).toHaveLength(1);
    expect(view.rows[0]?.name).toBe('Aria Voss');
    expect(view.rows[0]?.dps).toBe(11_000);
    expect(view.localPlayer.name).toBe('Aria Voss');
  });
});
