import { beforeEach, describe, expect, it } from 'vitest';
import {
  PERSISTED_PULL_LIMIT,
  PULL_HISTORY_STORAGE_KEY,
} from '@/config/app';
import type {
  DataSource,
  EncounterSnapshot,
  PullHistoryEntry,
} from '@/core/models/combat';
import { useCombatStore } from '@/store/combatStore';
import { loadPullHistory, savePullHistory } from '@/store/pullHistoryStorage';

function entry(index: number): PullHistoryEntry {
  return {
    encounterId: 'live-1',
    title: 'Agdistis',
    durationMs: 60_000,
    completedAt: 1_700_000_000_000 + index,
    points: [
      { elapsedMs: 1_000, raidDps: 10_000, receivedAt: 1 },
      {
        elapsedMs: 2_000,
        raidDps: 11_000,
        receivedAt: 2,
        members: [{ name: 'Aria Voss', job: 'DRG', dps: 14_000 }],
      },
    ],
  };
}

function snapshot(index: number, active: boolean, source: DataSource): EncounterSnapshot {
  return {
    encounterId: 'live-1',
    title: 'Agdistis',
    active,
    durationMs: (index + 1) * 1_000,
    raidDps: 10_000 + index,
    combatants: [],
    receivedAt: 1_700_000_000_000 + index * 1_000,
    source,
  };
}

/** Play a five-second pull that ends, so the store archives it. */
function playPull(source: DataSource): void {
  const store = useCombatStore.getState();
  store.setSource(source);
  for (let index = 0; index < 5; index += 1) {
    store.applyEvent({ type: 'snapshot', snapshot: snapshot(index, true, source) });
  }
  store.applyEvent({ type: 'snapshot', snapshot: snapshot(5, false, source) });
}

function saved(): unknown {
  const raw = localStorage.getItem(PULL_HISTORY_STORAGE_KEY);
  return raw ? JSON.parse(raw) : null;
}

describe('pull history storage', () => {
  beforeEach(() => {
    useCombatStore.getState().resetSession();
    localStorage.clear();
  });

  it('round-trips pulls and gives each saved pull a unique ID', () => {
    savePullHistory([entry(1), entry(2)]);

    const loaded = loadPullHistory();

    expect(loaded).toHaveLength(2);
    expect(loaded[1]?.points).toEqual(entry(2).points);
    // Both were `live-1`; a new session's `live-1` must not replace them.
    expect(new Set(loaded.map((pull) => pull.encounterId)).size).toBe(2);
    expect(loaded.some((pull) => pull.encounterId === 'live-1')).toBe(false);
  });

  it('keeps only the most recent pulls', () => {
    const many = Array.from({ length: PERSISTED_PULL_LIMIT + 5 }, (_, i) => entry(i));
    savePullHistory(many);

    const loaded = loadPullHistory();
    expect(loaded).toHaveLength(PERSISTED_PULL_LIMIT);
    expect(loaded.at(-1)?.completedAt).toBe(many.at(-1)?.completedAt);
  });

  it('ignores corrupt or malformed saved data', () => {
    localStorage.setItem(PULL_HISTORY_STORAGE_KEY, '{not json');
    expect(loadPullHistory()).toEqual([]);

    localStorage.setItem(PULL_HISTORY_STORAGE_KEY, JSON.stringify([{ title: 1 }]));
    expect(loadPullHistory()).toEqual([]);
  });

  it('removes the saved copy when the history is empty', () => {
    savePullHistory([entry(1)]);
    savePullHistory([]);
    expect(saved()).toBeNull();
  });

  it('saves completed live pulls and restores them', () => {
    playPull('live');
    expect(saved()).toHaveLength(1);

    useCombatStore.getState().resetSession();
    useCombatStore.getState().restorePullHistory();
    expect(useCombatStore.getState().pastPulls).toHaveLength(1);
  });

  it('never saves simulated pulls', () => {
    playPull('simulation');
    expect(useCombatStore.getState().pastPulls).toHaveLength(1);
    expect(saved()).toBeNull();
  });

  it('clearing live history removes the saved copy', () => {
    playPull('live');
    useCombatStore.getState().clearPullHistory();
    expect(saved()).toBeNull();
  });
});
