import type { CombatEvent } from '@/core/models/events';

/**
 * Network line types recorded for pull diagnostics even while the Diagnostics
 * sheet is closed. Everything else is dropped before validation.
 */
export const PULL_DIAGNOSTIC_LINE_TYPES: ReadonlySet<string> = new Set([
  '20',
  '21',
  '22',
  '24',
  '25',
  '26',
  '30',
  '33',
  '260',
]);

/** Player actor ids are 0x10xxxxxx; enemies and pets are 0x40xxxxxx. */
export function isPlayerId(id: string | undefined): boolean {
  return id !== undefined && /^10[0-9a-f]{6}$/i.test(id);
}

/**
 * Whether a parsed event belongs in the per-pull diagnostic log: hits, ticks,
 * deaths and statuses involving a player target, status gains a player applied
 * (to anyone), enemy casts, plus encounter markers.
 * Party damage on enemies is the bulk of raid traffic and is not kept.
 */
export function isPullDiagnosticEvent(event: CombatEvent): boolean {
  switch (event.eventType) {
    case 'ability':
    case 'tick':
      return (
        isPlayerId(event.targetId) &&
        event.effects !== undefined &&
        event.effects.length > 0
      );
    case 'buff':
      // Player-applied statuses on enemies too: raid debuffs (Chain
      // Stratagem, Dokumori) land on the boss.
      return isPlayerId(event.targetId) || isPlayerId(event.sourceId);
    case 'death':
    case 'buff-remove':
      return isPlayerId(event.targetId);
    case 'cast':
      return event.sourceId !== undefined && !isPlayerId(event.sourceId);
    case 'in-combat':
    case 'director':
      return true;
    default:
      return false;
  }
}
