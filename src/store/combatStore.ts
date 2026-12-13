import { create } from 'zustand';
import {
  DPS_HISTORY_LIMIT,
  LOG_BUFFER_LIMIT,
  PULL_EVENT_LIMIT,
  PULL_HISTORY_LIMIT,
  WARNING_LIMIT,
} from '@/config/app';
import { appendBounded } from '@/core/events/boundedBuffer';
import { isPullDiagnosticEvent } from '@/core/events/diagnosticFilter';
import { PullEventLog } from '@/core/events/pullEventLog';
import { buildDpsPoint } from '@/core/combat/encounterSummary';
import { addRunPull, type DungeonRun } from '@/core/combat/dungeonRun';
import type {
  CompletedPull,
  ConnectionState,
  DataSource,
  DpsPoint,
  EncounterSnapshot,
  EventCounters,
  PartyMember,
  PrimaryPlayer,
  ProtocolWarning,
  PullHistoryEntry,
  SimulationState,
  ZoneInfo,
} from '@/core/models/combat';
import type { CombatEvent, DomainEvent } from '@/core/models/events';
import { loadPullHistory, savePullHistory } from './pullHistoryStorage';

const EMPTY_CONNECTION: ConnectionState = {
  status: 'idle',
  transport: 'unknown',
  receivedEvents: 0,
};

const EMPTY_COUNTERS: EventCounters = {
  snapshots: 0,
  logLines: 0,
  partyChanges: 0,
  zoneChanges: 0,
  playerChanges: 0,
  warnings: 0,
};

interface ResetSessionOptions {
  /** Keep completed pull comparison history when reconnecting a source. */
  preserveHistory?: boolean;
}

interface CombatStoreState {
  source: DataSource | null;
  snapshot: EncounterSnapshot | null;
  party: readonly PartyMember[];
  /** Roster as of the last snapshot, used to archive the right party. */
  partyAtSnapshot: readonly PartyMember[];
  /**
   * A roster that collapsed to the local player while ACT still reported the
   * pull as active (leaving the instance). Held back so the table keeps its
   * rows, and applied once the pull is no longer active.
   */
  pendingParty: readonly PartyMember[] | null;
  primaryPlayer: PrimaryPlayer | null;
  zone: ZoneInfo | null;
  connection: ConnectionState;
  simulation: SimulationState | null;
  logEvents: readonly CombatEvent[];
  warnings: readonly ProtocolWarning[];
  dpsHistory: readonly DpsPoint[];
  pastPulls: readonly PullHistoryEntry[];
  /** Final party/stat snapshot retained between pulls. */
  lastCompletedPull: CompletedPull | null;
  /** Pulls completed during the current dungeon visit; null outside dungeons. */
  dungeonRun: DungeonRun | null;
  /** Completed pull the user explicitly cleared; prevents immediate re-archiving. */
  clearedEncounterId?: string;
  counters: EventCounters;
  lastSnapshotAt?: number;
  /**
   * True while the diagnostics sheet is open. The live adapter only records
   * diagnostic log lines while this is set. Session state, not persisted.
   */
  logCaptureEnabled: boolean;

  setSource(source: DataSource | null): void;
  setLogCaptureEnabled(enabled: boolean): void;
  applyEvent(event: DomainEvent): void;
  clearWarnings(): void;
  clearPullHistory(): void;
  /** Load saved live pulls into the comparison history. */
  restorePullHistory(): void;
  resetSession(options?: ResetSessionOptions): void;
}

function initialState(): Pick<
  CombatStoreState,
  | 'source'
  | 'snapshot'
  | 'party'
  | 'partyAtSnapshot'
  | 'pendingParty'
  | 'primaryPlayer'
  | 'zone'
  | 'connection'
  | 'simulation'
  | 'logEvents'
  | 'warnings'
  | 'dpsHistory'
  | 'pastPulls'
  | 'lastCompletedPull'
  | 'dungeonRun'
  | 'clearedEncounterId'
  | 'counters'
  | 'lastSnapshotAt'
> {
  return {
    source: null,
    snapshot: null,
    party: [],
    partyAtSnapshot: [],
    pendingParty: null,
    primaryPlayer: null,
    zone: null,
    connection: EMPTY_CONNECTION,
    simulation: null,
    logEvents: [],
    warnings: [],
    dpsHistory: [],
    pastPulls: [],
    lastCompletedPull: null,
    dungeonRun: null,
    clearedEncounterId: undefined,
    counters: EMPTY_COUNTERS,
    lastSnapshotAt: undefined,
  };
}

/**
 * Turn the current chart series into a retained pull. Very short pulls and
 * pulls without at least two data points are ignored so the comparison chart
 * does not fill with noise.
 */
function createPullHistoryEntry(
  snapshot: EncounterSnapshot,
  points: readonly DpsPoint[],
): PullHistoryEntry | undefined {
  const usable = points.filter(
    (point) => point.raidDps !== undefined || point.personalDps !== undefined,
  );
  const lastPoint = usable.at(-1);

  if (usable.length < 2 || !lastPoint) return undefined;

  const durationMs = Math.max(
    lastPoint.elapsedMs,
    snapshot.durationMs ?? 0,
  );
  if (durationMs < 3_000) return undefined;

  return {
    encounterId: snapshot.encounterId,
    title: snapshot.title,
    zoneName: snapshot.zoneName,
    durationMs,
    completedAt: snapshot.receivedAt,
    points: usable,
  };
}

/**
 * Drop per-member values from an archived pull. Prior pulls are drawn only as
 * raid/personal lines; members are needed only for the latest pull, which the
 * trend shows in full (member view included) while the next pull starts.
 */
function stripMembers(entry: PullHistoryEntry): PullHistoryEntry {
  if (!entry.points.some((point) => point.members !== undefined)) return entry;

  return {
    ...entry,
    points: entry.points.map(({ members: _members, ...point }) => point),
  };
}

function appendPullHistory(
  entries: readonly PullHistoryEntry[],
  entry: PullHistoryEntry,
): PullHistoryEntry[] {
  // A pull can be archived once when ACT reports combat ended and again when a
  // new encounter ID appears. Replace rather than duplicate it.
  const withoutDuplicate = entries.filter(
    (candidate) => candidate.encounterId !== entry.encounterId,
  );

  return [...withoutDuplicate.map(stripMembers), entry].slice(
    -PULL_HISTORY_LIMIT,
  );
}

/**
 * Members actually in the local party. OverlayPlugin keeps alliance members in
 * `PartyChanged` with `inParty: false`, so the raw length stays high after
 * an alliance raid's party has already collapsed to the local player.
 */
function inPartyCount(members: readonly PartyMember[]): number {
  return members.filter((member) => member.inParty !== false).length;
}

/**
 * Build the final display snapshot for a completed pull.
 *
 * ACT sometimes sends a last `CombatData` with only the local player, or an
 * empty encounter after the fight. In that case the previous active snapshot
 * still contains the full party statistics and is the better archive.
 */
function createCompletedPull(
  previous: EncounterSnapshot,
  ended: EncounterSnapshot,
  party: readonly PartyMember[],
  completedAt: number,
): CompletedPull | undefined {
  const endedCount = ended.combatants.length;
  const previousCount = previous.combatants.length;

  const finalSnapshot: EncounterSnapshot | undefined =
    endedCount > 0 && endedCount >= previousCount
      ? ended
      : previousCount > 0
        ? {
            ...previous,
            active: false,
            durationMs: ended.durationMs ?? previous.durationMs,
            title: ended.title ?? previous.title,
            zoneName: ended.zoneName ?? previous.zoneName,
            receivedAt: ended.receivedAt,
          }
        : undefined;

  if (!finalSnapshot) return undefined;

  return {
    snapshot:
      finalSnapshot.active === false
        ? finalSnapshot
        : { ...finalSnapshot, active: false },
    // If the roster has already been reduced to the local player, leave it
    // empty so the view model can fall back to the archived combatants instead
    // of rendering a one-person party.
    party: inPartyCount(party) > 1 ? [...party] : [],
    completedAt,
  };
}

/**
 * Archive the encounter that was current before a new encounter ID arrived.
 *
 * On an encounter change the incoming snapshot belongs to the *next* pull, so
 * it must not be treated as the final state of the previous one. This matters
 * for back-to-back pulls where ACT never reports an inactive snapshot and both
 * fights have the same title.
 */
function archiveEncounterChange(
  previous: EncounterSnapshot,
  party: readonly PartyMember[],
  completedAt: number,
): CompletedPull | undefined {
  if (
    previous.combatants.length === 0 &&
    previous.totalDamage === undefined &&
    previous.durationMs === undefined
  ) {
    return undefined;
  }

  return {
    snapshot: { ...previous, active: false },
    party: inPartyCount(party) > 1 ? [...party] : [],
    completedAt,
  };
}

function applyCompletedPull(
  current: CompletedPull | null,
  next: CompletedPull,
): CompletedPull {
  if (!current) return next;

  if (current.snapshot.encounterId === next.snapshot.encounterId) {
    // A later empty snapshot for the same encounter must not replace a full
    // archive. Keep the richest roster if ACT has already cleared the party.
    if (
      next.snapshot.combatants.length < current.snapshot.combatants.length
    ) {
      return current;
    }

    return {
      ...next,
      party:
        inPartyCount(next.party) >= inPartyCount(current.party)
          ? next.party
          : current.party,
    };
  }

  return next;
}

/**
 * Diagnostic events for the current and previous pull. Kept outside Zustand
 * state so raid-rate log lines are not copied per append; readers poll
 * `revision` (see `usePullReview`).
 */
export const pullEventLog = new PullEventLog(PULL_EVENT_LIMIT);

function recordPullEvent(
  event: DomainEvent,
  previousSnapshot: EncounterSnapshot | null,
): void {
  if (event.type === 'snapshot') {
    const { snapshot } = event;
    const newPullStarting =
      snapshot.active === true &&
      (previousSnapshot === null ||
        previousSnapshot.active !== true ||
        previousSnapshot.encounterId !== snapshot.encounterId);
    if (newPullStarting) {
      pullEventLog.startPull(snapshot.receivedAt - (snapshot.durationMs ?? 0));
    }
    return;
  }

  if (event.type !== 'log-line') return;

  const line = event.event;
  if (
    line.eventType === 'in-combat' &&
    line.inActCombat === true &&
    line.actCombatChanged === true
  ) {
    pullEventLog.startPull(line.timestamp);
  }
  if (isPullDiagnosticEvent(line)) pullEventLog.push(line);
}

export const useCombatStore = create<CombatStoreState>()((set, get) => ({
  ...initialState(),
  logCaptureEnabled: false,

  setSource: (source) => set({ source }),

  setLogCaptureEnabled: (logCaptureEnabled) => set({ logCaptureEnabled }),

  applyEvent: (event) => {
    recordPullEvent(event, get().snapshot);
    set((state) => {
      switch (event.type) {
        case 'snapshot': {
          const previous = state.snapshot;
          const encounterChanged =
            previous !== null &&
            previous.encounterId !== event.snapshot.encounterId;

          let dpsHistory = encounterChanged ? [] : state.dpsHistory;
          let pastPulls = state.pastPulls;
          let lastCompletedPull = state.lastCompletedPull;

          if (encounterChanged && previous) {
            const archived = createPullHistoryEntry(previous, state.dpsHistory);
            if (archived && archived.encounterId !== state.clearedEncounterId) {
              pastPulls = appendPullHistory(pastPulls, archived);
            }

            const completed = archiveEncounterChange(
              previous,
              state.partyAtSnapshot,
              event.snapshot.receivedAt,
            );
            if (completed) {
              lastCompletedPull = applyCompletedPull(
                lastCompletedPull,
                completed,
              );
            }
          }

          const point = buildDpsPoint(
            event.snapshot,
            state.primaryPlayer?.name,
          );
          const previousPoint = dpsHistory.at(-1);

          if (
            point &&
            (!previousPoint || point.elapsedMs > previousPoint.elapsedMs)
          ) {
            dpsHistory = appendBounded(dpsHistory, point, DPS_HISTORY_LIMIT);
          }

          const combatEnded =
            !encounterChanged &&
            previous?.active === true &&
            event.snapshot.active === false;

          if (combatEnded && previous) {
            const archived = createPullHistoryEntry(
              event.snapshot,
              dpsHistory,
            );
            if (archived && archived.encounterId !== state.clearedEncounterId) {
              pastPulls = appendPullHistory(pastPulls, archived);
            }

            const completed = createCompletedPull(
              previous,
              event.snapshot,
              state.partyAtSnapshot,
              event.snapshot.receivedAt,
            );
            if (completed) {
              lastCompletedPull = applyCompletedPull(
                lastCompletedPull,
                completed,
              );
            }
          }

          const dungeonRun =
            state.dungeonRun &&
            lastCompletedPull &&
            lastCompletedPull !== state.lastCompletedPull
              ? addRunPull(state.dungeonRun, lastCompletedPull)
              : state.dungeonRun;

          // Once a new active pull starts, stop showing the archived result.
          const newPullStarting =
            event.snapshot.active === true &&
            (previous === null || previous.active !== true || encounterChanged);
          if (newPullStarting) {
            lastCompletedPull = null;
          }

          // Apply a held-back roster collapse once the pull is no longer active.
          const releaseParty =
            state.pendingParty !== null && event.snapshot.active !== true;
          const party = releaseParty
            ? (state.pendingParty ?? state.party)
            : state.party;

          return {
            snapshot: event.snapshot,
            party,
            pendingParty: releaseParty ? null : state.pendingParty,
            // Only an active pull defines the roster to archive. Inactive snapshots
            // (the tail of the last pull, or leftovers in a new zone) must not
            // pair the old combatants with a newly loaded party.
            partyAtSnapshot:
              event.snapshot.active === true ? party : state.partyAtSnapshot,
            dpsHistory,
            pastPulls,
            lastCompletedPull,
            dungeonRun,
            lastSnapshotAt: event.snapshot.receivedAt,
            counters: {
              ...state.counters,
              snapshots: state.counters.snapshots + 1,
            },
          };
        }

        case 'party': {
          // Leaving an instance collapses the roster to the local player a few
          // seconds before ACT ends the pull. Applying it immediately would
          // cut the table down to one row while the pull is still displayed.
          const collapsesMidPull =
            inPartyCount(event.members) <= 1 &&
            inPartyCount(state.party) >= 2 &&
            state.snapshot?.active === true;
          if (collapsesMidPull) {
            return {
              pendingParty: event.members,
              counters: {
                ...state.counters,
                partyChanges: state.counters.partyChanges + 1,
              },
            };
          }
          return {
            party: event.members,
            pendingParty: null,
            counters: {
              ...state.counters,
              partyChanges: state.counters.partyChanges + 1,
            },
          };
        }

        case 'zone':
          return {
            zone: event.zone,
            // Same zone again (e.g. a repeated ChangeZone) keeps the run going.
            dungeonRun:
              event.zone.contentKind !== 'dungeon'
                ? null
                : state.dungeonRun && state.zone?.id === event.zone.id
                  ? state.dungeonRun
                  : {
                      startedAt: event.zone.changedAt,
                      zoneName: event.zone.name,
                      pulls: [],
                    },
            counters: {
              ...state.counters,
              zoneChanges: state.counters.zoneChanges + 1,
            },
          };

        case 'primary-player':
          return {
            primaryPlayer: event.player,
            // Do not carry another character's completed pull into a new login.
            lastCompletedPull:
              state.primaryPlayer !== null &&
              state.primaryPlayer.name !== event.player.name
                ? null
                : state.lastCompletedPull,
            counters: {
              ...state.counters,
              playerChanges: state.counters.playerChanges + 1,
            },
          };

        case 'log-line':
          return {
            logEvents: appendBounded(
              state.logEvents,
              event.event,
              LOG_BUFFER_LIMIT,
            ),
            counters: {
              ...state.counters,
              logLines: state.counters.logLines + 1,
            },
          };

        case 'connection':
          return { connection: event.connection };

        case 'simulation':
          return { simulation: event.state };

        case 'warning':
          return {
            warnings: appendBounded(
              state.warnings,
              event.warning,
              WARNING_LIMIT,
            ),
            counters: {
              ...state.counters,
              warnings: state.counters.warnings + 1,
            },
          };
      }
    });
  },

  clearWarnings: () => set({ warnings: [] }),

  clearPullHistory: () =>
    set((state) => ({
      pastPulls: [],
      // If the current pull already ended, do not immediately re-add it when
      // the next encounter starts. Clearing during an active pull still allows
      // that pull to be archived on completion.
      clearedEncounterId:
        state.snapshot?.active === false
          ? state.snapshot.encounterId
          : undefined,
    })),

  restorePullHistory: () => set({ pastPulls: loadPullHistory() }),

  resetSession: (options) => {
    if (!options?.preserveHistory) pullEventLog.clear();
    set((state) => ({
      ...initialState(),
      pastPulls: options?.preserveHistory ? state.pastPulls : [],
      lastCompletedPull: options?.preserveHistory
        ? state.lastCompletedPull
        : null,
      dungeonRun: options?.preserveHistory ? state.dungeonRun : null,
    }));
  },
}));

// Persist live pull history only; simulated pulls are never saved. Clearing it
// while live removes the saved copy too.
useCombatStore.subscribe((state, previous) => {
  if (state.pastPulls !== previous.pastPulls && state.source === 'live') {
    savePullHistory(state.pastPulls);
  }
});
