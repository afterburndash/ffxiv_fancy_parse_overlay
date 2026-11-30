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
 * confidently. Damage amounts inside line 21/22 are action-effect pairs, not a
 * single number, so they are intentionally not decoded in this milestone.
 */
export type CombatEventType =
  | 'ability'
  | 'cast'
  | 'death'
  | 'buff'
  | 'buff-remove'
  | 'in-combat'
  | 'unknown';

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
