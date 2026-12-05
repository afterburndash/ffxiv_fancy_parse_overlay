import { isPlayerId } from '@/core/events/diagnosticFilter';
import type { PullLog } from '@/core/events/pullEventLog';

export interface AuraUptime {
  /** Stable per target: effect id (or name when the id is missing). */
  key: string;
  name?: string;
  sourceNames: readonly string[];
  /** True when no player applied it (an enemy debuff on the party). */
  fromEnemy: boolean;
  /** Share of the pull the status was up, 0–100, merged across sources. */
  uptimePercent: number;
  /** Line 26 count, refreshes included. */
  applications: number;
}

export interface TargetAuraUptime {
  targetId: string;
  targetName?: string;
  /** Highest uptime first. */
  auras: readonly AuraUptime[];
}

export interface AuraUptimeResult {
  durationMs?: number;
  targets: readonly TargetAuraUptime[];
}

interface AuraTotals {
  name?: string;
  sources: Set<string>;
  fromPlayer: boolean;
  applications: number;
  intervals: [number, number][];
}

interface OpenAura {
  startAt: number;
  /** Expected expiry from line 26 duration; undefined for no duration. */
  expiresAt?: number;
  totals: AuraTotals;
}

function mergedLength(intervals: [number, number][]): number {
  const sorted = [...intervals].sort((left, right) => left[0] - right[0]);
  let total = 0;
  let current: [number, number] | undefined;
  for (const [start, end] of sorted) {
    if (!current || start > current[1]) {
      if (current) total += current[1] - current[0];
      current = [start, end];
    } else {
      current[1] = Math.max(current[1], end);
    }
  }
  return current ? total + current[1] - current[0] : total;
}

/** End of the pull: ACT's combat-off line 260, else the last logged event. */
function pullEnd(log: PullLog): number | undefined {
  const startedAt = log.startedAt;
  for (const event of log.events) {
    if (
      event.eventType === 'in-combat' &&
      event.inActCombat === false &&
      event.actCombatChanged === true &&
      startedAt !== undefined &&
      event.timestamp > startedAt
    ) {
      return event.timestamp;
    }
  }
  return log.events.at(-1)?.timestamp;
}

/**
 * Per-player status uptime for a pull, from lines 26/30 (cactbot LogGuide:
 * a refresh is another 26 without a 30; overwrites and deaths emit 30s).
 *
 * - Intervals are tracked per target, status and source, then merged across
 *   sources, so two healers' regens do not count twice.
 * - A missing 30 ends the status at its line 26 duration, or at pull end.
 * - A 30 with no 26 in this pull (applied before the pull) counts from pull start.
 * - Statuses applied before the pull and never removed are not visible.
 */
export function buildAuraUptime(log: PullLog): AuraUptimeResult {
  const startedAt = log.startedAt;
  const endAt = pullEnd(log);
  if (startedAt === undefined || endAt === undefined || endAt <= startedAt) {
    return { durationMs: undefined, targets: [] };
  }

  const open = new Map<string, OpenAura>();
  const totals = new Map<string, Map<string, AuraTotals>>();
  const targetNames = new Map<string, string | undefined>();

  const totalsFor = (targetId: string, auraKey: string): AuraTotals => {
    let byAura = totals.get(targetId);
    if (!byAura) {
      byAura = new Map();
      totals.set(targetId, byAura);
    }
    let entry = byAura.get(auraKey);
    if (!entry) {
      entry = { sources: new Set(), fromPlayer: false, applications: 0, intervals: [] };
      byAura.set(auraKey, entry);
    }
    return entry;
  };

  const close = (openKey: string, aura: OpenAura, at: number) => {
    const end = Math.min(at, aura.expiresAt ?? at, endAt);
    const start = Math.max(aura.startAt, startedAt);
    if (end > start) aura.totals.intervals.push([start, end]);
    open.delete(openKey);
  };

  for (const event of log.events) {
    if (event.eventType !== 'buff' && event.eventType !== 'buff-remove') continue;
    const targetId = event.targetId;
    if (!targetId || !isPlayerId(targetId)) continue;

    const auraKey = String(event.actionId ?? event.actionName ?? 'unknown');
    const openKey = `${targetId}|${auraKey}|${event.sourceId ?? ''}`;
    const entry = totalsFor(targetId, auraKey);
    entry.name ??= event.actionName;
    if (event.sourceName) entry.sources.add(event.sourceName);
    if (isPlayerId(event.sourceId)) entry.fromPlayer = true;
    if (!targetNames.get(targetId)) targetNames.set(targetId, event.targetName);

    const current = open.get(openKey);
    if (event.eventType === 'buff') {
      entry.applications += 1;
      // An expired, never-removed status ends at its expiry before re-opening.
      if (current && current.expiresAt !== undefined && current.expiresAt < event.timestamp) {
        close(openKey, current, current.expiresAt);
      }
      const expiresAt =
        event.durationMs !== undefined && event.durationMs > 0
          ? event.timestamp + event.durationMs
          : undefined;
      const still = open.get(openKey);
      if (still) {
        still.expiresAt = expiresAt;
      } else {
        open.set(openKey, { startAt: event.timestamp, expiresAt, totals: entry });
      }
    } else if (current) {
      close(openKey, current, event.timestamp);
    } else {
      // Removed without a gain in this pull: it was up since before the pull.
      close(openKey, { startAt: startedAt, totals: entry }, event.timestamp);
    }
  }

  for (const [openKey, aura] of open) close(openKey, aura, endAt);

  const durationMs = endAt - startedAt;
  const targets: TargetAuraUptime[] = [...totals].map(([targetId, byAura]) => ({
    targetId,
    targetName: targetNames.get(targetId),
    auras: [...byAura]
      .map(([key, entry]) => ({
        key,
        name: entry.name,
        sourceNames: [...entry.sources],
        fromEnemy: !entry.fromPlayer,
        uptimePercent: Math.min(100, (mergedLength(entry.intervals) / durationMs) * 100),
        applications: entry.applications,
      }))
      .filter((aura) => aura.uptimePercent > 0)
      .sort((left, right) => right.uptimePercent - left.uptimePercent),
  }));

  return { durationMs, targets };
}
