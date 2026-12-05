import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GILDED_CRUCIBLE_RAID } from '@/mocks/fixtures/encounters/gildedCrucible';
import { SimulationEngine } from '@/mocks/simulation';
import type { CombatEvent, DomainEvent } from '@/core/models/events';
import { buildDeathRecaps } from '@/core/combat/deathRecap';
import type { EncounterSnapshot } from '@/core/models/combat';

function lastSnapshot(events: readonly DomainEvent[]): EncounterSnapshot | undefined {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (event?.type === 'snapshot') return event.snapshot;
  }
  return undefined;
}

describe('SimulationEngine', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-27T10:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('produces identical data for the same fixture and seed', () => {
    const left = new SimulationEngine(GILDED_CRUCIBLE_RAID, { autoRestartMs: 0 });
    const right = new SimulationEngine(GILDED_CRUCIBLE_RAID, { autoRestartMs: 0 });
    const leftEvents: DomainEvent[] = [];
    const rightEvents: DomainEvent[] = [];
    left.subscribe((event) => leftEvents.push(event));
    right.subscribe((event) => rightEvents.push(event));

    left.start();
    right.start();

    vi.advanceTimersByTime(45_000);

    const leftSnapshot = lastSnapshot(leftEvents);
    const rightSnapshot = lastSnapshot(rightEvents);

    expect(leftSnapshot).toBeDefined();
    expect(rightSnapshot).toBeDefined();
    expect(leftSnapshot?.durationMs).toBe(45_000);
    expect(rightSnapshot?.durationMs).toBe(45_000);
    expect(leftSnapshot?.totalDamage).toBeCloseTo(rightSnapshot?.totalDamage ?? 0);
    expect(leftSnapshot?.raidDps).toBeCloseTo(rightSnapshot?.raidDps ?? 0);

    left.stop();
    right.stop();
  });

  it('reports a trailing 10-second DPS like ACT Last10DPS', () => {
    const engine = new SimulationEngine(GILDED_CRUCIBLE_RAID, { autoRestartMs: 0 });
    const events: DomainEvent[] = [];
    engine.subscribe((event) => events.push(event));
    engine.start();
    vi.advanceTimersByTime(30_000);

    const before = lastSnapshot(events)?.combatants[0];
    vi.advanceTimersByTime(10_000);
    const after = lastSnapshot(events)?.combatants[0];

    expect(after?.last10Dps).toBeCloseTo(((after?.damage ?? 0) - (before?.damage ?? 0)) / 10);
    engine.stop();
  });

  it('advances the same simulated time at 2x speed in half the wall time', () => {
    const normal = new SimulationEngine(GILDED_CRUCIBLE_RAID, {
      autoRestartMs: 0,
    });
    const fast = new SimulationEngine(GILDED_CRUCIBLE_RAID, {
      speed: 2,
      autoRestartMs: 0,
    });
    const normalEvents: DomainEvent[] = [];
    const fastEvents: DomainEvent[] = [];
    normal.subscribe((event) => normalEvents.push(event));
    fast.subscribe((event) => fastEvents.push(event));

    normal.start();
    vi.advanceTimersByTime(15_000);
    fast.start();
    vi.advanceTimersByTime(15_000);

    const normalSnapshot = lastSnapshot(normalEvents);
    const fastSnapshot = lastSnapshot(fastEvents);

    expect(normalSnapshot?.durationMs).toBe(30_000);
    expect(fastSnapshot?.durationMs).toBe(30_000);
    expect(normalSnapshot?.totalDamage).toBeCloseTo(fastSnapshot?.totalDamage ?? 0);

    normal.stop();
    fast.stop();
  });

  it('does not advance while paused and resumes cleanly', () => {
    const engine = new SimulationEngine(GILDED_CRUCIBLE_RAID, {
      autoRestartMs: 0,
    });
    const events: DomainEvent[] = [];
    engine.subscribe((event) => events.push(event));

    engine.start();
    vi.advanceTimersByTime(10_000);
    engine.pause();
    const pausedAt = lastSnapshot(events)?.durationMs ?? 0;

    vi.advanceTimersByTime(20_000);
    expect(lastSnapshot(events)?.durationMs).toBe(pausedAt);

    const states = events.filter((event) => event.type === 'simulation');
    expect(
      states.some(
        (event) => event.type === 'simulation' && event.state.phase === 'paused',
      ),
    ).toBe(true);

    engine.resume();
    vi.advanceTimersByTime(5_000);
    expect(lastSnapshot(events)?.durationMs).toBe(pausedAt + 5_000);

    engine.stop();
  });

  it('emits a synthetic death log at the scripted time', () => {
    const engine = new SimulationEngine(GILDED_CRUCIBLE_RAID, {
      autoRestartMs: 0,
    });
    const events: DomainEvent[] = [];
    engine.subscribe((event) => events.push(event));

    engine.start();
    vi.advanceTimersByTime(166_000);

    const death = events.find(
      (event) =>
        event.type === 'log-line' &&
        event.event.networkType === 25 &&
        event.event.targetName === 'Nyx Ardent',
    );

    expect(death).toBeDefined();
    if (death?.type === 'log-line') {
      expect(death.event.eventType).toBe('death');
      expect(death.event.sourceName).toBe('The Gilded Warden');
    }

    engine.stop();
  });

  it('emits decodable damage-taken lines that build a death recap', () => {
    const engine = new SimulationEngine(GILDED_CRUCIBLE_RAID, {
      autoRestartMs: 0,
    });
    const events: DomainEvent[] = [];
    engine.subscribe((event) => events.push(event));

    engine.start();
    vi.advanceTimersByTime(166_000);
    engine.stop();

    const logEvents = events.flatMap((event): CombatEvent[] =>
      event.type === 'log-line' ? [event.event] : [],
    );
    const recap = buildDeathRecaps({ startedAt: undefined, events: logEvents }).find(
      (item) => item.victimName === 'Nyx Ardent',
    );

    expect(recap?.hits.length).toBeGreaterThan(1);
    expect(recap?.hits.at(-1)).toMatchObject({
      kind: 'damage',
      amount: 120_000,
      sourceName: 'The Gilded Warden',
      hpPercent: 18,
    });
  });

  it('completes the encounter and reports a complete phase', () => {
    const fixture = { ...GILDED_CRUCIBLE_RAID, durationMs: 5_000 };
    const engine = new SimulationEngine(fixture, { autoRestartMs: 0 });
    const events: DomainEvent[] = [];
    engine.subscribe((event) => events.push(event));

    engine.start();
    vi.advanceTimersByTime(6_000);

    const snapshots = events.filter((event) => event.type === 'snapshot');
    const final = lastSnapshot(events);
    expect(final?.durationMs).toBe(5_000);
    expect(final?.active).toBe(false);
    expect(snapshots.length).toBeGreaterThan(0);

    const states = events.filter((event) => event.type === 'simulation');
    const lastState = states.at(-1);
    expect(lastState?.type === 'simulation' && lastState.state.phase).toBe(
      'complete',
    );

    engine.stop();
  });

  it('varies jitter between runs so pull comparison is meaningful', () => {
    const engine = new SimulationEngine(GILDED_CRUCIBLE_RAID, {
      autoRestartMs: 0,
    });
    const events: DomainEvent[] = [];
    engine.subscribe((event) => events.push(event));

    engine.start();
    vi.advanceTimersByTime(10_000);
    const firstPullDamage = lastSnapshot(events)?.totalDamage;

    engine.restart();
    vi.advanceTimersByTime(10_000);
    const secondPullDamage = lastSnapshot(events)?.totalDamage;

    expect(firstPullDamage).toBeDefined();
    expect(secondPullDamage).toBeDefined();
    expect(secondPullDamage).not.toBe(firstPullDamage);

    engine.stop();
  });

  it('labels every snapshot as simulation data', () => {
    const engine = new SimulationEngine(GILDED_CRUCIBLE_RAID, {
      autoRestartMs: 0,
    });
    const events: DomainEvent[] = [];
    engine.subscribe((event) => events.push(event));

    engine.start();
    vi.advanceTimersByTime(3_000);

    const snapshots = events.filter((event) => event.type === 'snapshot');
    expect(snapshots.length).toBeGreaterThan(0);
    for (const event of snapshots) {
      if (event.type === 'snapshot') {
        expect(event.snapshot.source).toBe('simulation');
      }
    }

    engine.stop();
  });
});
