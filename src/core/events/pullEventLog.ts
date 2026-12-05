import type { CombatEvent } from '@/core/models/events';

export const PULL_START_MERGE_MS = 10_000;

export interface PullLog {
  /** When the pull started (epoch ms), if known. */
  startedAt?: number;
  events: readonly CombatEvent[];
}

/**
 * Bounded, mutable log of diagnostic events for the current and previous pull.
 *
 * Mutable on purpose: copy-on-append (as `appendBounded` does) would copy up
 * to `limit` entries per raid log line. Readers re-read on a timer instead of
 * subscribing per line. Raw `line`/`rawLine` are dropped to bound memory.
 */
export class PullEventLog {
  private currentEvents: CombatEvent[] = [];
  private currentStartedAt?: number;
  private previousLog: PullLog | null = null;
  /** Increments on every change so readers can skip unchanged recomputes. */
  revision = 0;

  constructor(private readonly limit: number) {}

  /**
   * Archive the current pull (if it has events) and start an empty one.
   *
   * Line 260 and the first active CombatData both announce a pull, in either
   * order; a start within `PULL_START_MERGE_MS` of the current one is the same
   * pull and is ignored.
   */
  startPull(startedAt: number): void {
    if (
      this.currentStartedAt !== undefined &&
      Math.abs(startedAt - this.currentStartedAt) < PULL_START_MERGE_MS
    ) {
      return;
    }

    if (this.currentEvents.length > 0) {
      this.previousLog = {
        startedAt: this.currentStartedAt,
        events: this.currentEvents,
      };
    }
    this.currentEvents = [];
    this.currentStartedAt = startedAt;
    this.revision += 1;
  }

  push(event: CombatEvent): void {
    this.currentEvents.push({ ...event, line: undefined, rawLine: undefined });
    // Trim in chunks so a full log does not shift the array on every push.
    if (this.currentEvents.length > this.limit * 1.1) {
      this.currentEvents.splice(0, this.currentEvents.length - this.limit);
    }
    this.revision += 1;
  }

  get current(): PullLog {
    return {
      startedAt: this.currentStartedAt ?? this.currentEvents[0]?.timestamp,
      events: this.currentEvents,
    };
  }

  get previous(): PullLog | null {
    return this.previousLog;
  }

  clear(): void {
    this.currentEvents = [];
    this.currentStartedAt = undefined;
    this.previousLog = null;
    this.revision += 1;
  }
}
