import { describe, expect, it } from 'vitest';
import { PullEventLog, PULL_START_MERGE_MS } from '@/core/events/pullEventLog';
import type { CombatEvent } from '@/core/models/events';

function event(index: number): CombatEvent {
  return {
    id: `e-${index}`,
    timestamp: 1_000 + index,
    eventType: 'death',
    summary: 'x',
    line: ['25'],
    rawLine: '25',
  };
}

describe('PullEventLog', () => {
  it('drops raw line data and bounds the current pull', () => {
    const log = new PullEventLog(100);
    for (let index = 0; index < 250; index += 1) log.push(event(index));

    const { events } = log.current;
    expect(events.length).toBeGreaterThanOrEqual(100);
    expect(events.length).toBeLessThanOrEqual(110);
    expect(events.at(-1)?.id).toBe('e-249');
    expect(events[0]?.line).toBeUndefined();
    expect(events[0]?.rawLine).toBeUndefined();
  });

  it('archives the current pull on a new start and keeps one previous pull', () => {
    const log = new PullEventLog(100);
    log.startPull(0);
    log.push(event(1));
    log.startPull(60_000);
    log.push(event(2));
    log.startPull(120_000);

    expect(log.previous?.startedAt).toBe(60_000);
    expect(log.previous?.events.map((item) => item.id)).toEqual(['e-2']);
    expect(log.current).toEqual({ startedAt: 120_000, events: [] });
  });

  it('treats a second start announcement within the merge window as the same pull', () => {
    const log = new PullEventLog(100);
    log.startPull(50_000);
    log.push(event(1));
    log.startPull(50_000 + PULL_START_MERGE_MS - 1);

    expect(log.current.events).toHaveLength(1);
    expect(log.previous).toBeNull();
  });

  it('changes revision on every mutation and clears both pulls', () => {
    const log = new PullEventLog(100);
    const start = log.revision;
    log.push(event(1));
    log.startPull(0);
    log.clear();
    expect(log.revision).toBe(start + 3);
    expect(log.previous).toBeNull();
    expect(log.current.events).toEqual([]);
  });
});
