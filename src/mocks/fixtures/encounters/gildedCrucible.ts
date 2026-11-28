import type { SimulatedEncounterFixture } from './types';

/**
 * Synthetic encounter used by the development simulation.
 *
 * All names, damage values, and log lines are fabricated for UI development.
 * They are not captured from a real fight and are not presented as real data.
 */
export const GILDED_CRUCIBLE_RAID: SimulatedEncounterFixture = {
  id: 'gilded-crucible-raid',
  title: 'The Gilded Crucible',
  description: 'Eight-player raid simulation with a scripted death and revive.',
  zoneId: 1234,
  zoneName: 'The Aetherial Crucible',
  primaryPlayerName: 'Aria Voss',
  durationMs: 330_000,
  seed: 0x5eed_1234,
  boss: {
    actorId: '4000BEEF',
    name: 'The Gilded Warden',
    casts: ['Gilded Ruin', 'Aetheric Overload', 'Shattered Crown'],
  },
  actors: [
    {
      actorId: '10FF0001',
      name: 'Aria Voss',
      job: 'DRG',
      baseDps: 14_200,
      baseHps: 0,
      damageTakenPerSecond: 420,
      actions: ['Drakesbane', "Heavens' Thrust", 'Chaotic Spring', 'Wyrmwind Thrust'],
    },
    {
      actorId: '10FF0002',
      name: 'Cassian Vale',
      job: 'PLD',
      baseDps: 8_900,
      baseHps: 0,
      damageTakenPerSecond: 1_150,
      actions: ['Royal Authority', 'Holy Spirit', 'Atonement', 'Confiteor'],
    },
    {
      actorId: '10FF0003',
      name: 'Mira Sol',
      job: 'WAR',
      baseDps: 8_200,
      baseHps: 0,
      damageTakenPerSecond: 1_050,
      actions: ['Inner Chaos', 'Fell Cleave', 'Primal Rend', 'Upheaval'],
    },
    {
      actorId: '10FF0004',
      name: 'Elowen Ash',
      job: 'WHM',
      baseDps: 4_600,
      baseHps: 9_800,
      damageTakenPerSecond: 280,
      actions: ['Glare III', 'Afflatus Solace', 'Medica III', 'Assize'],
    },
    {
      actorId: '10FF0005',
      name: 'Sable Iriq',
      job: 'SGE',
      baseDps: 5_200,
      baseHps: 7_600,
      damageTakenPerSecond: 300,
      actions: ['Dosis III', 'Eukrasian Prognosis', 'Phlegma III', 'Pneuma'],
    },
    {
      actorId: '10FF0006',
      name: 'Kaelen Frost',
      job: 'MNK',
      baseDps: 13_700,
      baseHps: 0,
      damageTakenPerSecond: 350,
      actions: ['Rising Phoenix', 'Phantom Rush', 'Dragon Kick', 'Elixir Field'],
    },
    {
      actorId: '10FF0007',
      name: 'Nyx Ardent',
      job: 'BRD',
      baseDps: 12_400,
      baseHps: 0,
      damageTakenPerSecond: 320,
      deathAtMs: 165_000,
      reviveAtMs: 180_000,
      actions: ['Radiant Finale', 'Burst Shot', 'Empyreal Arrow', 'Resonant Arrow'],
    },
    {
      actorId: '10FF0008',
      name: 'Orin Vale',
      job: 'PCT',
      baseDps: 13_100,
      baseHps: 0,
      damageTakenPerSecond: 340,
      actions: ['Star Prism', 'Rainbow Drip', 'Hammer Stamp', 'Comet in Black'],
    },
  ],
  burstWindows: [
    { startMs: 20_000, endMs: 35_000, multiplier: 1.28 },
    { startMs: 110_000, endMs: 125_000, multiplier: 1.32 },
    { startMs: 200_000, endMs: 215_000, multiplier: 1.35 },
    { startMs: 290_000, endMs: 305_000, multiplier: 1.3 },
  ],
  healingWindows: [
    { startMs: 30_000, endMs: 45_000, multiplier: 1.45 },
    { startMs: 120_000, endMs: 135_000, multiplier: 1.45 },
    { startMs: 165_000, endMs: 185_000, multiplier: 1.25 },
    { startMs: 210_000, endMs: 225_000, multiplier: 1.45 },
    { startMs: 300_000, endMs: 315_000, multiplier: 1.45 },
  ],
};

export const GILDED_CRUCIBLE_COMPARISON_DRILL: SimulatedEncounterFixture = {
  ...GILDED_CRUCIBLE_RAID,
  id: 'gilded-crucible-comparison-drill',
  description: 'Short pull for testing pull-to-pull DPS comparisons.',
  durationMs: 45_000,
  seed: 0x5eed_c0de,
  burstWindows: [
    { startMs: 8_000, endMs: 16_000, multiplier: 1.32 },
    { startMs: 30_000, endMs: 38_000, multiplier: 1.3 },
  ],
  healingWindows: [
    { startMs: 12_000, endMs: 22_000, multiplier: 1.4 },
    { startMs: 30_000, endMs: 40_000, multiplier: 1.4 },
  ],
};

export const GILDED_CRUCIBLE_LIGHT_PARTY: SimulatedEncounterFixture = {
  id: 'gilded-crucible-light-party',
  title: 'The Gilded Crucible',
  description: 'Four-player light-party simulation for compact layouts.',
  zoneId: 1234,
  zoneName: 'The Aetherial Crucible',
  primaryPlayerName: 'Aria Voss',
  durationMs: 200_000,
  seed: 0x5eed_5678,
  boss: {
    actorId: '4000BEEF',
    name: 'The Gilded Warden',
    casts: ['Gilded Ruin', 'Aetheric Overload', 'Shattered Crown'],
  },
  actors: [
    {
      actorId: '10FF0001',
      name: 'Aria Voss',
      job: 'DRG',
      baseDps: 14_200,
      baseHps: 0,
      damageTakenPerSecond: 420,
      actions: ['Drakesbane', "Heavens' Thrust", 'Chaotic Spring', 'Wyrmwind Thrust'],
    },
    {
      actorId: '10FF0002',
      name: 'Cassian Vale',
      job: 'PLD',
      baseDps: 8_900,
      baseHps: 0,
      damageTakenPerSecond: 1_150,
      actions: ['Royal Authority', 'Holy Spirit', 'Atonement', 'Confiteor'],
    },
    {
      actorId: '10FF0004',
      name: 'Elowen Ash',
      job: 'WHM',
      baseDps: 4_600,
      baseHps: 9_800,
      damageTakenPerSecond: 280,
      actions: ['Glare III', 'Afflatus Solace', 'Medica III', 'Assize'],
    },
    {
      actorId: '10FF0007',
      name: 'Nyx Ardent',
      job: 'BRD',
      baseDps: 12_400,
      baseHps: 0,
      damageTakenPerSecond: 320,
      actions: ['Radiant Finale', 'Burst Shot', 'Empyreal Arrow', 'Resonant Arrow'],
    },
  ],
  burstWindows: [
    { startMs: 20_000, endMs: 35_000, multiplier: 1.3 },
    { startMs: 100_000, endMs: 115_000, multiplier: 1.35 },
    { startMs: 175_000, endMs: 190_000, multiplier: 1.3 },
  ],
  healingWindows: [
    { startMs: 30_000, endMs: 45_000, multiplier: 1.45 },
    { startMs: 110_000, endMs: 125_000, multiplier: 1.45 },
    { startMs: 185_000, endMs: 195_000, multiplier: 1.4 },
  ],
};
