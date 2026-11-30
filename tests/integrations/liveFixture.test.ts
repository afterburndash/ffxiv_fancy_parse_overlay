import { describe, expect, it } from 'vitest';
import { buildPartyViewModel } from '@/core/combat/partyViewModel';
import type { PartyMember } from '@/core/models/combat';
import { normalizeCombatData } from '@/integrations/overlayplugin/normalize';
import { combatDataSchema } from '@/integrations/overlayplugin/schemas';
import fixture from '../fixtures/live/act-combatdata-solo-drg.json?raw';
import partyFixture from '../fixtures/live/act-combatdata-party-m1.json?raw';

// Captured from a real ACT + OverlayPlugin WSServer session on 2026-11-27.
// The local player is aliased to YOU by ACT; no real player name is stored.
const raw: unknown = JSON.parse(fixture);

const context = {
  receivedAt: Date.parse('2026-11-27T21:18:30.000Z'),
  source: 'live' as const,
  encounterId: 'live-1',
  zoneName: 'Empyreum',
};

describe('captured live ACT CombatData', () => {
  it('passes the boundary schema', () => {
    expect(combatDataSchema.safeParse(raw).success).toBe(true);
  });

  it('normalizes the real fields the surfaces depend on', () => {
    const parsed = combatDataSchema.parse(raw);
    const snapshot = normalizeCombatData(parsed, context);

    expect(snapshot.active).toBe(true);
    expect(snapshot.title).toBe('Encounter');
    expect(snapshot.durationMs).toBe(62_000);
    expect(snapshot.zoneName).toBe('Empyreum');
    expect(snapshot.raidDps).toBeCloseTo(33_219.3);
    expect(snapshot.combatants).toHaveLength(1);

    const you = snapshot.combatants[0];
    // ACT keys the local player as YOU and sends a mixed-case job abbreviation.
    expect(you?.name).toBe('YOU');
    expect(you?.job).toBe('DRG');
    expect(you?.dps).toBeCloseTo(33_219.3);
    expect(you?.critRate).toBe(19);
    expect(you?.directHitRate).toBe(45);
    expect(you?.critDirectHitRate).toBe(8);
    expect(you?.maxHitName).toBe('Stardiver');
    expect(you?.maxHitAmount).toBe(101_875);
    expect(you?.damagePercent).toBe(100);
    expect(you?.deaths).toBe(0);
  });
});

// Captured from a real eight-player duty on 2026-11-27 via the same WebSocket
// feed while the in-game CEF overlay was rendering the identical values.
// Names are replaced with Player A–G; the local player stays ACT's `YOU`.
const partyRaw: unknown = JSON.parse(partyFixture);

const partyContext = {
  receivedAt: Date.parse('2026-11-27T21:58:20.000Z'),
  source: 'live' as const,
  encounterId: 'live-party-1',
  zoneName: 'AAC Light-heavyweight (M1)',
};

describe('captured live eight-player ACT CombatData', () => {
  it('passes the boundary schema with every combatant intact', () => {
    expect(combatDataSchema.safeParse(partyRaw).success).toBe(true);

    const parsed = combatDataSchema.parse(partyRaw);
    const snapshot = normalizeCombatData(parsed, partyContext);
    expect(snapshot.active).toBe(true);
    expect(snapshot.combatants).toHaveLength(8);
    expect(snapshot.raidDps).toBeCloseTo(327_394.16);
    expect(snapshot.raidHps).toBeCloseTo(57_578.56);
    expect(snapshot.totalDamage).toBe(8_197_295);
    expect(snapshot.last10Dps).toBe(445_168);
    expect(snapshot.last30Dps).toBe(819_730);
    expect(snapshot.last60Dps).toBe(819_730);
    expect(snapshot.combatants.some((c) => c.name === 'YOU')).toBe(true);
  });

  it('normalizes the enemy-way fields the surfaces render', () => {
    const parsed = combatDataSchema.parse(partyRaw);
    const snapshot = normalizeCombatData(parsed, partyContext);
    const top = snapshot.combatants[0];

    // ACT sends mixed-case job abbreviations and formatted max-hit strings.
    expect(top?.name).toBe('Player A');
    expect(top?.job).toBe('DRG');
    expect(top?.dps).toBeCloseTo(70_664.79);
    expect(top?.hps).toBeCloseTo(1_662.19);
    expect(top?.damagePercent).toBe(21);
    expect(top?.critRate).toBe(48);
    expect(top?.directHitRate).toBe(46);
    expect(top?.critDirectHitRate).toBe(18);
    expect(top?.maxHitName).toBe('Stardiver');
    expect(top?.maxHitAmount).toBe(224_534);
    expect(top?.last10Dps).toBe(99_472);
    expect(top?.last30Dps).toBe(75_767);
    expect(top?.last60Dps).toBe(75_767);
  });

  it('merges the real roster into eight rows without a second YOU row', () => {
    const parsed = combatDataSchema.parse(partyRaw);
    const snapshot = normalizeCombatData(parsed, partyContext);

    const party: PartyMember[] = [
      { id: '1', name: 'Player A', job: 'DRG', inParty: true },
      { id: '2', name: 'Player B', job: 'RPR', inParty: true },
      { id: '3', name: 'Player C', job: 'BLM', inParty: true },
      { id: '4', name: 'Player D', job: 'PLD', inParty: true },
      { id: '5', name: 'Player E', job: 'BRD', inParty: true },
      { id: '6', name: 'Player F', job: 'DRK', inParty: true },
      { id: '7', name: 'Player You', job: 'SCH', inParty: true },
      { id: '8', name: 'Player G', job: 'AST', inParty: true },
    ];

    const view = buildPartyViewModel({
      snapshot,
      party,
      primaryPlayer: { name: 'Player You' },
    });

    expect(view.rows).toHaveLength(8);
    expect(view.rows[0]?.name).toBe('Player A');
    expect(view.rows.map((row) => row.name)).not.toContain('YOU');
    const local = view.rows.find((row) => row.isPrimary);
    expect(local?.name).toBe('Player You');
    expect(local?.dps).toBeCloseTo(22_807.05);
    expect(local?.hps).toBeCloseTo(11_918.16);
    expect(local?.damagePercent).toBe(6);
  });
});
