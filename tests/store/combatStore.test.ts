import { beforeEach, describe, expect, it } from 'vitest';
import {
  DPS_HISTORY_LIMIT,
  LOG_BUFFER_LIMIT,
  PULL_HISTORY_LIMIT,
  WARNING_LIMIT,
} from '@/config/app';
import type { EncounterSnapshot } from '@/core/models/combat';
import type { CombatEvent } from '@/core/models/events';
import { pullEventLog, useCombatStore } from '@/store/combatStore';

function makeLogEvent(index: number): CombatEvent {
  return {
    id: `log-${index}`,
    timestamp: 1_700_000_000_000 + index,
    eventType: 'ability',
    summary: `Event ${index}`,
    networkType: 21,
  };
}

function makeSnapshot(
  index: number,
  overrides: Partial<EncounterSnapshot> = {},
): EncounterSnapshot {
  return {
    encounterId: 'encounter-a',
    durationMs: (index + 1) * 1_000,
    raidDps: 10_000 + index,
    totalDamage: (10_000 + index) * ((index + 1) * 1_000) / 1000,
    combatants: [],
    receivedAt: 1_700_000_000_000 + index * 1_000,
    source: 'simulation',
    ...overrides,
  };
}

describe('combatStore', () => {
  beforeEach(() => {
    useCombatStore.getState().resetSession();
  });

  it('starts from an empty session', () => {
    const state = useCombatStore.getState();
    expect(state.snapshot).toBeNull();
    expect(state.party).toEqual([]);
    expect(state.logEvents).toEqual([]);
    expect(state.connection.status).toBe('idle');
  });

  it('bounds the log buffer to the configured limit', () => {
    const store = useCombatStore.getState();

    for (let index = 0; index < LOG_BUFFER_LIMIT + 40; index += 1) {
      store.applyEvent({ type: 'log-line', event: makeLogEvent(index) });
    }

    const state = useCombatStore.getState();
    expect(state.logEvents).toHaveLength(LOG_BUFFER_LIMIT);
    expect(state.logEvents[0]?.id).toBe(`log-${40}`);
    expect(state.logEvents.at(-1)?.id).toBe(
      `log-${LOG_BUFFER_LIMIT + 39}`,
    );
    expect(state.counters.logLines).toBe(LOG_BUFFER_LIMIT + 40);
  });

  it('records player deaths per pull, starting a pull on line 260 or an active snapshot', () => {
    const store = useCombatStore.getState();
    const death: CombatEvent = {
      id: 'death-1',
      timestamp: 1_700_000_005_000,
      eventType: 'death',
      targetId: '10FF0001',
      summary: 'death',
    };

    store.applyEvent({
      type: 'log-line',
      event: {
        id: 'combat-on',
        timestamp: 1_700_000_000_000,
        eventType: 'in-combat',
        inActCombat: true,
        actCombatChanged: true,
        summary: '260',
      },
    });
    store.applyEvent({ type: 'snapshot', snapshot: makeSnapshot(0, { active: true }) });
    store.applyEvent({ type: 'log-line', event: death });
    store.applyEvent({ type: 'log-line', event: makeLogEvent(1) });

    expect(pullEventLog.current.startedAt).toBe(1_700_000_000_000);
    expect(pullEventLog.current.events.map((event) => event.id)).toEqual([
      'combat-on',
      'death-1',
    ]);

    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(120, {
        encounterId: 'encounter-b',
        active: true,
        durationMs: 1_000,
      }),
    });
    expect(pullEventLog.previous?.events.map((event) => event.id)).toEqual([
      'combat-on',
      'death-1',
    ]);
    expect(pullEventLog.current.events).toEqual([]);

    store.resetSession();
    expect(pullEventLog.previous).toBeNull();
  });

  it('bounds protocol warnings', () => {
    const store = useCombatStore.getState();

    for (let index = 0; index < WARNING_LIMIT + 10; index += 1) {
      store.applyEvent({
        type: 'warning',
        warning: {
          id: `warning-${index}`,
          at: index,
          eventType: 'CombatData',
          message: `Warning ${index}`,
        },
      });
    }

    const state = useCombatStore.getState();
    expect(state.warnings).toHaveLength(WARNING_LIMIT);
    expect(state.counters.warnings).toBe(WARNING_LIMIT + 10);
  });

  it('appends DPS history and resets it for a new encounter', () => {
    const store = useCombatStore.getState();

    for (let index = 0; index < 4; index += 1) {
      store.applyEvent({ type: 'snapshot', snapshot: makeSnapshot(index) });
    }

    let state = useCombatStore.getState();
    expect(state.dpsHistory).toHaveLength(4);
    expect(state.dpsHistory.map((point) => point.elapsedMs)).toEqual([
      1_000, 2_000, 3_000, 4_000,
    ]);
    expect(state.counters.snapshots).toBe(4);

    state.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, { encounterId: 'encounter-b' }),
    });

    state = useCombatStore.getState();
    expect(state.dpsHistory).toHaveLength(1);
    expect(state.snapshot?.encounterId).toBe('encounter-b');
  });

  it('caps the DPS history buffer', () => {
    const store = useCombatStore.getState();

    for (let index = 0; index < DPS_HISTORY_LIMIT + 20; index += 1) {
      store.applyEvent({
        type: 'snapshot',
        snapshot: makeSnapshot(index, { durationMs: (index + 1) * 1_000 }),
      });
    }

    expect(useCombatStore.getState().dpsHistory).toHaveLength(
      DPS_HISTORY_LIMIT,
    );
  });

  it('does not append duplicate or decreasing chart points', () => {
    const store = useCombatStore.getState();

    store.applyEvent({ type: 'snapshot', snapshot: makeSnapshot(2) });
    store.applyEvent({ type: 'snapshot', snapshot: makeSnapshot(2) });
    store.applyEvent({ type: 'snapshot', snapshot: makeSnapshot(1) });

    expect(useCombatStore.getState().dpsHistory).toHaveLength(1);
  });

  it('does not chart snapshots without a duration or raid DPS', () => {
    const store = useCombatStore.getState();

    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, { durationMs: undefined, raidDps: undefined }),
    });

    expect(useCombatStore.getState().dpsHistory).toHaveLength(0);
    expect(useCombatStore.getState().snapshot).not.toBeNull();
  });

  it('records party, zone, and player events', () => {
    const store = useCombatStore.getState();

    store.applyEvent({
      type: 'party',
      members: [{ id: '1', name: 'Aria Voss', job: 'DRG', inParty: true }],
      receivedAt: 1,
    });
    store.applyEvent({
      type: 'zone',
      zone: { id: 1, name: 'The Aetherial Crucible', changedAt: 2 },
    });
    store.applyEvent({
      type: 'primary-player',
      player: { name: 'Aria Voss' },
    });

    const state = useCombatStore.getState();
    expect(state.party[0]?.job).toBe('DRG');
    expect(state.zone?.name).toBe('The Aetherial Crucible');
    expect(state.primaryPlayer?.name).toBe('Aria Voss');
    expect(state.counters.partyChanges).toBe(1);
    expect(state.counters.zoneChanges).toBe(1);
    expect(state.counters.playerChanges).toBe(1);
  });

  it('holds back a roster collapse while the pull is still active, then applies it', () => {
    const store = useCombatStore.getState();
    const full = [
      { id: '1', name: 'Aria Voss', job: 'DRG' as const, inParty: true },
      { id: '2', name: 'Elowen Ash', job: 'WHM' as const, inParty: true },
    ];

    store.applyEvent({ type: 'party', members: full, receivedAt: 1 });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, { active: true }),
    });

    // Leaving the instance: roster shrinks while ACT still reports the pull active.
    store.applyEvent({ type: 'party', members: [full[0]!], receivedAt: 2 });
    expect(useCombatStore.getState().party).toHaveLength(2);

    // The pull ends (here via a new encounter in another zone): roster applies.
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(1, { active: false, encounterId: 'encounter-b' }),
    });
    expect(useCombatStore.getState().party).toHaveLength(1);
    expect(useCombatStore.getState().pendingParty).toBeNull();
  });

  it('holds back an alliance roster that keeps out-of-party members after leaving', () => {
    const store = useCombatStore.getState();
    const alliance = [
      { id: '3', name: 'Cass Vey', job: 'SAM' as const, inParty: false },
      { id: '4', name: 'Dorn Hale', job: 'SCH' as const, inParty: false },
    ];
    const full = [
      { id: '1', name: 'Aria Voss', job: 'DRG' as const, inParty: true },
      { id: '2', name: 'Elowen Ash', job: 'WHM' as const, inParty: true },
      ...alliance,
    ];

    const combatants = [{ id: '1', name: 'Aria Voss', damage: 1_000 }];

    store.applyEvent({ type: 'party', members: full, receivedAt: 1 });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, { active: true, combatants }),
    });

    // Solo again, but OverlayPlugin still lists the alliance as inParty: false.
    store.applyEvent({
      type: 'party',
      members: [full[0]!, ...alliance],
      receivedAt: 2,
    });
    expect(useCombatStore.getState().party).toEqual(full);

    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(1, { active: false, combatants }),
    });
    expect(useCombatStore.getState().lastCompletedPull?.party).toEqual(full);
  });

  it('does not pair a newly loaded party with the previous pull archive', () => {
    const store = useCombatStore.getState();
    const oldParty = [
      { id: '1', name: 'Aria Voss', job: 'DRG' as const, inParty: true },
      { id: '2', name: 'Elowen Ash', job: 'WHM' as const, inParty: true },
    ];
    const newParty = [
      { id: '9', name: 'New Person', job: 'BLM' as const, inParty: true },
      { id: '10', name: 'Other Person', job: 'PLD' as const, inParty: true },
    ];

    store.applyEvent({ type: 'party', members: oldParty, receivedAt: 1 });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, { active: true }),
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(1, { active: false }),
    });

    // New instance: new roster arrives while ACT still reports old, inactive data.
    store.applyEvent({ type: 'party', members: newParty, receivedAt: 2 });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(2, { active: false }),
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(3, { active: false, encounterId: 'encounter-b' }),
    });

    expect(
      useCombatStore.getState().lastCompletedPull?.party.map((m) => m.name),
    ).toEqual(['Aria Voss', 'Elowen Ash']);
  });

  it('resets all session data', () => {
    const store = useCombatStore.getState();
    store.setSource('simulation');
    store.applyEvent({ type: 'snapshot', snapshot: makeSnapshot(0) });
    store.resetSession();

    const state = useCombatStore.getState();
    expect(state.source).toBeNull();
    expect(state.snapshot).toBeNull();
    expect(state.dpsHistory).toEqual([]);
    expect(state.counters.snapshots).toBe(0);
  });

  it('archives completed pulls and records personal chart values', () => {
    const store = useCombatStore.getState();
    store.applyEvent({
      type: 'primary-player',
      player: { name: 'Aria Voss' },
    });

    const combatants = [
      {
        id: 'Aria Voss',
        name: 'Aria Voss',
        job: 'DRG' as const,
        dps: 14_200,
        damage: 14_200,
      },
    ];

    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, {
        encounterId: 'pull-a',
        title: 'The Gilded Crucible',
        active: true,
        combatants,
      }),
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(1, {
        encounterId: 'pull-a',
        title: 'The Gilded Crucible',
        active: true,
        combatants,
      }),
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(2, {
        encounterId: 'pull-a',
        title: 'The Gilded Crucible',
        active: false,
        combatants,
      }),
    });

    let state = useCombatStore.getState();
    expect(state.dpsHistory).toHaveLength(3);
    expect(state.dpsHistory[2]?.personalDps).toBe(14_200);
    expect(state.dpsHistory[2]?.raidDps).toBe(10_002);
    expect(state.pastPulls).toHaveLength(1);

    const archived = state.pastPulls[0];
    expect(archived?.encounterId).toBe('pull-a');
    expect(archived?.title).toBe('The Gilded Crucible');
    expect(archived?.durationMs).toBe(3_000);
    expect(archived?.points).toHaveLength(3);
    expect(archived?.points[2]?.personalDps).toBe(14_200);

    // A new encounter archives nothing twice and starts a fresh chart.
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, {
        encounterId: 'pull-b',
        title: 'The Gilded Crucible',
        active: true,
        combatants,
      }),
    });

    state = useCombatStore.getState();
    expect(state.pastPulls).toHaveLength(1);
    expect(state.pastPulls[0]?.encounterId).toBe('pull-a');
    expect(state.dpsHistory).toHaveLength(1);
  });

  it('keeps member values only on the latest archived pull', () => {
    const memberPoint = (elapsedMs: number) => ({
      elapsedMs,
      raidDps: 10_000,
      personalDps: 5_000,
      members: [{ name: 'Aria Voss', dps: 5_000 }],
      receivedAt: elapsedMs,
    });
    useCombatStore.setState({
      pastPulls: [
        {
          encounterId: 'pull-a',
          durationMs: 5_000,
          completedAt: 1,
          points: [memberPoint(1_000), memberPoint(5_000)],
        },
      ],
    });

    const store = useCombatStore.getState();
    const combatants = [
      { id: 'Aria Voss', name: 'Aria Voss', job: 'DRG' as const, dps: 5_000 },
    ];
    for (let index = 0; index < 4; index += 1) {
      store.applyEvent({
        type: 'snapshot',
        snapshot: makeSnapshot(index, {
          encounterId: 'pull-b',
          active: index < 3,
          combatants,
        }),
      });
    }

    const [older, latest] = useCombatStore.getState().pastPulls;
    expect(older?.encounterId).toBe('pull-a');
    expect(older?.points.every((point) => point.members === undefined)).toBe(true);
    expect(older?.points[1]?.personalDps).toBe(5_000);
    expect(latest?.encounterId).toBe('pull-b');
    expect(latest?.points.some((point) => point.members !== undefined)).toBe(true);
  });

  it('toggles diagnostic log capture without resetting it on session reset', () => {
    expect(useCombatStore.getState().logCaptureEnabled).toBe(false);
    useCombatStore.getState().setLogCaptureEnabled(true);
    useCombatStore.getState().resetSession();
    expect(useCombatStore.getState().logCaptureEnabled).toBe(true);
    useCombatStore.getState().setLogCaptureEnabled(false);
    expect(useCombatStore.getState().logCaptureEnabled).toBe(false);
  });

  it('bounds the retained pull history', () => {
    const store = useCombatStore.getState();

    for (let index = 0; index < PULL_HISTORY_LIMIT + 4; index += 1) {
      const encounterId = `pull-${index}`;
      store.applyEvent({
        type: 'snapshot',
        snapshot: makeSnapshot(0, {
          encounterId,
          title: 'The Gilded Crucible',
          active: true,
        }),
      });
      store.applyEvent({
        type: 'snapshot',
        snapshot: makeSnapshot(1, {
          encounterId,
          title: 'The Gilded Crucible',
          active: false,
          durationMs: 3_000,
        }),
      });
    }

    expect(useCombatStore.getState().pastPulls).toHaveLength(
      PULL_HISTORY_LIMIT,
    );
  });

  it('does not re-add a cleared completed pull when the next pull starts', () => {
    const store = useCombatStore.getState();

    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, {
        encounterId: 'pull-a',
        active: true,
        durationMs: 2_000,
        title: 'The Gilded Crucible',
      }),
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(1, {
        encounterId: 'pull-a',
        active: false,
        durationMs: 3_000,
        title: 'The Gilded Crucible',
      }),
    });
    expect(useCombatStore.getState().pastPulls).toHaveLength(1);

    store.clearPullHistory();
    expect(useCombatStore.getState().pastPulls).toEqual([]);

    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, {
        encounterId: 'pull-b',
        active: true,
        durationMs: 1_000,
        title: 'The Gilded Crucible',
      }),
    });

    expect(useCombatStore.getState().pastPulls).toEqual([]);
  });

  it('preserves or clears pull history according to the reset mode', () => {
    const store = useCombatStore.getState();

    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, { encounterId: 'pull-a', active: true }),
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(1, {
        encounterId: 'pull-a',
        active: false,
        durationMs: 3_000,
      }),
    });
    expect(useCombatStore.getState().pastPulls).toHaveLength(1);

    store.resetSession({ preserveHistory: true });
    expect(useCombatStore.getState().pastPulls).toHaveLength(1);
    expect(useCombatStore.getState().snapshot).toBeNull();
    expect(useCombatStore.getState().dpsHistory).toEqual([]);

    store.clearPullHistory();
    expect(useCombatStore.getState().pastPulls).toEqual([]);

    // The pull that was just cleared must not be re-added when the next pull
    // starts, or the clear button would appear ineffective.
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, {
        encounterId: 'pull-b',
        active: true,
        title: 'The Gilded Crucible',
      }),
    });
    expect(useCombatStore.getState().pastPulls).toEqual([]);
  });

  it('retains full party stats after ACT clears the encounter', () => {
    const store = useCombatStore.getState();
    const combatants = [
      {
        id: 'Aria Voss',
        name: 'Aria Voss',
        job: 'DRG' as const,
        dps: 14_200,
        damage: 852_000,
        damagePercent: 60,
      },
      {
        id: 'Elowen Ash',
        name: 'Elowen Ash',
        job: 'WHM' as const,
        dps: 9_400,
        damage: 564_000,
        damagePercent: 40,
      },
    ];
    const party = [
      { id: '1', name: 'Aria Voss', job: 'DRG' as const, inParty: true },
      { id: '2', name: 'Elowen Ash', job: 'WHM' as const, inParty: true },
    ];

    store.applyEvent({ type: 'party', members: party, receivedAt: 1 });
    store.applyEvent({
      type: 'primary-player',
      player: { name: 'Aria Voss' },
    });

    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, {
        encounterId: 'pull-a',
        title: 'The Gilded Crucible',
        active: true,
        durationMs: 1_000,
        combatants,
      }),
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(1, {
        encounterId: 'pull-a',
        title: 'The Gilded Crucible',
        active: true,
        durationMs: 2_000,
        combatants,
      }),
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(2, {
        encounterId: 'pull-a',
        title: 'The Gilded Crucible',
        active: false,
        durationMs: 3_000,
        combatants,
      }),
    });

    let state = useCombatStore.getState();
    expect(state.lastCompletedPull?.snapshot.encounterId).toBe('pull-a');
    expect(state.lastCompletedPull?.snapshot.active).toBe(false);
    expect(state.lastCompletedPull?.snapshot.combatants).toHaveLength(2);
    expect(state.lastCompletedPull?.party).toHaveLength(2);

    // ACT clears the roster and immediately emits a fresh empty encounter.
    store.applyEvent({
      type: 'party',
      members: [{ id: '1', name: 'Aria Voss', job: 'DRG', inParty: true }],
      receivedAt: 4,
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, {
        encounterId: 'pull-b',
        title: undefined,
        active: false,
        durationMs: 0,
        totalDamage: 0,
        raidDps: undefined,
        combatants: [],
      }),
    });

    state = useCombatStore.getState();
    expect(state.lastCompletedPull?.snapshot.encounterId).toBe('pull-a');
    expect(state.lastCompletedPull?.snapshot.combatants).toHaveLength(2);
    expect(state.lastCompletedPull?.party.map((member) => member.name)).toEqual([
      'Aria Voss',
      'Elowen Ash',
    ]);

    store.resetSession({ preserveHistory: true });
    expect(useCombatStore.getState().lastCompletedPull).not.toBeNull();

    // The next active pull replaces the archived result immediately.
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, {
        encounterId: 'pull-c',
        title: 'The Gilded Crucible',
        active: true,
        durationMs: 1_000,
        combatants,
      }),
    });
    expect(useCombatStore.getState().lastCompletedPull).toBeNull();
  });

  it('archives the previous pull when the next one starts without an inactive snapshot', () => {
    const store = useCombatStore.getState();
    const combatants = [
      { id: 'A', name: 'Aria Voss', job: 'DRG' as const, dps: 10_000 },
    ];
    store.applyEvent({
      type: 'party',
      members: [{ id: '1', name: 'Aria Voss', job: 'DRG', inParty: true }],
      receivedAt: 1,
    });

    const pulls: Array<[number, number, number]> = [
      [0, 30_000, 2_000_000],
      [1, 31_000, 2_100_000],
    ];
    for (const [index, durationMs, totalDamage] of pulls) {
      store.applyEvent({
        type: 'snapshot',
        snapshot: makeSnapshot(index, {
          encounterId: 'pull-a',
          title: 'The Same Boss',
          active: true,
          durationMs,
          totalDamage,
          combatants,
        }),
      });
    }

    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(2, {
        encounterId: 'pull-b',
        title: 'The Same Boss',
        active: true,
        durationMs: 1_000,
        totalDamage: 1_000,
        combatants,
      }),
    });

    const state = useCombatStore.getState();
    expect(state.pastPulls).toHaveLength(1);
    expect(state.pastPulls[0]?.encounterId).toBe('pull-a');
    expect(state.pastPulls[0]?.durationMs).toBeGreaterThanOrEqual(31_000);
    expect(state.dpsHistory).toHaveLength(1);
    expect(state.lastCompletedPull).toBeNull();
  });

  it('clears the archived pull when a different character logs in', () => {
    const store = useCombatStore.getState();
    const combatant = {
      id: 'Aria Voss',
      name: 'Aria Voss',
      job: 'DRG' as const,
      dps: 14_200,
    };

    store.applyEvent({
      type: 'primary-player',
      player: { name: 'Aria Voss' },
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, {
        encounterId: 'pull-a',
        active: true,
        durationMs: 1_000,
        combatants: [combatant],
      }),
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(1, {
        encounterId: 'pull-a',
        active: false,
        durationMs: 2_000,
        combatants: [combatant],
      }),
    });
    expect(useCombatStore.getState().lastCompletedPull).not.toBeNull();

    store.applyEvent({
      type: 'primary-player',
      player: { name: 'Someone Else' },
    });
    expect(useCombatStore.getState().lastCompletedPull).toBeNull();
  });

  it('does not replace a full archive with a one-player final snapshot', () => {
    const store = useCombatStore.getState();
    const fullParty = [
      { id: '1', name: 'Aria Voss', job: 'DRG' as const, dps: 14_200 },
      { id: '2', name: 'Elowen Ash', job: 'WHM' as const, dps: 9_400 },
    ];

    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, {
        encounterId: 'pull-a',
        title: 'The Gilded Crucible',
        active: true,
        durationMs: 1_000,
        combatants: fullParty,
      }),
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(1, {
        encounterId: 'pull-a',
        title: 'The Gilded Crucible',
        active: false,
        durationMs: 2_000,
        combatants: [
          { id: 'Aria Voss', name: 'Aria Voss', job: 'DRG', dps: 14_200 },
        ],
      }),
    });

    const archived = useCombatStore.getState().lastCompletedPull;
    expect(archived?.snapshot.combatants).toHaveLength(2);
    expect(archived?.party).toEqual([]);
  });

  it('keeps the completed pull party when instancing sends a new larger roster', () => {
    const store = useCombatStore.getState();
    const oldCombatants = [
      { id: 'Aria Voss', name: 'Aria Voss', job: 'DRG' as const, dps: 14_200 },
      { id: 'Elowen Ash', name: 'Elowen Ash', job: 'WHM' as const, dps: 9_400 },
    ];

    store.applyEvent({
      type: 'party',
      members: [
        { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
        { id: '2', name: 'Elowen Ash', job: 'WHM', inParty: true },
      ],
      receivedAt: 1,
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, {
        encounterId: 'pull-a',
        title: 'The Gilded Crucible',
        active: true,
        durationMs: 2_000,
        combatants: oldCombatants,
      }),
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(1, {
        encounterId: 'pull-a',
        title: 'The Gilded Crucible',
        active: false,
        durationMs: 3_000,
        combatants: oldCombatants,
      }),
    });

    expect(
      useCombatStore.getState().lastCompletedPull?.party.map((m) => m.name),
    ).toEqual(['Aria Voss', 'Elowen Ash']);

    // Instance in: a fresh roster arrives, followed by an inactive snapshot for
    // the next encounter (no combat has started yet).
    store.applyEvent({
      type: 'party',
      members: [
        { id: '1', name: 'Aria Voss', job: 'DRG', inParty: true },
        { id: '3', name: 'Bryn Teague', job: 'GNB', inParty: true },
        { id: '4', name: 'Cael Indalo', job: 'RDM', inParty: true },
        { id: '5', name: 'Dara Sol', job: 'SCH', inParty: true },
      ],
      receivedAt: 4,
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(2, {
        encounterId: 'pull-b',
        active: false,
        durationMs: 0,
        totalDamage: 0,
        raidDps: undefined,
        combatants: [],
      }),
    });

    expect(
      useCombatStore.getState().lastCompletedPull?.party.map((m) => m.name),
    ).toEqual(['Aria Voss', 'Elowen Ash']);
  });
});

describe('combatStore dungeon run', () => {
  beforeEach(() => {
    useCombatStore.getState().resetSession();
  });

  function enter(id: number, contentKind?: 'dungeon' | 'raid') {
    useCombatStore.getState().applyEvent({
      type: 'zone',
      zone: { id, name: `Zone ${id}`, contentKind, changedAt: id },
    });
  }

  function runPull(encounterId: string) {
    const store = useCombatStore.getState();
    const combatants = [{ id: 'Aria', name: 'Aria', damage: 1_000 }];
    store.applyEvent({ type: 'snapshot', snapshot: makeSnapshot(0, { encounterId, active: true, combatants }) });
    store.applyEvent({ type: 'snapshot', snapshot: makeSnapshot(5, { encounterId, active: false, combatants }) });
  }

  it('collects completed pulls while in a dungeon', () => {
    enter(1036, 'dungeon');
    runPull('pull-1');
    runPull('pull-2');

    const run = useCombatStore.getState().dungeonRun;
    expect(run?.zoneName).toBe('Zone 1036');
    expect(run?.pulls.map((p) => p.snapshot.encounterId)).toEqual(['pull-1', 'pull-2']);
  });

  it('keeps a raid pull that ends after zoning into a dungeon out of the run', () => {
    const store = useCombatStore.getState();
    const combatants = [{ id: 'Aria', name: 'Aria', damage: 1_000 }];
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(0, { encounterId: 'raid', active: true, combatants }),
    });
    // ACT archives the raid encounter only after the dungeon has loaded.
    store.applyEvent({
      type: 'zone',
      zone: { id: 1036, name: 'Zone 1036', contentKind: 'dungeon', changedAt: 1_700_000_000_500 },
    });
    store.applyEvent({
      type: 'snapshot',
      snapshot: makeSnapshot(5, { encounterId: 'raid', active: false, combatants }),
    });

    expect(useCombatStore.getState().dungeonRun?.pulls).toEqual([]);
  });

  it('starts fresh in a new dungeon and stops outside dungeons', () => {
    enter(1036, 'dungeon');
    runPull('pull-1');
    enter(1037, 'dungeon');
    expect(useCombatStore.getState().dungeonRun?.pulls).toEqual([]);

    enter(1002, 'raid');
    expect(useCombatStore.getState().dungeonRun).toBeNull();
  });
});
