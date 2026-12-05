import { describe, expect, it } from 'vitest';
import { buildTimelineMarkers } from '@/core/combat/timelineMarkers';
import type { CombatEvent } from '@/core/models/events';

const START = 1_700_000_000_000;
const BOSS = '4000BEEF';
let nextId = 0;

function event(seconds: number, overrides: Partial<CombatEvent>): CombatEvent {
  nextId += 1;
  return {
    id: `e-${nextId}`,
    timestamp: START + seconds * 1000,
    eventType: 'unknown',
    summary: '',
    ...overrides,
  };
}

function buff(seconds: number, target: number, overrides: Partial<CombatEvent> = {}): CombatEvent {
  return event(seconds, {
    eventType: 'buff',
    actionId: 0x312f,
    actionName: 'Battle Litany',
    sourceId: '10FF0007',
    sourceName: 'Nyx Ardent',
    targetId: `10FF000${target}`,
    ...overrides,
  });
}

describe('buildTimelineMarkers', () => {
  it('returns no markers without a pull start', () => {
    expect(
      buildTimelineMarkers({ startedAt: undefined, events: [event(1, { eventType: 'death' })] }),
    ).toEqual([]);
  });

  it('marks deaths, long enemy casts and wipe/victory in elapsed order', () => {
    const markers = buildTimelineMarkers({
      startedAt: START,
      events: [
        event(-5, { eventType: 'death', targetName: 'Before pull' }),
        event(12, { eventType: 'cast', sourceId: BOSS, actionName: 'Gilded Ruin', durationMs: 4_700 }),
        event(14, { eventType: 'cast', sourceId: BOSS, actionName: 'Auto jab', durationMs: 1_000 }),
        event(30, { eventType: 'death', targetName: 'Aria Voss' }),
        event(90, { eventType: 'director', directorCommand: '40000005' }),
        event(95, { eventType: 'director', directorCommand: '40000001' }),
        event(200, { eventType: 'director', directorCommand: '40000003' }),
      ],
    });

    expect(markers.map((marker) => [marker.elapsedMs, marker.kind, marker.label])).toEqual([
      [12_000, 'boss-cast', 'Gilded Ruin'],
      [30_000, 'death', 'Aria Voss died'],
      [90_000, 'wipe', 'Wipe'],
      [200_000, 'victory', 'Victory'],
    ]);
  });

  it('marks only allowlisted two-minute buffs, once per use', () => {
    const paeon = { actionId: 0x8aa, actionName: "Army's Paeon", durationMs: 5_000 };
    const markers = buildTimelineMarkers({
      startedAt: START,
      events: [
        buff(10, 1),
        buff(10.2, 2),
        buff(10.4, 3),
        // Re-gains of the same use are not new markers.
        buff(14, 1),
        // A single-target two-minute debuff on the boss counts.
        buff(30, 0, { actionName: 'Chain Stratagem', sourceName: 'Aria Voss', targetId: BOSS }),
        // Songs, heals and mitigation do not, however often they tick.
        buff(40, 1, paeon),
        buff(40, 2, paeon),
        buff(43, 1, paeon),
        buff(50, 1, { actionName: 'Kerachole' }),
        // An enemy status on the party is not a raid buff.
        buff(60, 1, { sourceId: BOSS }),
        // The next use, two minutes later.
        buff(130, 1),
      ],
    });

    expect(markers.map((marker) => [marker.elapsedMs, marker.kind, marker.label])).toEqual([
      [10_000, 'raid-buff', 'Battle Litany · Nyx Ardent'],
      [30_000, 'raid-buff', 'Chain Stratagem · Aria Voss'],
      [130_000, 'raid-buff', 'Battle Litany · Nyx Ardent'],
    ]);
  });

  it('keeps simultaneous raid buffs separate and records how long each stayed up', () => {
    const markers = buildTimelineMarkers({
      startedAt: START,
      events: [
        buff(10, 1, { durationMs: 20_000 }),
        buff(10.5, 1, { actionName: 'Brotherhood', sourceName: 'Aria Voss', durationMs: 20_000 }),
        // A later partial re-gain in the same use extends the window.
        buff(25, 2, { durationMs: 8_000 }),
      ],
    });

    expect(markers.map((marker) => [marker.elapsedMs, marker.status, marker.durationMs])).toEqual([
      [10_000, 'Battle Litany', 23_000],
      [10_500, 'Brotherhood', 20_000],
    ]);
  });

  it('treats a gain after the buff ended as a new use (Ley Lines charges)', () => {
    const ley = { actionName: 'Ley Lines', sourceName: 'Afterburn Dash', durationMs: 20_000 };
    const markers = buildTimelineMarkers({
      startedAt: START,
      events: [buff(10, 7, ley), buff(36, 7, ley)],
    });

    expect(markers.map((marker) => [marker.elapsedMs, marker.durationMs])).toEqual([
      [10_000, 20_000],
      [36_000, 20_000],
    ]);
  });

  it('collapses same-kind markers within the group window', () => {
    const markers = buildTimelineMarkers({
      startedAt: START,
      events: [
        event(40, { eventType: 'death', targetName: 'Aria Voss' }),
        event(41, { eventType: 'death', targetName: 'Nyx Ardent' }),
        event(41, { eventType: 'cast', sourceId: BOSS, actionName: 'Ruin', durationMs: 3_000 }),
        event(60, { eventType: 'death', targetName: 'Aria Voss' }),
      ],
    });

    expect(markers.map((marker) => [marker.elapsedMs, marker.label])).toEqual([
      [40_000, 'Aria Voss died / Nyx Ardent died'],
      [41_000, 'Ruin'],
      [60_000, 'Aria Voss died'],
    ]);
  });
});
