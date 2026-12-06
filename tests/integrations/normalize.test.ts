import { describe, expect, it } from 'vitest';
import {
  normalizeChangeZone,
  normalizeCombatData,
  normalizePartyChanged,
  normalizePrimaryPlayer,
} from '@/integrations/overlayplugin/normalize';

const RECEIVED_AT = Date.parse('2026-11-27T10:00:00.000Z');

const COMBAT_DATA = {
  type: 'CombatData' as const,
  Encounter: {
    title: 'The Gilded Warden',
    duration: '05:30',
    DURATION: '330.0',
    damage: '6,800,000',
    encdps: '20606.1',
    ENCDPS: '20606.1',
    enchps: '4820.4',
    ENCHPS: '4820.4',
    deaths: '1',
    healed: '1,590,000',
  },
  Combatant: {
    'Aria Voss': {
      name: 'Aria Voss',
      Job: 'DRG',
      encdps: '46500.2',
      DPS: '47210.9',
      enchps: '---',
      damage: '15345066',
      'damage%': '22.5%',
      healed: '0',
      'healed%': '0%',
      damagetaken: '138600',
      deaths: '0',
    },
    'Elowen Ash': {
      name: 'Elowen Ash',
      Job: 'WHM',
      encdps: '3120.0',
      enchps: '14700.5',
      damage: '1029600',
      'damage%': '1.5%',
      healed: '4851000',
      'healed%': '100%',
      damagetaken: '92400',
      deaths: '0',
    },
    'Limit Break': {
      name: 'Limit Break',
      Job: '',
      encdps: '9000.0',
      damage: '2,970,000',
      'damage%': '43.7%',
    },
  },
  isActive: 'true',
};

describe('normalizeCombatData', () => {
  it('normalizes an ACT CombatData payload into an encounter snapshot', () => {
    const snapshot = normalizeCombatData(COMBAT_DATA, {
      receivedAt: RECEIVED_AT,
      source: 'live',
      encounterId: 'live-1',
      zoneName: 'The Aetherial Crucible',
    });

    expect(snapshot.encounterId).toBe('live-1');
    expect(snapshot.title).toBe('The Gilded Warden');
    expect(snapshot.zoneName).toBe('The Aetherial Crucible');
    expect(snapshot.durationMs).toBe(330_000);
    expect(snapshot.active).toBe(true);
    expect(snapshot.totalDamage).toBe(6_800_000);
    expect(snapshot.totalHealing).toBe(1_590_000);
    expect(snapshot.raidDps).toBeCloseTo(20606.1);
    expect(snapshot.raidHps).toBeCloseTo(4820.4);
    expect(snapshot.deaths).toBe(1);
    expect(snapshot.source).toBe('live');
    expect(snapshot.raw).toBe(COMBAT_DATA);

    // Limit Break is retained so its damage contribution can be displayed.
    expect(snapshot.combatants).toHaveLength(3);

    const limitBreak = snapshot.combatants.find((c) => c.name === 'Limit Break');
    expect(limitBreak?.job).toBeUndefined();
    expect(limitBreak?.dps).toBeCloseTo(9000);
    expect(limitBreak?.damage).toBe(2_970_000);
    expect(limitBreak?.damagePercent).toBe(43.7);

    const aria = snapshot.combatants.find((c) => c.name === 'Aria Voss');
    expect(aria).toBeDefined();
    expect(aria?.job).toBe('DRG');
    // `encdps` is preferred over active `DPS` for overlay consistency.
    expect(aria?.dps).toBeCloseTo(46500.2);
    expect(aria?.hps).toBeUndefined();
    expect(aria?.damage).toBe(15_345_066);
    expect(aria?.damagePercent).toBe(22.5);
    expect(aria?.deaths).toBe(0);

    const elowen = snapshot.combatants.find((c) => c.name === 'Elowen Ash');
    expect(elowen?.hps).toBeCloseTo(14700.5);
    expect(elowen?.healingPercent).toBe(100);
  });

  it('keeps values undefined when ACT reports placeholders', () => {
    const snapshot = normalizeCombatData(
      {
        type: 'CombatData',
        Encounter: {
          title: 'Test',
          DURATION: '---',
          damage: '---',
          encdps: '---',
          Last10DPS: '',
        },
        Combatant: {
          Someone: {
            name: 'Someone',
            Job: '???',
            encdps: '---',
            Last10DPS: '',
            Last30DPS: '',
            Last60DPS: '',
          },
        },
        isActive: 'false',
      },
      {
        receivedAt: RECEIVED_AT,
        source: 'live',
        encounterId: 'live-2',
      },
    );

    expect(snapshot.durationMs).toBeUndefined();
    expect(snapshot.totalDamage).toBeUndefined();
    expect(snapshot.raidDps).toBeUndefined();
    expect(snapshot.active).toBe(false);
    expect(snapshot.combatants[0]?.dps).toBeUndefined();
    expect(snapshot.combatants[0]?.job).toBeUndefined();
    expect(snapshot.last10Dps).toBeUndefined();
    expect(snapshot.combatants[0]?.last10Dps).toBeUndefined();
    expect(snapshot.combatants[0]?.last30Dps).toBeUndefined();
    expect(snapshot.combatants[0]?.last60Dps).toBeUndefined();
  });

  it('matches ACT keys case-insensitively', () => {
    const snapshot = normalizeCombatData(
      {
        type: 'CombatData',
        Encounter: { TITLE: 'Case Test', duration: '01:00' },
        Combatant: {
          Test: { name: 'Test', job: 'whm', ENCDPS: '123.4' },
        },
        isActive: 'true',
      },
      {
        receivedAt: RECEIVED_AT,
        source: 'live',
        encounterId: 'live-3',
      },
    );

    expect(snapshot.title).toBe('Case Test');
    expect(snapshot.durationMs).toBe(60_000);
    expect(snapshot.combatants[0]?.job).toBe('WHM');
    expect(snapshot.combatants[0]?.dps).toBe(123.4);
  });

  it('normalizes hit rates, max hit, and deaths for the compact table', () => {
    const snapshot = normalizeCombatData(
      {
        type: 'CombatData',
        Encounter: { title: 'Dummy', DURATION: '30' },
        Combatant: {
          Test: {
            name: 'Test',
            Job: 'DRG',
            'crithit%': '31.9%',
            DirectHitPct: '27.7%',
            CritDirectHitPct: '8.5%',
            maxhit: "Heavens' Thrust-102772",
            MAXHIT: '102,772',
            deaths: '1',
          },
        },
        isActive: 'true',
      },
      {
        receivedAt: RECEIVED_AT,
        source: 'live',
        encounterId: 'live-4',
      },
    );

    const combatant = snapshot.combatants[0];
    expect(combatant?.critRate).toBe(31.9);
    expect(combatant?.directHitRate).toBe(27.7);
    expect(combatant?.critDirectHitRate).toBe(8.5);
    expect(combatant?.maxHitName).toBe("Heavens' Thrust");
    expect(combatant?.maxHitAmount).toBe(102_772);
    expect(combatant?.deaths).toBe(1);
  });

  it('derives hit rates from counts when percentages are absent', () => {
    const snapshot = normalizeCombatData(
      {
        type: 'CombatData',
        Encounter: { title: 'Dummy', DURATION: '30' },
        Combatant: {
          Test: {
            name: 'Test',
            Job: 'BRD',
            swings: '100',
            crithits: '25',
            DirectHitCount: '40',
            CritDirectHitCount: '10',
          },
        },
        isActive: 'true',
      },
      {
        receivedAt: RECEIVED_AT,
        source: 'live',
        encounterId: 'live-5',
      },
    );

    const combatant = snapshot.combatants[0];
    expect(combatant?.critRate).toBe(25);
    expect(combatant?.directHitRate).toBe(40);
    expect(combatant?.critDirectHitRate).toBe(10);
  });
});

describe('normalizePartyChanged', () => {
  it('maps numeric job IDs and nested party entries', () => {
    const members = normalizePartyChanged({
      type: 'PartyChanged',
      party: [
        {
          id: '1001',
          name: 'Aria Voss',
          job: 22,
          level: 100,
          inParty: true,
          worldId: 79,
        },
        {
          id: 1002,
          name: 'Elowen Ash',
          job: 24,
          level: 100,
          inParty: true,
          partyType: 'raid',
        },
      ],
      partyInfo: { some: 'raw data' },
    });

    expect(members).toHaveLength(2);
    expect(members[0]).toMatchObject({
      id: '1001',
      name: 'Aria Voss',
      job: 'DRG',
      jobId: 22,
      level: 100,
      inParty: true,
      worldId: 79,
    });
    expect(members[1]).toMatchObject({
      id: '1002',
      name: 'Elowen Ash',
      job: 'WHM',
      jobId: 24,
      partyType: 'raid',
    });
  });

  it('accepts string job IDs and abbreviation strings', () => {
    const members = normalizePartyChanged({
      type: 'PartyChanged',
      party: [
        { id: '1', name: 'One', job: '37' },
        { id: '2', name: 'Two', job: 'sge' },
      ],
    });

    expect(members[0]?.job).toBe('GNB');
    expect(members[0]?.jobId).toBe(37);
    expect(members[1]?.job).toBe('SGE');
    expect(members[1]?.jobId).toBeUndefined();
  });
});

describe('normalizeChangeZone', () => {
  it('keeps the zone name when OverlayPlugin sends one', () => {
    const zone = normalizeChangeZone(
      { type: 'ChangeZone', zoneID: '1234', zoneName: 'The Aetherial Crucible' },
      RECEIVED_AT,
    );

    expect(zone).toEqual({
      id: 1234,
      name: 'The Aetherial Crucible',
      changedAt: RECEIVED_AT,
    });
  });

  it('accepts a numeric zone ID and missing name', () => {
    const zone = normalizeChangeZone(
      { type: 'ChangeZone', zoneID: 777 },
      RECEIVED_AT,
    );

    expect(zone.id).toBe(777);
    expect(zone.name).toBeUndefined();
  });

  it('tags dungeon zones from game data', () => {
    const zone = normalizeChangeZone(
      { type: 'ChangeZone', zoneID: 1036, zoneName: 'Sastasha' },
      RECEIVED_AT,
    );

    expect(zone.contentKind).toBe('dungeon');
  });
});

describe('normalizePrimaryPlayer', () => {
  it('normalizes numeric and string character IDs', () => {
    expect(
      normalizePrimaryPlayer({
        type: 'ChangePrimaryPlayer',
        charID: 12345,
        charName: ' Aria Voss ',
      }),
    ).toEqual({ charId: '12345', name: 'Aria Voss' });

    expect(
      normalizePrimaryPlayer({
        type: 'ChangePrimaryPlayer',
        charID: 'abc',
        charName: 'Nyx Ardent',
      }),
    ).toEqual({ charId: 'abc', name: 'Nyx Ardent' });
  });
});
