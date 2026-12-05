import type {
  ConnectionState,
  DataSource,
  EncounterSnapshot,
  PartyMember,
  PrimaryPlayer,
  ProtocolWarning,
  SimulationSpeed,
  SimulationState,
  ZoneInfo,
} from './combat';

/**
 * Internal, source-agnostic event model.
 *
 * OverlayPlugin's raw `LogLine` is a pipe-delimited network line. We retain the
 * original split line and raw string, and expose only fields that can be parsed
 * confidently. Line 21/22 effect pairs are decoded into `effects` for damage
 * and heals a target received; there is no per-source damage attribution.
 */
export type CombatEventType =
  | 'ability'
  | 'cast'
  | 'death'
  | 'buff'
  | 'buff-remove'
  | 'in-combat'
  | 'tick'
  | 'director'
  | 'unknown';

/** One decoded damage/heal entry from a line 21/22 effect pair or a line 24 tick. */
export interface ActionEffect {
  kind: 'damage' | 'heal' | 'instant-death';
  amount?: number;
  critical: boolean;
  directHit: boolean;
}

export interface CombatEvent {
  id: string;
  /** Epoch milliseconds parsed from the log timestamp, or receipt time if unparseable. */
  timestamp: number;
  encounterId?: string;
  sourceId?: string;
  sourceName?: string;
  targetId?: string;
  targetName?: string;
  actionId?: number;
  actionName?: string;
  eventType: CombatEventType;
  amount?: number;
  amountText?: string;
  networkType?: number;
  rawLine?: string;
  line?: readonly string[];
  summary: string;
  /** Line 260 (InCombat): ACT's and the game's combat flags. */
  inActCombat?: boolean;
  inGameCombat?: boolean;
  /** Line 260: whether ACT's combat flag changed on this line. */
  actCombatChanged?: boolean;
  /** Lines 21/22/24: decoded damage and heal effects on the target. */
  effects?: readonly ActionEffect[];
  /** Lines 21/22/24: target HP as sampled by ACT; may lag the hit. */
  targetHp?: number;
  targetMaxHp?: number;
  /** Line 26: status duration; line 20: cast time. */
  durationMs?: number;
  /** Line 33: director command, upper-case hex (e.g. `40000003` victory). */
  directorCommand?: string;
}

export type DomainEvent =
  | { type: 'snapshot'; snapshot: EncounterSnapshot }
  | { type: 'party'; members: readonly PartyMember[]; receivedAt: number }
  | { type: 'zone'; zone: ZoneInfo }
  | { type: 'primary-player'; player: PrimaryPlayer }
  | { type: 'log-line'; event: CombatEvent }
  | { type: 'connection'; connection: ConnectionState }
  | { type: 'simulation'; state: SimulationState }
  | { type: 'warning'; warning: ProtocolWarning };

export type DomainEventListener = (event: DomainEvent) => void;

export interface SimulationControls {
  pause(): void;
  resume(): void;
  restart(): void;
  setSpeed(speed: SimulationSpeed): void;
}

/**
 * The boundary every combat data source implements.
 *
 * Live OverlayPlugin and the local simulation both satisfy this interface, so
 * the session controller and UI do not know where data came from. A future
 * backend WebSocket source can implement it without touching the UI.
 */
export interface CombatSource {
  readonly kind: DataSource;
  readonly simulationControls?: SimulationControls;
  start(): Promise<void>;
  stop(): void;
  subscribe(listener: DomainEventListener): () => void;
}
