import type { PullLog } from '@/core/events/pullEventLog';
import type { ActionEffect, CombatEvent } from '@/core/models/events';

export interface DeathRecapHit {
  id: string;
  at: number;
  elapsedMs?: number;
  sourceName?: string;
  actionName?: string;
  kind: ActionEffect['kind'];
  /** Total damage or healing of the event; undefined when it could not be decoded. */
  amount?: number;
  critical: boolean;
  directHit: boolean;
  /** Target HP % as sampled by ACT with the line; may lag the hit. */
  hpPercent?: number;
}

export interface DeathRecapStatus {
  name?: string;
  sourceName?: string;
}

export interface DeathRecap {
  id: string;
  at: number;
  elapsedMs?: number;
  victimId?: string;
  victimName?: string;
  killerName?: string;
  /** Oldest first; ends with the killing blow when it was logged. */
  hits: readonly DeathRecapHit[];
  /** Statuses on the victim when they died (raw status names, unsorted). */
  activeStatuses: readonly DeathRecapStatus[];
}

export interface DeathRecapOptions {
  windowMs?: number;
  maxHits?: number;
}

interface OpenStatus extends DeathRecapStatus {
  endsAt?: number;
}

function sumAmounts(effects: readonly ActionEffect[]): number | undefined {
  let total = 0;
  for (const effect of effects) {
    if (effect.amount === undefined) return undefined;
    total += effect.amount;
  }
  return total;
}

function toHit(event: CombatEvent, startedAt: number | undefined): DeathRecapHit | undefined {
  const effects = event.effects ?? [];
  const damage = effects.filter((effect) => effect.kind === 'damage');
  const heals = effects.filter((effect) => effect.kind === 'heal');
  const instantDeath = effects.some((effect) => effect.kind === 'instant-death');
  const kind: ActionEffect['kind'] | undefined = instantDeath
    ? 'instant-death'
    : damage.length > 0
      ? 'damage'
      : heals.length > 0
        ? 'heal'
        : undefined;
  if (!kind) return undefined;

  const counted = kind === 'heal' ? heals : damage;
  const tickLabel = kind === 'heal' ? 'HoT tick' : 'DoT tick';

  return {
    id: event.id,
    at: event.timestamp,
    elapsedMs: startedAt === undefined ? undefined : event.timestamp - startedAt,
    sourceName: event.sourceName,
    actionName:
      event.actionName ?? (event.eventType === 'tick' ? tickLabel : undefined),
    kind,
    amount: kind === 'instant-death' ? undefined : sumAmounts(counted),
    critical: counted.some((effect) => effect.critical),
    directHit: counted.some((effect) => effect.directHit),
    hpPercent:
      event.targetHp !== undefined &&
      event.targetMaxHp !== undefined &&
      event.targetMaxHp > 0
        ? (event.targetHp / event.targetMaxHp) * 100
        : undefined,
  };
}

/**
 * Build a recap for every death in a pull: the last hits and heals the victim
 * took inside `windowMs` (never reaching back past their previous death) and
 * the statuses they had. Single pass; events must be in log order.
 */
export function buildDeathRecaps(
  log: PullLog,
  { windowMs = 10_000, maxHits = 8 }: DeathRecapOptions = {},
): DeathRecap[] {
  const recentHits = new Map<string, DeathRecapHit[]>();
  const statuses = new Map<string, Map<string, OpenStatus>>();
  const recaps: DeathRecap[] = [];

  for (const event of log.events) {
    const targetId = event.targetId;
    if (!targetId) continue;

    switch (event.eventType) {
      case 'ability':
      case 'tick': {
        const hit = toHit(event, log.startedAt);
        if (!hit) break;
        const hits = recentHits.get(targetId) ?? [];
        hits.push(hit);
        if (hits.length > maxHits) hits.shift();
        recentHits.set(targetId, hits);
        break;
      }

      case 'buff': {
        const open = statuses.get(targetId) ?? new Map<string, OpenStatus>();
        open.set(`${event.actionId ?? event.actionName}|${event.sourceId}`, {
          name: event.actionName,
          sourceName: event.sourceName,
          endsAt:
            event.durationMs !== undefined && event.durationMs > 0
              ? event.timestamp + event.durationMs
              : undefined,
        });
        statuses.set(targetId, open);
        break;
      }

      case 'buff-remove':
        statuses
          .get(targetId)
          ?.delete(`${event.actionId ?? event.actionName}|${event.sourceId}`);
        break;

      case 'death': {
        const hits = (recentHits.get(targetId) ?? []).filter(
          (hit) => hit.at >= event.timestamp - windowMs && hit.at <= event.timestamp,
        );
        const activeStatuses = [...(statuses.get(targetId)?.values() ?? [])]
          .filter((status) => status.endsAt === undefined || status.endsAt >= event.timestamp)
          .map(({ name, sourceName }) => ({ name, sourceName }));

        recaps.push({
          id: event.id,
          at: event.timestamp,
          elapsedMs:
            log.startedAt === undefined ? undefined : event.timestamp - log.startedAt,
          victimId: targetId,
          victimName: event.targetName,
          killerName: event.sourceName,
          hits,
          activeStatuses,
        });
        recentHits.delete(targetId);
        break;
      }

      default:
        break;
    }
  }

  return recaps;
}
