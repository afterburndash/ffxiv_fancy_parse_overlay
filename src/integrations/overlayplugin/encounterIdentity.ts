import type { EncounterSnapshot } from '@/core/models/combat';

const DURATION_RESET_TOLERANCE_MS = 1_000;
const DAMAGE_RESET_FLOOR = 1_000;
const DAMAGE_RESET_RATIO = 0.5;

/**
 * Decide whether a live CombatData snapshot starts a new encounter.
 *
 * ACT has no formal encounter ID, so boundaries are inferred. Title changes and
 * false→true activation are the primary signals; duration and cumulative-damage
 * resets catch same-title back-to-back pulls where ACT never reports an
 * inactive snapshot. A zone change prevents two fights in different areas from
 * sharing one encounter when their titles are identical.
 *
 * All signals are deliberately conservative: cumulative values only fall when
 * the encounter is replaced, and every comparison requires both values to be
 * present so a partially populated payload cannot split a live pull.
 *
 * `actCombatStarted` is the cleanest signal when available: a log line 260
 * reported ACT combat turning on since the previous snapshot. The heuristics
 * below remain the fallback when log lines are absent.
 */
export function shouldStartNewEncounter(
  previous: EncounterSnapshot | undefined,
  snapshot: EncounterSnapshot,
  actCombatStarted = false,
): boolean {
  if (!previous) return false;
  if (actCombatStarted) return true;

  const titleChanged =
    previous.title !== undefined &&
    snapshot.title !== undefined &&
    previous.title !== snapshot.title;

  const reactivated = previous.active === false && snapshot.active === true;

  const durationReset =
    previous.durationMs !== undefined &&
    snapshot.durationMs !== undefined &&
    snapshot.durationMs + DURATION_RESET_TOLERANCE_MS < previous.durationMs;

  const damageReset =
    previous.totalDamage !== undefined &&
    previous.totalDamage > DAMAGE_RESET_FLOOR &&
    snapshot.totalDamage !== undefined &&
    snapshot.totalDamage < previous.totalDamage * DAMAGE_RESET_RATIO;

  const zoneChanged =
    previous.zoneName !== undefined &&
    snapshot.zoneName !== undefined &&
    previous.zoneName !== snapshot.zoneName;

  return (
    titleChanged || reactivated || durationReset || damageReset || zoneChanged
  );
}
