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
});
