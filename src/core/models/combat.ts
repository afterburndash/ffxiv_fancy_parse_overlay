import type { ZoneContentKind } from '@/core/combat/zoneContent';
import type { Job } from './jobs';

/**
 * Domain models are deliberately independent of OverlayPlugin and React.
 * The live adapter normalizes ACT payloads into these types; the simulation
 * engine produces the same types. A future backend can persist them unchanged.
 */

export type DataSource = 'live' | 'simulation';

export interface CombatantSnapshot {
  /** ACT does not expose actor IDs in CombatData, so the combatant name is the stable key. */
  id: string;
  name: string;
  job?: Job;
  jobId?: number;
  /** Encounter DPS (`encdps` in ACT), not the shorter active-time DPS. */
  dps?: number;
  /** Encounter HPS (`enchps` in ACT). */
  hps?: number;
  damage?: number;
  healing?: number;
  damageTaken?: number;
  deaths?: number;
  damagePercent?: number;
  healingPercent?: number;
  /** ACT export: `crithit%`. */
  critRate?: number;
  /** ACT export: `DirectHitPct`. */
  directHitRate?: number;
  /** ACT export: `CritDirectHitPct` (the "!!!" stat). */
  critDirectHitRate?: number;
  /** Ability name extracted from ACT's `maxhit` export. */
  maxHitName?: string;
  /** Damage amount from `MAXHIT` (or the trailing value in `maxhit`). */
  maxHitAmount?: number;
  /** ACT `Last10DPS` / `Last30DPS` / `Last60DPS`: DPS over the trailing window. */
  last10Dps?: number;
  last30Dps?: number;
  last60Dps?: number;
}

export interface EncounterSnapshot {
  /** Stable for the lifetime of one ACT encounter / simulated pull. */
  encounterId: string;
  title?: string;
  zoneName?: string;
  /** Elapsed encounter duration, when the source provides it. */
  durationMs?: number;
  /** `isActive` from ACT. Undefined means the source did not provide combat status. */
  active?: boolean;
  totalDamage?: number;
  totalHealing?: number;
  raidDps?: number;
  raidHps?: number;
  /** Encounter-level ACT `Last10DPS` / `Last30DPS` / `Last60DPS`. */
  last10Dps?: number;
  last30Dps?: number;
  last60Dps?: number;
  deaths?: number;
  combatants: readonly CombatantSnapshot[];
  receivedAt: number;
  source: DataSource;
  /**
   * Latest raw source payload, retained for diagnostics and future processing.
   * Only the latest snapshot is retained; historical raw snapshots are not
   * buffered in this milestone.
   */
  raw?: unknown;
}

export interface PartyMember {
  id?: string;
  name: string;
  job?: Job;
  jobId?: number;
  worldId?: number;
  level?: number;
  inParty?: boolean;
  partyType?: string;
}

/** ACT reports Limit Break as a combatant, not as a party member. */
export const LIMIT_BREAK_NAME = 'Limit Break';

export function isLimitBreakName(name: string): boolean {
  return name.trim().toLocaleLowerCase('en-US') === 'limit break';
}

export interface PrimaryPlayer {
  charId?: string;
  name: string;
}

export interface ZoneInfo {
  id?: number;
  name?: string;
  /** Duty category from bundled game data; undefined for overworld or unknown zones. */
  contentKind?: ZoneContentKind;
  changedAt: number;
}

export interface DpsMemberPoint {
  name: string;
  job?: Job;
  /** Encounter DPS for this member at this snapshot. */
  dps?: number;
  /** Cumulative damage for rolling-window calculations. */
  damage?: number;
}

export interface DpsPoint {
  elapsedMs: number;
  /** Raid DPS (`encdps` / derived total rate) at this elapsed time. */
  raidDps?: number;
  /** The local player's encounter DPS at this elapsed time. */
  personalDps?: number;
  /** Cumulative encounter damage, used for rolling current-DPS calculations. */
  raidDamage?: number;
  /** Cumulative local-player damage. */
  personalDamage?: number;
  /** Per-party-member values retained for the individual member chart view. */
  members?: readonly DpsMemberPoint[];
  receivedAt: number;
}

/**
 * A completed (or interrupted) pull retained for visual comparison with the
 * current pull. Histories are kept in memory for the browser session and are
 * bounded by `PULL_HISTORY_LIMIT`.
 */
export interface PullHistoryEntry {
  encounterId: string;
  title?: string;
  zoneName?: string;
  durationMs: number;
  completedAt: number;
  points: readonly DpsPoint[];
}

/**
 * Final snapshot of the most recently completed pull, retained in memory so the
 * overlay can keep showing party statistics between pulls instead of falling
 * back to an empty ACT encounter. Replaced when the next pull starts.
 */
export interface CompletedPull {
  snapshot: EncounterSnapshot;
  party: readonly PartyMember[];
  completedAt: number;
}

export type SimulationSpeed = 1 | 2 | 4 | 8;

export type SimulationPhase = 'idle' | 'running' | 'paused' | 'complete';

export interface SimulationState {
  running: boolean;
  phase: SimulationPhase;
  elapsedMs: number;
  durationMs: number;
  speed: SimulationSpeed;
  scenarioId: string;
  /** Epoch milliseconds when the next auto-pull begins, after a completed pull. */
  nextPullAt?: number;
}

export type ConnectionStatus =
  | 'idle'
  | 'loading'
  | 'waiting'
  | 'connected'
  | 'stale'
  | 'disconnected'
  | 'unavailable'
  | 'simulation';

export type ConnectionTransport = 'cef' | 'websocket' | 'unknown' | 'simulation';

export interface ConnectionState {
  status: ConnectionStatus;
  transport: ConnectionTransport;
  message?: string;
  lastEventAt?: number;
  lastHeartbeatAt?: number;
  receivedEvents: number;
}

export interface ProtocolWarning {
  id: string;
  at: number;
  eventType: string;
  message: string;
  details?: unknown;
}

export interface EventCounters {
  snapshots: number;
  logLines: number;
  partyChanges: number;
  zoneChanges: number;
  playerChanges: number;
  warnings: number;
}
