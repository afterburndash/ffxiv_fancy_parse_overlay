import type { EncounterSnapshot } from '@/core/models/combat';

const DURATION_RESET_TOLERANCE_MS = 1_000;
const DAMAGE_RESET_FLOOR = 1_000;
const DAMAGE_RESET_RATIO = 0.5;

/**
 * Line 33 director commands cactbot treats as a wipe (`commonNetRegex.wipe` in
 * cactbot resources/netregexes.ts): `4000000F` since 6.2, `40000010` before.
 */
const WIPE_DIRECTOR_COMMANDS: ReadonlySet<string> = new Set(['4000000F', '40000010']);

export function isWipeDirectorCommand(command: string | undefined): boolean {
  return command !== undefined && WIPE_DIRECTOR_COMMANDS.has(command.toUpperCase());
}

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
 *
 * `wipePending` means a line 33 wipe arrived and no split has happened since.
 * The post-wipe snapshots still belong to the failed pull, so the split waits
 * for cumulative damage to rise again: the next attempt has begun even though
 * ACT kept the same encounter (no 260, no duration or damage reset).
 */
export function shouldStartNewEncounter(
  previous: EncounterSnapshot | undefined,
  snapshot: EncounterSnapshot,
  actCombatStarted = false,
  wipePending = false,
): boolean {
  if (!previous) return false;
  if (actCombatStarted) return true;

  const resumedAfterWipe =
    wipePending &&
    previous.totalDamage !== undefined &&
    snapshot.totalDamage !== undefined &&
    snapshot.totalDamage > previous.totalDamage;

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
    resumedAfterWipe ||
    titleChanged || reactivated || durationReset || damageReset || zoneChanged
  );
}
