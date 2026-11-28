import type { Job } from '@/core/models/jobs';

export interface SimulatedActor {
  /** Hex-like actor ID used in synthetic log lines. */
  actorId: string;
  name: string;
  job: Job;
  baseDps: number;
  baseHps: number;
  damageTakenPerSecond: number;
  /** Optional scripted death window, in milliseconds from pull start. */
  deathAtMs?: number;
  reviveAtMs?: number;
  actions: readonly string[];
}

export interface SimulationWindow {
  startMs: number;
  endMs: number;
  multiplier: number;
}

export interface SimulatedBoss {
  actorId: string;
  name: string;
  casts: readonly string[];
}

export interface SimulatedEncounterFixture {
  id: string;
  title: string;
  description: string;
  zoneId: number;
  zoneName: string;
  primaryPlayerName: string;
  durationMs: number;
  seed: number;
  boss: SimulatedBoss;
  actors: readonly SimulatedActor[];
  burstWindows: readonly SimulationWindow[];
  healingWindows: readonly SimulationWindow[];
}

export interface SimulationScenarioSummary {
  id: string;
  name: string;
  description: string;
  partySize: number;
  durationMs: number;
}
