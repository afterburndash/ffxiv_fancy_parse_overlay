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
  /** Raid buffs only: the English status name and how long it stayed up, if known. */
  status?: string;
  durationMs?: number;
}

export interface TimelineMarkerOptions {
  /** Enemy casts shorter than this are routine and not marked. */
  minCastMs?: number;
  /** Same-kind markers this close together collapse into one. */
  groupMs?: number;
}

/** Line 33 director commands (cactbot LogGuide, line 33). */
const WIPE_COMMANDS = new Set(['40000005', '40000010']);
const VICTORY_COMMANDS = new Set(['40000002', '40000003']);

/**
 * Two-minute party buffs (and enemy debuffs) worth aligning to. Songs, heals,
 * mitigation and personal buffs are deliberately left out.
 * shortcut: English status names, matched by name; switch to status IDs for other clients.
 */
const RAID_BUFFS = new Set([
  'Arcane Circle',
  'Battle Litany',
  'Battle Voice',
  'Brotherhood',
  'Chain Stratagem',
  'Divination',
  'Dokumori',
  'Embolden',
  'Radiant Finale',
  'Searing Light',
  'Starry Muse',
  'Technical Finish',
]);

/** A re-gain of the same buff from the same player within this window is the same use. */
const RAID_BUFF_REUSE_MS = 60_000;

/**
 * Encounter markers for the DPS trend: party deaths, raid buffs, notable enemy
 * casts, and wipe/victory. Raid buffs are the first gain of a `RAID_BUFFS`
 * status per player and use.
 * Elapsed time is relative to `log.startedAt`; without it there are no markers.
 */
export function buildTimelineMarkers(
  log: PullLog,
  { minCastMs = 3_000, groupMs = 2_000 }: TimelineMarkerOptions = {},
): TimelineMarker[] {
  const { startedAt } = log;
  if (startedAt === undefined) return [];

  const markers: TimelineMarker[] = [];
  /** `status|source` → the marker for that use, and when it was first gained. */
  const lastRaidBuff = new Map<string, { at: number; marker?: TimelineMarker }>();
  const add = (id: string, at: number, kind: TimelineMarkerKind, label: string) => {
    if (at < startedAt) return undefined;
    const marker: TimelineMarker = { id, elapsedMs: at - startedAt, kind, label };
    markers.push(marker);
    return marker;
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

      case 'buff': {
        if (!isPlayerId(event.sourceId) || !event.actionName || !RAID_BUFFS.has(event.actionName)) break;
        const key = `${event.actionName}|${event.sourceId}`;
        let use = lastRaidBuff.get(key);
        if (!use || event.timestamp - use.at >= RAID_BUFF_REUSE_MS) {
          const marker = add(event.id, event.timestamp, 'raid-buff', `${event.actionName} · ${event.sourceName ?? '—'}`);
          if (marker) marker.status = event.actionName;
          use = { at: event.timestamp, marker };
          lastRaidBuff.set(key, use);
        }
        // The buff is up until the latest expiry of any gain in this use.
        if (use.marker && event.durationMs !== undefined && event.durationMs > 0) {
          use.marker.durationMs = Math.max(
            use.marker.durationMs ?? 0,
            event.timestamp + event.durationMs - use.at,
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

  // Collapse same-kind clusters (e.g. several deaths to one mechanic). Raid
  // buffs stay separate: their overlap is the point.
  const grouped: TimelineMarker[] = [];
  const lastByKind = new Map<TimelineMarkerKind, TimelineMarker>();
  for (const marker of markers) {
    const previous = marker.kind === 'raid-buff' ? undefined : lastByKind.get(marker.kind);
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
