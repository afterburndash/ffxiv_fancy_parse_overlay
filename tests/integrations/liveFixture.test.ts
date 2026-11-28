import { describe, expect, it } from 'vitest';
import { normalizeCombatData } from '@/integrations/overlayplugin/normalize';
import { combatDataSchema } from '@/integrations/overlayplugin/schemas';
import fixture from '../fixtures/live/act-combatdata-solo-drg.json?raw';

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
