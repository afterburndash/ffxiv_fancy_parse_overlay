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

  it('infers a raid buff from one status reaching four players within the window', () => {
    const markers = buildTimelineMarkers({
      startedAt: START,
      events: [
        buff(10, 1),
        buff(10.2, 2),
        buff(10.4, 3),
        buff(10.5, 4),
        buff(10.6, 5),
        // A single-target status from a player is not a raid buff.
        buff(20, 1, { actionId: 1, actionName: 'Kardia' }),
        // An enemy debuff on the party is not a raid buff.
        buff(30, 1, { sourceId: BOSS }),
        buff(30, 2, { sourceId: BOSS }),
        buff(30, 3, { sourceId: BOSS }),
        buff(30, 4, { sourceId: BOSS }),
      ],
    });

    expect(markers).toEqual([
      { id: expect.any(String), elapsedMs: 10_000, kind: 'raid-buff', label: 'Battle Litany · Nyx Ardent' },
    ]);
  });

  it('does not count targets from separate applications far apart', () => {
    const markers = buildTimelineMarkers({
      startedAt: START,
      events: [buff(10, 1), buff(10, 2), buff(15, 3), buff(15, 4)],
    });
    expect(markers).toEqual([]);
  });

  it('marks an aura once, not on every refresh, and again after it drops', () => {
    const paeon = { actionId: 0x89, actionName: "Army's Paeon", durationMs: 5_000 };
    const pulse = (seconds: number) => [1, 2, 3, 4].map((target) => buff(seconds, target, paeon));
    const drop = (seconds: number) =>
      [1, 2, 3, 4].map((target) =>
        event(seconds, { eventType: 'buff-remove', ...paeon, sourceId: '10FF0007', targetId: `10FF000${target}` }),
      );
    const markers = buildTimelineMarkers({
      startedAt: START,
      events: [
        ...pulse(10),
        // Live song ticks every ~3 s: the old instance's line 30 lands ~0.2 s
        // before or after the new line 26.
        ...drop(12.8),
        ...pulse(13),
        ...pulse(16),
        ...drop(16.2),
        ...pulse(19),
        ...drop(19.2),
        // Removed for good, then the song is played again.
        ...pulse(40),
        // Expired without a line 30, then reapplied.
        ...pulse(60),
      ],
    });

    expect(markers.map((marker) => [marker.elapsedMs, marker.label])).toEqual([
      [10_000, "Army's Paeon · Nyx Ardent"],
      [40_000, "Army's Paeon · Nyx Ardent"],
      [60_000, "Army's Paeon · Nyx Ardent"],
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
