import type {
  CompletedPull,
  EncounterSnapshot,
  PartyMember,
} from '@/core/models/combat';

interface PullDisplayState {
  snapshot: EncounterSnapshot | null;
  party: readonly PartyMember[];
  /** True when the rendered statistics come from a completed pull archive. */
  viewingCompletedPull: boolean;
}

/**
 * Choose what the party/stat panels should display.
 *
 * ACT can emit a fresh or empty encounter immediately after combat ends. Some
 * configurations also replace the party roster with only the local player at
 * that point. To avoid blanking the overlay between pulls, keep rendering the
 * last completed pull until an active snapshot for a new pull arrives.
 *
 * Live active data always wins; a completed archive is only used while the
 * current source is not in combat.
 */
export function selectPullDisplay(
  currentSnapshot: EncounterSnapshot | null,
  currentParty: readonly PartyMember[],
  lastCompletedPull: CompletedPull | null,
): PullDisplayState {
  if (lastCompletedPull && currentSnapshot?.active !== true) {
    return {
      snapshot: lastCompletedPull.snapshot,
      party: lastCompletedPull.party,
      viewingCompletedPull: true,
    };
  }

  return {
    snapshot: currentSnapshot,
    // An ended encounter with no archive was not watched live (the overlay was
    // reloaded after it), so the current roster may belong to a later party.
    // Show ACT's combatant list unfiltered instead.
    party: currentSnapshot?.active === false ? [] : currentParty,
    viewingCompletedPull: false,
  };
}
