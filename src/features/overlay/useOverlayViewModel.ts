import { useMemo } from 'react';
import { COMPARISON_PULL_LIMIT } from '@/config/app';
import { buildEncounterSummary } from '@/core/combat/encounterSummary';
import { buildPartyViewModel } from '@/core/combat/partyViewModel';
import { selectPullDisplay } from '@/core/combat/pullDisplay';
import { buildTrendDisplay } from '@/core/combat/pullHistory';
import { useCombatStore } from '@/store/combatStore';

/**
 * Read combat state once and derive the view models with pure functions.
 * Components below this hook receive plain props and contain no calculations.
 */
export function useOverlayViewModel() {
  const snapshot = useCombatStore((state) => state.snapshot);
  const party = useCombatStore((state) => state.party);
  const primaryPlayer = useCombatStore((state) => state.primaryPlayer);
  const zone = useCombatStore((state) => state.zone);
  const connection = useCombatStore((state) => state.connection);
  const simulation = useCombatStore((state) => state.simulation);
  const logEvents = useCombatStore((state) => state.logEvents);
  const warnings = useCombatStore((state) => state.warnings);
  const counters = useCombatStore((state) => state.counters);
  const dpsHistory = useCombatStore((state) => state.dpsHistory);
  const pastPulls = useCombatStore((state) => state.pastPulls);
  const lastCompletedPull = useCombatStore((state) => state.lastCompletedPull);
  const clearPullHistory = useCombatStore((state) => state.clearPullHistory);
  const source = useCombatStore((state) => state.source);

  const display = useMemo(
    () => selectPullDisplay(snapshot, party, lastCompletedPull),
    [snapshot, party, lastCompletedPull],
  );
  const summary = useMemo(
    () => buildEncounterSummary(display.snapshot),
    [display.snapshot],
  );
  const partyView = useMemo(
    () =>
      buildPartyViewModel({
        snapshot: display.snapshot,
        party: display.party,
        primaryPlayer,
      }),
    [display.snapshot, display.party, primaryPlayer],
  );
  const trendDisplay = useMemo(() => {
    const current = snapshot
      ? { encounterId: snapshot.encounterId, title: snapshot.title }
      : null;

    return buildTrendDisplay(
      dpsHistory,
      pastPulls,
      current,
      COMPARISON_PULL_LIMIT,
    );
  }, [dpsHistory, pastPulls, snapshot]);

  return {
    snapshot,
    zone,
    connection,
    simulation,
    logEvents,
    warnings,
    counters,
    dpsHistory,
    pastPulls,
    viewingCompletedPull: display.viewingCompletedPull,
    trendPoints: trendDisplay.points,
    trendPreviousPulls: trendDisplay.previousPulls,
    reviewingCompletedPull: trendDisplay.reviewingCompletedPull,
    clearPullHistory,
    source,
    summary,
    partyView,
    isSimulated: source === 'simulation' || connection.status === 'simulation',
  };
}

export type OverlayViewModel = ReturnType<typeof useOverlayViewModel>;
