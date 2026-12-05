import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DomainEvent } from '@/core/models/events';
import { OverlayPluginAdapter } from '@/integrations/overlayplugin/adapter';

interface MockApi {
  addOverlayListener: ReturnType<typeof vi.fn>;
  removeOverlayListener: ReturnType<typeof vi.fn>;
  callOverlayHandler: ReturnType<typeof vi.fn>;
  startOverlayEvents: ReturnType<typeof vi.fn>;
  handlers: Map<string, (payload: unknown) => void>;
}

function createScope(options: { withTransport: boolean }) {
  const handlers = new Map<string, (payload: unknown) => void>();

  const api: MockApi = {
    addOverlayListener: vi.fn((event: string, handler: (p: unknown) => void) => {
      handlers.set(event, handler);
    }),
    removeOverlayListener: vi.fn(),
    callOverlayHandler: vi.fn().mockResolvedValue({ version: 'test' }),
    startOverlayEvents: vi.fn(),
    handlers,
  };

  const scope = {
    location: {
      search: options.withTransport
        ? '?OVERLAY_WS=ws://127.0.0.1:10501/ws'
        : '',
    },
    OverlayPluginApi: options.withTransport ? { ready: true } : undefined,
    addOverlayListener: api.addOverlayListener,
    removeOverlayListener: api.removeOverlayListener,
    callOverlayHandler: api.callOverlayHandler,
    startOverlayEvents: api.startOverlayEvents,
  } as unknown as Window;

  return { scope, api };
}

const COMBAT_DATA = {
  type: 'CombatData',
  Encounter: {
    title: 'Test Encounter',
    DURATION: '12.0',
    damage: '120000',
    encdps: '10000',
  },
  Combatant: {
    'Aria Voss': {
      name: 'Aria Voss',
      Job: 'DRG',
      encdps: '10000',
      damage: '120000',
    },
  },
  isActive: 'true',
};

function combatData(options: {
  title?: string;
  duration: string;
  damage: string;
  active?: string;
}) {
  return {
    ...COMBAT_DATA,
    Encounter: {
      ...COMBAT_DATA.Encounter,
      title: options.title ?? COMBAT_DATA.Encounter.title,
      DURATION: options.duration,
      damage: options.damage,
    },
    isActive: options.active ?? 'true',
  };
}

async function startAdapter(shouldCaptureLogDetails?: () => boolean) {
  const { scope, api } = createScope({ withTransport: true });
  const adapter = new OverlayPluginAdapter({
    scope,
    loadCommonJs: () => Promise.resolve(),
    shouldCaptureLogDetails,
  });
  const events: DomainEvent[] = [];
  adapter.subscribe((event) => events.push(event));
  await adapter.start();
  return { adapter, api, events };
}

function inCombatLine(act: '0' | '1', actChanged: '0' | '1') {
  return {
    type: 'LogLine',
    line: ['260', '2026-11-27T10:15:30.0000000+09:00', act, act, actChanged, '0'],
  };
}

function directorLine(command: string) {
  return {
    type: 'LogLine',
    rawLine: `33|2026-11-27T10:15:30.0000000+09:00|80037569|${command}|00|00|00|00`,
  };
}

function encounterIds(events: readonly DomainEvent[]): string[] {
  return events
    .filter((event) => event.type === 'snapshot')
    .map((event) => (event.type === 'snapshot' ? event.snapshot.encounterId : ''));
}

describe('OverlayPluginAdapter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reports unavailable when no OverlayPlugin transport exists', async () => {
    const { scope } = createScope({ withTransport: false });
    const adapter = new OverlayPluginAdapter({
      scope,
      loadCommonJs: () => Promise.resolve(),
    });
    const events: DomainEvent[] = [];
    adapter.subscribe((event) => events.push(event));

    await adapter.start();

    const connection = events.find((event) => event.type === 'connection');
    expect(connection).toBeDefined();
    if (connection?.type === 'connection') {
      expect(connection.connection.status).toBe('unavailable');
      expect(connection.connection.message).toContain('OVERLAY_WS');
    }

    adapter.stop();
  });

  it('registers listeners, starts events, and normalizes CombatData', async () => {
    const { scope, api } = createScope({ withTransport: true });
    const adapter = new OverlayPluginAdapter({
      scope,
      loadCommonJs: () => Promise.resolve(),
    });
    const events: DomainEvent[] = [];
    adapter.subscribe((event) => events.push(event));

    await adapter.start();

    expect(api.addOverlayListener).toHaveBeenCalledTimes(5);
    expect(api.startOverlayEvents).toHaveBeenCalledTimes(1);

    const handler = api.handlers.get('CombatData');
    expect(handler).toBeTypeOf('function');
    handler?.(COMBAT_DATA);

    const snapshotEvent = events.find((event) => event.type === 'snapshot');
    expect(snapshotEvent).toBeDefined();
    if (snapshotEvent?.type === 'snapshot') {
      expect(snapshotEvent.snapshot.title).toBe('Test Encounter');
      expect(snapshotEvent.snapshot.durationMs).toBe(12_000);
      expect(snapshotEvent.snapshot.combatants[0]?.name).toBe('Aria Voss');
      expect(snapshotEvent.snapshot.combatants[0]?.job).toBe('DRG');
      expect(snapshotEvent.snapshot.raw).toBe(COMBAT_DATA);
    }

    adapter.stop();
  });

  it('emits a warning for malformed payloads and continues', async () => {
    const { scope, api } = createScope({ withTransport: true });
    const adapter = new OverlayPluginAdapter({
      scope,
      loadCommonJs: () => Promise.resolve(),
    });
    const events: DomainEvent[] = [];
    adapter.subscribe((event) => events.push(event));

    await adapter.start();

    api.handlers.get('CombatData')?.({ type: 'CombatData', Encounter: 'nope' });
    api.handlers.get('CombatData')?.(COMBAT_DATA);

    const warnings = events.filter((event) => event.type === 'warning');
    expect(warnings).toHaveLength(1);
    if (warnings[0]?.type === 'warning') {
      expect(warnings[0].warning.eventType).toBe('CombatData');
      expect(warnings[0].warning.message).toContain('Combatant');
    }

    const snapshots = events.filter((event) => event.type === 'snapshot');
    expect(snapshots).toHaveLength(1);

    adapter.stop();
  });

  it('parses LogLine and normalizes party, zone and player events', async () => {
    const { scope, api } = createScope({ withTransport: true });
    const adapter = new OverlayPluginAdapter({
      scope,
      loadCommonJs: () => Promise.resolve(),
    });
    const events: DomainEvent[] = [];
    adapter.subscribe((event) => events.push(event));

    await adapter.start();

    api.handlers.get('LogLine')?.({
      type: 'LogLine',
      line: [
        '25',
        '2026-11-27T10:15:30.0000000+09:00',
        '10FF0007',
        'Nyx Ardent',
        '4000BEEF',
        'The Gilded Warden',
      ],
    });
    api.handlers.get('ChangeZone')?.({
      type: 'ChangeZone',
      zoneID: 1234,
      zoneName: 'The Aetherial Crucible',
    });
    api.handlers.get('ChangePrimaryPlayer')?.({
      type: 'ChangePrimaryPlayer',
      charID: 1001,
      charName: 'Aria Voss',
    });
    api.handlers.get('PartyChanged')?.({
      type: 'PartyChanged',
      party: [{ id: 1001, name: 'Aria Voss', job: 22, inParty: true }],
    });

    expect(events.some((event) => event.type === 'log-line')).toBe(true);
    expect(events.some((event) => event.type === 'zone')).toBe(true);
    expect(events.some((event) => event.type === 'primary-player')).toBe(true);
    expect(events.some((event) => event.type === 'party')).toBe(true);

    adapter.stop();
  });

  it('removes listeners and stops the heartbeat on stop', async () => {
    const { scope, api } = createScope({ withTransport: true });
    const adapter = new OverlayPluginAdapter({
      scope,
      loadCommonJs: () => Promise.resolve(),
    });

    await adapter.start();
    expect(api.addOverlayListener).toHaveBeenCalledTimes(5);

    adapter.stop();

    expect(api.removeOverlayListener).toHaveBeenCalledTimes(5);
    const callCount = api.callOverlayHandler.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(api.callOverlayHandler.mock.calls.length).toBe(callCount);
  });

  it('marks the connection stale and then disconnected after heartbeat failures', async () => {
    const { scope, api } = createScope({ withTransport: true });
    api.callOverlayHandler.mockRejectedValue(new Error('transport closed'));

    const adapter = new OverlayPluginAdapter({
      scope,
      loadCommonJs: () => Promise.resolve(),
      heartbeatIntervalMs: 1_000,
      heartbeatTimeoutMs: 100,
      staleAfterFailures: 1,
      disconnectedAfterFailures: 2,
    });
    const events: DomainEvent[] = [];
    adapter.subscribe((event) => events.push(event));

    await adapter.start();
    await vi.advanceTimersByTimeAsync(2_500);

    const statuses = events
      .filter((event) => event.type === 'connection')
      .map((event) => (event.type === 'connection' ? event.connection.status : ''));

    expect(statuses).toContain('stale');
    expect(statuses).toContain('disconnected');

    adapter.stop();
  });

  it('deduplicates encounter IDs through a normal in-combat sequence', async () => {
    const { adapter, api, events } = await startAdapter();
    const handler = api.handlers.get('CombatData');

    handler?.(combatData({ duration: '10', damage: '100000' }));
    handler?.(combatData({ duration: '11', damage: '110000' }));
    handler?.(combatData({ duration: '12', damage: '120000' }));

    expect(encounterIds(events)).toEqual(['live-1', 'live-1', 'live-1']);
    adapter.stop();
  });

  it('splits same-title back-to-back pulls without an inactive snapshot', async () => {
    const { adapter, api, events } = await startAdapter();
    const handler = api.handlers.get('CombatData');

    handler?.(combatData({ duration: '30', damage: '2000000' }));
    handler?.(combatData({ duration: '31', damage: '2100000' }));
    // New pull: ACT keeps the title but resets duration and cumulative damage.
    handler?.(combatData({ duration: '01', damage: '1000' }));

    expect(encounterIds(events)).toEqual(['live-1', 'live-1', 'live-2']);
    adapter.stop();
  });

  it('keeps one encounter across an inactive post-fight snapshot', async () => {
    const { adapter, api, events } = await startAdapter();
    const handler = api.handlers.get('CombatData');

    handler?.(combatData({ duration: '10', damage: '100000' }));
    handler?.(combatData({ duration: '10', damage: '100000', active: 'false' }));

    expect(encounterIds(events)).toEqual(['live-1', 'live-1']);
    adapter.stop();
  });

  it('starts a new encounter when the zone changes with the same title', async () => {
    const { adapter, api, events } = await startAdapter();
    const handler = api.handlers.get('CombatData');

    api.handlers.get('ChangeZone')?.({
      type: 'ChangeZone',
      zoneID: 1000,
      zoneName: 'Starting Zone',
    });
    handler?.(combatData({ duration: '10', damage: '100000' }));
    api.handlers.get('ChangeZone')?.({
      type: 'ChangeZone',
      zoneID: 1234,
      zoneName: 'Another Zone',
    });
    handler?.(combatData({ duration: '11', damage: '110000' }));

    expect(encounterIds(events)).toEqual(['live-1', 'live-2']);
    adapter.stop();
  });

  it('re-sends the subscription when heartbeats succeed but events stop', async () => {
    const { adapter, api } = await startAdapter();
    expect(api.startOverlayEvents).toHaveBeenCalledTimes(1);

    // Heartbeat at 10 s with no event since start: subscription presumed lost.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(api.startOverlayEvents).toHaveBeenCalledTimes(2);
    expect(api.addOverlayListener).toHaveBeenCalledTimes(5);

    // A fresh event before the next heartbeat means no re-subscribe.
    await vi.advanceTimersByTimeAsync(8_000);
    api.handlers.get('CombatData')?.(COMBAT_DATA);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(api.startOverlayEvents).toHaveBeenCalledTimes(2);

    adapter.stop();
  });

  it('starts a new encounter on an ACT-combat start line 260', async () => {
    const { adapter, api, events } = await startAdapter();
    const handler = api.handlers.get('CombatData');
    const logLine = api.handlers.get('LogLine');

    handler?.(combatData({ duration: '10', damage: '100000' }));
    logLine?.(inCombatLine('1', '0'));
    handler?.(combatData({ duration: '11', damage: '110000' }));
    logLine?.(inCombatLine('1', '1'));
    // Same title, rising duration and damage: only line 260 marks the new pull.
    handler?.(combatData({ duration: '12', damage: '120000' }));
    handler?.(combatData({ duration: '13', damage: '130000' }));

    expect(encounterIds(events)).toEqual(['live-1', 'live-1', 'live-2', 'live-2']);
    adapter.stop();
  });

  it('splits a same-title re-pull after a line 33 wipe when ACT never resets', async () => {
    // Diagnostics closed: boundary lines must still work.
    const { adapter, api, events } = await startAdapter(() => false);
    const handler = api.handlers.get('CombatData');
    const logLine = api.handlers.get('LogLine');

    handler?.(combatData({ duration: '30', damage: '2000000' }));
    logLine?.(directorLine('4000000F'));
    // Post-wipe snapshots of the failed pull: no damage gained, same encounter.
    handler?.(combatData({ duration: '30', damage: '2000000' }));
    // Re-pull without 260 or a reset: duration and damage keep accumulating.
    handler?.(combatData({ duration: '45', damage: '2100000' }));
    handler?.(combatData({ duration: '46', damage: '2200000' }));

    expect(encounterIds(events)).toEqual(['live-1', 'live-1', 'live-2', 'live-2']);
    adapter.stop();
  });

  it('does not split again after a wipe once ACT reset already started the next pull', async () => {
    const { adapter, api, events } = await startAdapter();
    const handler = api.handlers.get('CombatData');
    const logLine = api.handlers.get('LogLine');

    handler?.(combatData({ duration: '30', damage: '2000000' }));
    logLine?.(directorLine('40000010'));
    handler?.(combatData({ duration: '01', damage: '1000' }));
    handler?.(combatData({ duration: '02', damage: '5000' }));

    expect(encounterIds(events)).toEqual(['live-1', 'live-2', 'live-2']);
    adapter.stop();
  });

  it('keeps only player-involved diagnostic lines when capture is off, and line 260', async () => {
    const { adapter, api, events } = await startAdapter(() => false);
    const handler = api.handlers.get('CombatData');
    const logLine = api.handlers.get('LogLine');

    logLine?.({ type: 'LogLine', rawLine: '25|2026-11-27T10:15:30.0000000+09:00|a|b|c|d' });
    logLine?.({ type: 'LogLine', rawLine: '20|2026-11-27T10:15:30.0000000+09:00|10FF0002|Nyx|1D0F|Cure|10FF0001|Aria' });
    logLine?.({
      type: 'LogLine',
      rawLine: '21|2026-11-27T10:15:30.0000000+09:00|10FF0001|Aria|1D0F|Hit|4000BEEF|Boss|3|47280000',
    });
    logLine?.({ type: 'LogLine', line: 'not-an-array' });
    expect(events.some((event) => event.type === 'log-line')).toBe(false);
    expect(events.some((event) => event.type === 'warning')).toBe(false);

    logLine?.({
      type: 'LogLine',
      rawLine: '25|2026-11-27T10:15:30.0000000+09:00|10FF0001|Aria|4000BEEF|Boss',
    });
    expect(events.filter((event) => event.type === 'log-line')).toHaveLength(1);
    events.length = 0;

    handler?.(combatData({ duration: '10', damage: '100000' }));
    logLine?.(inCombatLine('1', '1'));
    handler?.(combatData({ duration: '11', damage: '110000' }));

    expect(events.filter((event) => event.type === 'log-line')).toHaveLength(1);
    expect(encounterIds(events)).toEqual(['live-1', 'live-2']);
    adapter.stop();
  });

  it('rate-limits warnings per event type and reports the suppressed count', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { adapter, api, events } = await startAdapter();
    const malformed = { type: 'CombatData', Encounter: 'nope' };

    for (let i = 0; i < 3; i += 1) api.handlers.get('CombatData')?.(malformed);
    api.handlers.get('ChangePrimaryPlayer')?.({ type: 'ChangePrimaryPlayer' });
    await vi.advanceTimersByTimeAsync(5_000);
    api.handlers.get('CombatData')?.(malformed);

    const warnings = events.flatMap((event) =>
      event.type === 'warning' ? [event.warning] : [],
    );
    expect(warnings.map((warning) => warning.eventType)).toEqual([
      'CombatData',
      'ChangePrimaryPlayer',
      'CombatData',
    ]);
    expect(warnings[2]?.message).toContain('(2 similar warnings suppressed)');
    expect(warnSpy).toHaveBeenCalledTimes(3);

    warnSpy.mockRestore();
    adapter.stop();
  });
});
