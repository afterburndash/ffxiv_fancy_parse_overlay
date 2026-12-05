import type {
  ConnectionState,
  ConnectionStatus,
  ConnectionTransport,
  EncounterSnapshot,
  ZoneInfo,
} from '@/core/models/combat';
import type {
  CombatSource,
  DomainEvent,
  DomainEventListener,
} from '@/core/models/events';
import {
  isPullDiagnosticEvent,
  PULL_DIAGNOSTIC_LINE_TYPES,
} from '@/core/events/diagnosticFilter';
import { createId } from '@/lib/id';
import { loadOverlayPluginCommon } from './commonLoader';
import {
  HEARTBEAT_DISCONNECTED_AFTER_FAILURES,
  HEARTBEAT_INTERVAL_MS,
  HEARTBEAT_STALE_AFTER_FAILURES,
  HEARTBEAT_TIMEOUT_MS,
  RESUBSCRIBE_AFTER_SILENCE_MS,
  WARNING_RATE_LIMIT_MS,
} from './config';
import {
  detectOverlayEnvironment,
  hasOverlayPluginApi,
  OVERLAY_EVENT_NAMES,
  type OverlayEventName,
} from './events';
import { isWipeDirectorCommand, shouldStartNewEncounter } from './encounterIdentity';
import {
  normalizeChangeZone,
  normalizeCombatData,
  normalizeLogLinePayload,
  normalizePartyChanged,
  normalizePrimaryPlayer,
} from './normalize';
import {
  changePrimaryPlayerSchema,
  changeZoneSchema,
  combatDataSchema,
  logLineSchema,
  partyChangedSchema,
} from './schemas';
import type { ZodError } from 'zod';

interface OverlayApi {
  addOverlayListener: (event: string, callback: (payload: unknown) => void) => void;
  removeOverlayListener: (
    event: string,
    callback: (payload: unknown) => void,
  ) => void;
  callOverlayHandler: (message: Record<string, unknown>) => Promise<unknown>;
  startOverlayEvents: () => void;
}

interface RegisteredHandler {
  event: OverlayEventName;
  handler: (payload: unknown) => void;
}

export interface OverlayPluginAdapterOptions {
  loadCommonJs?: () => Promise<void>;
  heartbeatIntervalMs?: number;
  heartbeatTimeoutMs?: number;
  staleAfterFailures?: number;
  disconnectedAfterFailures?: number;
  now?: () => number;
  scope?: Window;
  /**
   * When this returns false, only LogLines needed for pull diagnostics and
   * encounter boundaries (see `PULL_DIAGNOSTIC_LINE_TYPES`) are parsed, and
   * only events involving a player target are emitted.
   */
  shouldCaptureLogDetails?: () => boolean;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function formatZodError(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join('.') : '<root>';
      return `${path}: ${issue.message}`;
    })
    .join('; ');
}

/** Read a LogLine's network type without validating or copying the payload. */
function logLineType(payload: unknown): string | undefined {
  if (typeof payload !== 'object' || payload === null) return undefined;
  const { line, rawLine } = payload as { line?: unknown; rawLine?: unknown };
  if (Array.isArray(line) && line.length > 0) {
    return typeof line[0] === 'string' ? line[0].trim() : undefined;
  }
  return typeof rawLine === 'string' ? rawLine.split('|', 1)[0]?.trim() : undefined;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Operation timed out after ${timeoutMs}ms.`));
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Live OverlayPlugin source.
 *
 * Responsibilities:
 * - Load the official shared library when live mode is selected.
 * - Register the five initial event listeners and call `startOverlayEvents()`.
 * - Validate and normalize raw payloads into domain events.
 * - Track transport status with a `getVersion` heartbeat.
 * - Remove listeners and timers on stop.
 *
 * OverlayPlugin's `common.js` does not expose a disconnect callback and its
 * WebSocket wrapper reconnects internally. The heartbeat is therefore the only
 * reliable way to distinguish "quiet because out of combat" from "transport is
 * gone". A successful event or heartbeat marks the source connected again.
 */
export class OverlayPluginAdapter implements CombatSource {
  readonly kind = 'live' as const;

  private readonly scope: Window;
  private readonly loadCommonJs: () => Promise<void>;
  private readonly now: () => number;
  private readonly heartbeatIntervalMs: number;
  private readonly heartbeatTimeoutMs: number;
  private readonly staleAfterFailures: number;
  private readonly disconnectedAfterFailures: number;
  private readonly shouldCaptureLogDetails: () => boolean;

  private listeners = new Set<DomainEventListener>();
  private handlers: RegisteredHandler[] = [];
  private started = false;
  private stopped = false;
  private heartbeatTimer: ReturnType<typeof setInterval> | undefined;
  private heartbeatInFlight = false;
  private heartbeatFailures = 0;
  private status: ConnectionStatus = 'idle';
  private transport: ConnectionTransport = 'unknown';
  private lastEventAt: number | undefined;
  private lastHeartbeatAt: number | undefined;
  private receivedEvents = 0;
  private currentZone: ZoneInfo | undefined;
  private previousSnapshot: EncounterSnapshot | undefined;
  private encounterCounter = 1;
  private startedAt: number | undefined;
  /** Set by a line 260 ACT-combat start; consumed by the next CombatData. */
  private actCombatStarted = false;
  /** Set by a line 33 wipe; cleared when the next encounter split happens. */
  private wipePending = false;
  private warningGates = new Map<string, { at: number; suppressed: number }>();

  constructor(options: OverlayPluginAdapterOptions = {}) {
    this.scope = options.scope ?? window;
    this.loadCommonJs =
      options.loadCommonJs ??
      (() => loadOverlayPluginCommon(undefined, { scope: this.scope }));
    this.now = options.now ?? Date.now;
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? HEARTBEAT_INTERVAL_MS;
    this.heartbeatTimeoutMs = options.heartbeatTimeoutMs ?? HEARTBEAT_TIMEOUT_MS;
    this.staleAfterFailures =
      options.staleAfterFailures ?? HEARTBEAT_STALE_AFTER_FAILURES;
    this.disconnectedAfterFailures =
      options.disconnectedAfterFailures ?? HEARTBEAT_DISCONNECTED_AFTER_FAILURES;
    this.shouldCaptureLogDetails = options.shouldCaptureLogDetails ?? (() => true);
  }

  subscribe(listener: DomainEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async start(): Promise<void> {
    if (this.started) return;

    this.started = true;
    this.stopped = false;
    this.receivedEvents = 0;
    this.lastEventAt = undefined;
    this.lastHeartbeatAt = undefined;
    this.heartbeatFailures = 0;
    this.currentZone = undefined;
    this.previousSnapshot = undefined;
    this.encounterCounter = 1;
    this.startedAt = this.now();
    this.actCombatStarted = false;
    this.wipePending = false;
    this.warningGates.clear();

    const environment = detectOverlayEnvironment(this.scope);
    this.transport = environment.transport;

    if (!environment.inOverlay) {
      this.setStatus(
        'unavailable',
        'No OverlayPlugin transport detected. Open this page inside OverlayPlugin, or append ?OVERLAY_WS=ws://127.0.0.1:10501/ws when the WebSocket server is enabled.',
      );
      return;
    }

    this.setStatus('loading', 'Loading the OverlayPlugin API…');

    try {
      if (!hasOverlayPluginApi(this.scope)) {
        await this.loadCommonJs();
      }
    } catch (error) {
      if (this.stopped) return;
      this.setStatus(
        'unavailable',
        `Could not load OverlayPlugin common.js: ${errorMessage(error)}`,
      );
      this.warn('adapter', 'OverlayPlugin common.js failed to load.', error);
      return;
    }

    if (this.stopped) return;

    const api = this.getApi();
    if (!api) {
      this.setStatus(
        'unavailable',
        'OverlayPlugin API functions are missing. Confirm OverlayPlugin is installed and the overlay URL is correct.',
      );
      return;
    }

    try {
      this.registerListeners(api);
      api.startOverlayEvents();
    } catch (error) {
      this.setStatus(
        'unavailable',
        `Could not initialize OverlayPlugin event delivery: ${errorMessage(error)}`,
      );
      this.warn('adapter', 'Failed to register OverlayPlugin listeners.', error);
      return;
    }

    this.setStatus('waiting', 'Waiting for OverlayPlugin events…');
    this.startHeartbeat();
    void this.ping();
  }

  stop(): void {
    if (!this.started && this.handlers.length === 0) return;

    this.stopped = true;
    this.started = false;
    this.clearHeartbeat();

    const api = this.getApi();
    for (const { event, handler } of this.handlers) {
      try {
        api?.removeOverlayListener(event, handler);
      } catch (error) {
        console.warn(`[OverlayPlugin] Failed to remove ${event} listener.`, error);
      }
    }

    this.handlers = [];
    this.setStatus('idle', 'OverlayPlugin source stopped.');
  }

  private getApi(): OverlayApi | undefined {
    const scope = this.scope;
    const add = scope.addOverlayListener;
    const remove = scope.removeOverlayListener;
    const call = scope.callOverlayHandler;
    const start = scope.startOverlayEvents;

    if (
      typeof add !== 'function' ||
      typeof remove !== 'function' ||
      typeof call !== 'function' ||
      typeof start !== 'function'
    ) {
      return undefined;
    }

    return {
      addOverlayListener: add.bind(scope),
      removeOverlayListener: remove.bind(scope),
      callOverlayHandler: call.bind(scope),
      startOverlayEvents: start.bind(scope),
    };
  }

  private registerListeners(api: OverlayApi): void {
    for (const eventName of OVERLAY_EVENT_NAMES) {
      const handler = (payload: unknown): void => {
        this.handleRawEvent(eventName, payload);
      };

      api.addOverlayListener(eventName, handler);
      this.handlers.push({ event: eventName, handler });
    }
  }

  private handleRawEvent(eventName: OverlayEventName, payload: unknown): void {
    if (this.stopped) return;

    const now = this.now();
    this.receivedEvents += 1;
    this.lastEventAt = now;

    if (this.status !== 'connected') {
      this.setStatus('connected', 'Receiving data from OverlayPlugin.');
    }

    try {
      switch (eventName) {
        case 'CombatData': {
          const parsed = combatDataSchema.safeParse(payload);
          if (!parsed.success) {
            this.warn(eventName, formatZodError(parsed.error), payload);
            return;
          }

          const snapshot = normalizeCombatData(parsed.data, {
            receivedAt: now,
            source: 'live',
            encounterId: this.previousSnapshot?.encounterId ?? `live-${this.encounterCounter}`,
            zoneName: this.currentZone?.name,
          });

          // Keep the exact payload received, not Zod's parsed clone, so
          // diagnostics show precisely what OverlayPlugin sent.
          snapshot.raw = payload;
          snapshot.encounterId = this.resolveEncounterId(snapshot);
          this.previousSnapshot = snapshot;
          this.emit({ type: 'snapshot', snapshot });
          return;
        }

        case 'LogLine': {
          const captureAll = this.shouldCaptureLogDetails();
          const lineType = logLineType(payload);
          if (
            !captureAll &&
            (lineType === undefined || !PULL_DIAGNOSTIC_LINE_TYPES.has(lineType))
          ) {
            return;
          }

          const parsed = logLineSchema.safeParse(payload);
          if (!parsed.success) {
            this.warn(eventName, formatZodError(parsed.error), payload);
            return;
          }

          const result = normalizeLogLinePayload(parsed.data, {
            receivedAt: now,
            encounterId: this.previousSnapshot?.encounterId,
          });

          if (!result.ok) {
            this.warn(eventName, result.reason, payload);
            return;
          }

          const { event } = result;
          if (!captureAll && !isPullDiagnosticEvent(event)) return;

          if (
            event.eventType === 'in-combat' &&
            event.inActCombat === true &&
            event.actCombatChanged === true
          ) {
            this.actCombatStarted = true;
          }
          if (
            event.eventType === 'director' &&
            isWipeDirectorCommand(event.directorCommand)
          ) {
            this.wipePending = true;
          }

          this.emit({ type: 'log-line', event });
          return;
        }

        case 'ChangeZone': {
          const parsed = changeZoneSchema.safeParse(payload);
          if (!parsed.success) {
            this.warn(eventName, formatZodError(parsed.error), payload);
            return;
          }

          const zone = normalizeChangeZone(parsed.data, now);
          this.currentZone = zone;
          this.emit({ type: 'zone', zone });
          return;
        }

        case 'ChangePrimaryPlayer': {
          const parsed = changePrimaryPlayerSchema.safeParse(payload);
          if (!parsed.success) {
            this.warn(eventName, formatZodError(parsed.error), payload);
            return;
          }

          this.emit({
            type: 'primary-player',
            player: normalizePrimaryPlayer(parsed.data),
          });
          return;
        }

        case 'PartyChanged': {
          const parsed = partyChangedSchema.safeParse(payload);
          if (!parsed.success) {
            this.warn(eventName, formatZodError(parsed.error), payload);
            return;
          }

          this.emit({
            type: 'party',
            members: normalizePartyChanged(parsed.data),
            receivedAt: now,
          });
          return;
        }
      }
    } catch (error) {
      this.warn(eventName, `Failed to process event: ${errorMessage(error)}`, error);
    }
  }

  private resolveEncounterId(snapshot: EncounterSnapshot): string {
    const previous = this.previousSnapshot;
    const actCombatStarted = this.actCombatStarted;
    this.actCombatStarted = false;
    if (!previous) return `live-${this.encounterCounter}`;

    if (
      shouldStartNewEncounter(previous, snapshot, actCombatStarted, this.wipePending)
    ) {
      this.wipePending = false;
      this.encounterCounter += 1;
      return `live-${this.encounterCounter}`;
    }

    return previous.encounterId;
  }

  private startHeartbeat(): void {
    this.clearHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      void this.ping();
    }, this.heartbeatIntervalMs);
  }

  private clearHeartbeat(): void {
    if (this.heartbeatTimer !== undefined) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = undefined;
    }
  }

  private async ping(): Promise<void> {
    if (this.stopped || this.heartbeatInFlight) return;

    const api = this.getApi();
    if (!api) {
      this.handleHeartbeatFailure('OverlayPlugin API is unavailable.');
      return;
    }

    this.heartbeatInFlight = true;

    try {
      await withTimeout(
        Promise.resolve(api.callOverlayHandler({ call: 'getVersion' })),
        this.heartbeatTimeoutMs,
      );

      if (this.stopped) return;

      this.heartbeatFailures = 0;
      const now = this.now();
      this.lastHeartbeatAt = now;

      // common.js reconnects its WebSocket but does not replay the subscribe
      // call, and CombatData normally arrives every second. A live transport
      // with no events means the subscription was lost, so send it again.
      const lastDataAt = this.lastEventAt ?? this.startedAt;
      if (
        lastDataAt !== undefined &&
        now - lastDataAt > RESUBSCRIBE_AFTER_SILENCE_MS
      ) {
        api.startOverlayEvents();
      }

      if (this.status !== 'connected') {
        this.setStatus('connected', 'Connected to OverlayPlugin.');
      }
    } catch (error) {
      if (!this.stopped) {
        this.handleHeartbeatFailure(errorMessage(error));
      }
    } finally {
      this.heartbeatInFlight = false;
    }
  }

  private handleHeartbeatFailure(message: string): void {
    const now = this.now();
    const hasRecentEvents =
      this.lastEventAt !== undefined &&
      now - this.lastEventAt < this.heartbeatIntervalMs * 2;

    // A working event stream is stronger evidence than an unsupported
    // heartbeat handler, so do not downgrade a live stream.
    if (hasRecentEvents) return;

    this.heartbeatFailures += 1;

    if (this.heartbeatFailures >= this.disconnectedAfterFailures) {
      this.setStatus(
        'disconnected',
        `Lost contact with OverlayPlugin. Heartbeat failed: ${message}`,
      );
      return;
    }

    if (this.heartbeatFailures >= this.staleAfterFailures) {
      this.setStatus(
        'stale',
        `No recent data from OverlayPlugin. Heartbeat failed: ${message}`,
      );
    }
  }

  private setStatus(status: ConnectionStatus, message?: string): void {
    this.status = status;

    const connection: ConnectionState = {
      status,
      transport: this.transport,
      receivedEvents: this.receivedEvents,
      lastEventAt: this.lastEventAt,
      lastHeartbeatAt: this.lastHeartbeatAt,
      message,
    };

    this.emit({ type: 'connection', connection });
  }

  private warn(eventType: string, message: string, details?: unknown): void {
    const now = this.now();
    const gate = this.warningGates.get(eventType);
    if (gate && now - gate.at < WARNING_RATE_LIMIT_MS) {
      gate.suppressed += 1;
      return;
    }

    const suppressed = gate?.suppressed ?? 0;
    this.warningGates.set(eventType, { at: now, suppressed: 0 });
    const text =
      suppressed > 0
        ? `${message} (${suppressed} similar warning${suppressed === 1 ? '' : 's'} suppressed)`
        : message;

    console.warn(`[OverlayPlugin] ${eventType}: ${text}`, details);

    this.emit({
      type: 'warning',
      warning: {
        id: createId('warning'),
        at: now,
        eventType,
        message: text,
        details,
      },
    });
  }

  private emit(event: DomainEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (error) {
        console.error('[OverlayPlugin] Domain event listener failed.', error);
      }
    }
  }
}
