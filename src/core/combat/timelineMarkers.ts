import { isPlayerId } from '@/core/events/diagnosticFilter';
import type { PullLog } from '@/core/events/pullEventLog';

export type TimelineMarkerKind =
  | 'death'
  | 'raid-buff'
  | 'boss-cast'
  | 'wipe'
  | 'victory';

export interface TimelineMarker {
  id: string;
  elapsedMs: number;
  kind: TimelineMarkerKind;
  label: string;
}

export interface TimelineMarkerOptions {
  /** Enemy casts shorter than this are routine and not marked. */
  minCastMs?: number;
  /** A player status counts as a raid buff once it lands on this many players. */
  raidBuffTargets?: number;
  /** Same-kind markers this close together collapse into one. */
  groupMs?: number;
}

/** Line 33 director commands (cactbot LogGuide, line 33). */
const WIPE_COMMANDS = new Set(['40000005', '40000010']);
const VICTORY_COMMANDS = new Set(['40000002', '40000003']);

/** A status re-gained this soon after its removal or expiry is a refresh, not a new application. */
const REFRESH_GRACE_MS = 1_000;

interface BuffBurst {
  firstAt: number;
  firstId: string;
  targets: Set<string>;
  marked: boolean;
}

/**
 * Encounter markers for the DPS trend: party deaths, raid buffs, notable enemy
 * casts, and wipe/victory. Raid buffs are inferred without game data: one
 * player's status reaching `raidBuffTargets` players within `groupMs`.
 * Elapsed time is relative to `log.startedAt`; without it there are no markers.
 */
export function buildTimelineMarkers(
  log: PullLog,
  { minCastMs = 3_000, raidBuffTargets = 4, groupMs = 2_000 }: TimelineMarkerOptions = {},
): TimelineMarker[] {
  const { startedAt } = log;
  if (startedAt === undefined) return [];

  const markers: TimelineMarker[] = [];
  const bursts = new Map<string, BuffBurst>();
  /** `status|source|target` → expiry or removal time (undefined = up, no known duration). */
  const active = new Map<string, number | undefined>();
  const add = (id: string, at: number, kind: TimelineMarkerKind, label: string) => {
    if (at >= startedAt) markers.push({ id, elapsedMs: at - startedAt, kind, label });
  };

  for (const event of log.events) {
    switch (event.eventType) {
      case 'death':
        add(event.id, event.timestamp, 'death', `${event.targetName ?? 'Party member'} died`);
        break;

      case 'cast':
        if (event.durationMs !== undefined && event.durationMs >= minCastMs) {
          add(event.id, event.timestamp, 'boss-cast', event.actionName ?? 'Enemy cast');
        }
        break;

      case 'buff-remove': {
        // Song auras re-gain every ~3 s with a line 30 for the old instance logged
        // just before or after the new line 26, so removals are unreliable for
        // timed statuses; those end by expiry. Only untimed statuses end here.
        const activeKey = `${event.actionId ?? event.actionName}|${event.sourceId}|${event.targetId}`;
        if (event.targetId && active.get(activeKey) === undefined) active.set(activeKey, event.timestamp);
        break;
      }

      case 'buff': {
        if (!isPlayerId(event.sourceId) || !event.targetId) break;
        const key = `${event.actionId ?? event.actionName}|${event.sourceId}`;
        // Auras (e.g. bard songs) re-send line 26 to refresh; only a fresh gain counts.
        const activeKey = `${key}|${event.targetId}`;
        const wasUp = active.has(activeKey);
        const expiresAt = active.get(activeKey);
        active.set(
          activeKey,
          event.durationMs !== undefined && event.durationMs > 0
            ? event.timestamp + event.durationMs
            : undefined,
        );
        if (wasUp && (expiresAt === undefined || expiresAt + REFRESH_GRACE_MS >= event.timestamp)) break;
        let burst = bursts.get(key);
        if (!burst || event.timestamp - burst.firstAt > groupMs) {
          burst = { firstAt: event.timestamp, firstId: event.id, targets: new Set(), marked: false };
          bursts.set(key, burst);
        }
        burst.targets.add(event.targetId);
        if (!burst.marked && burst.targets.size >= raidBuffTargets) {
          burst.marked = true;
          add(
            burst.firstId,
            burst.firstAt,
            'raid-buff',
            `${event.actionName ?? 'Raid buff'} · ${event.sourceName ?? '—'}`,
          );
        }
        break;
      }

      case 'director':
        if (event.directorCommand && WIPE_COMMANDS.has(event.directorCommand)) {
          add(event.id, event.timestamp, 'wipe', 'Wipe');
        } else if (event.directorCommand && VICTORY_COMMANDS.has(event.directorCommand)) {
          add(event.id, event.timestamp, 'victory', 'Victory');
        }
        break;

      default:
        break;
    }
  }

  markers.sort((left, right) => left.elapsedMs - right.elapsedMs);

  // Collapse same-kind clusters (e.g. several deaths to one mechanic).
  const grouped: TimelineMarker[] = [];
  const lastByKind = new Map<TimelineMarkerKind, TimelineMarker>();
  for (const marker of markers) {
    const previous = lastByKind.get(marker.kind);
    if (previous && marker.elapsedMs - previous.elapsedMs <= groupMs) {
      if (!previous.label.split(' / ').includes(marker.label)) {
        previous.label = `${previous.label} / ${marker.label}`;
      }
      continue;
    }
    const copy = { ...marker };
    grouped.push(copy);
    lastByKind.set(marker.kind, copy);
  }

  return grouped;
}
