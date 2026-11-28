import {
  GILDED_CRUCIBLE_COMPARISON_DRILL,
  GILDED_CRUCIBLE_LIGHT_PARTY,
  GILDED_CRUCIBLE_RAID,
} from './gildedCrucible';
import type {
  SimulatedEncounterFixture,
  SimulationScenarioSummary,
} from './types';

export const SIMULATION_SCENARIOS: readonly SimulationScenarioSummary[] = [
  {
    id: GILDED_CRUCIBLE_RAID.id,
    name: 'Gilded Crucible · Raid',
    description: 'Eight players, 5:30 pull, scripted death and revive.',
    partySize: GILDED_CRUCIBLE_RAID.actors.length,
    durationMs: GILDED_CRUCIBLE_RAID.durationMs,
  },
  {
    id: GILDED_CRUCIBLE_LIGHT_PARTY.id,
    name: 'Gilded Crucible · Light Party',
    description: 'Four players, 3:20 pull, compact-layout testing.',
    partySize: GILDED_CRUCIBLE_LIGHT_PARTY.actors.length,
    durationMs: GILDED_CRUCIBLE_LIGHT_PARTY.durationMs,
  },
  {
    id: GILDED_CRUCIBLE_COMPARISON_DRILL.id,
    name: 'Gilded Crucible · Comparison Drill',
    description: 'Eight players, 0:45 pull. Fast way to see prior-pull trends.',
    partySize: GILDED_CRUCIBLE_COMPARISON_DRILL.actors.length,
    durationMs: GILDED_CRUCIBLE_COMPARISON_DRILL.durationMs,
  },
];

export const DEFAULT_SIMULATION_SCENARIO_ID = GILDED_CRUCIBLE_RAID.id;

const FIXTURES = new Map<string, SimulatedEncounterFixture>([
  [GILDED_CRUCIBLE_RAID.id, GILDED_CRUCIBLE_RAID],
  [GILDED_CRUCIBLE_LIGHT_PARTY.id, GILDED_CRUCIBLE_LIGHT_PARTY],
  [GILDED_CRUCIBLE_COMPARISON_DRILL.id, GILDED_CRUCIBLE_COMPARISON_DRILL],
]);

export function getSimulationFixture(id: string): SimulatedEncounterFixture {
  return FIXTURES.get(id) ?? GILDED_CRUCIBLE_RAID;
}

export function isSimulationScenarioId(id: string): boolean {
  return FIXTURES.has(id);
}
