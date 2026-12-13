import { useMemo } from 'react';
import { COMPARISON_PULL_LIMIT } from '@/config/app';
import { buildEncounterSummary } from '@/core/combat/encounterSummary';
import { buildPartyViewModel } from '@/core/combat/partyViewModel';
import { combineDungeonRun } from '@/core/combat/dungeonRun';
import { selectPullDisplay } from '@/core/combat/pullDisplay';
import { buildTrendDisplay } from '@/core/combat/pullHistory';
import { useCombatStore } from '@/store/combatStore';
import { useSettingsStore } from '@/store/settingsStore';

/**
 * Read combat state once and derive the view models with pure functions.
 * Components below this hook receive plain props and contain no calculations.
 *
 * Log lines, warnings and counters are deliberately not subscribed here: they
 * change on every LogLine, and only the diagnostics sheet reads them.
 */
export function useOverlayViewModel() {
  const snapshot = useCombatStore((state) => state.snapshot);
  const party = useCombatStore((state) => state.party);
  const primaryPlayer = useCombatStore((state) => state.primaryPlayer);
  const zone = useCombatStore((state) => state.zone);
  const connection = useCombatStore((state) => state.connection);
  const simulation = useCombatStore((state) => state.simulation);
  const lastCompletedPull = useCombatStore((state) => state.lastCompletedPull);
  const source = useCombatStore((state) => state.source);
  const dungeonRun = useCombatStore((state) => state.dungeonRun);
  const dungeonRunTotals = useSettingsStore((state) => state.dungeonRunTotals);

  const display = useMemo(() => {
    const run =
      dungeonRunTotals && dungeonRun
        ? combineDungeonRun(dungeonRun, snapshot, party)
        : undefined;
    return run
      ? { ...run, viewingCompletedPull: run.snapshot.active !== true }
      : selectPullDisplay(snapshot, party, lastCompletedPull);
  }, [snapshot, party, lastCompletedPull, dungeonRun, dungeonRunTotals]);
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

  return {
    snapshot,
    zone,
    connection,
    simulation,
    viewingCompletedPull: display.viewingCompletedPull,
    source,
    summary,
    partyView,
    isSimulated: source === 'simulation' || connection.status === 'simulation',
  };
}

/**
 * The DPS trend series for the displayed pull plus comparison pulls. Split out
 * so surfaces that only sometimes draw the chart (the compact overlay) can
 * subscribe to the history on demand.
 */
export function useTrendDisplay() {
  const snapshot = useCombatStore((state) => state.snapshot);
  const dpsHistory = useCombatStore((state) => state.dpsHistory);
  const pastPulls = useCombatStore((state) => state.pastPulls);
  const clearPullHistory = useCombatStore((state) => state.clearPullHistory);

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
    trendPoints: trendDisplay.points,
    trendPreviousPulls: trendDisplay.previousPulls,
    reviewingCompletedPull: trendDisplay.reviewingCompletedPull,
    // The series is the live pull's history, so the axis uses its duration,
    // not a dungeon run total that spans many pulls.
    trendDurationMs: snapshot?.durationMs,
    clearPullHistory,
  };
}

/** Dashboard view model: the overlay view model plus the DPS trend display. */
export function useDashboardViewModel() {
  const base = useOverlayViewModel();
  const trend = useTrendDisplay();

  return { ...base, ...trend };
}

export type DashboardViewModel = ReturnType<typeof useDashboardViewModel>;
