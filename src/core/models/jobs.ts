/**
 * Static FFXIV job metadata used by both live and simulated data.
 *
 * Job IDs are the raw `ClassJob` row IDs exposed by OverlayPlugin's
 * `PartyChanged` event. ACT's `CombatData` exposes a three-letter abbreviation
 * instead, so both forms are normalized to the `Job` union below.
 *
 * Only combat classes/jobs are listed. Crafting and gathering jobs never appear
 * in a combat party, so mapping them would add noise without adding value.
 */
export type JobRole = 'tank' | 'healer' | 'melee' | 'ranged' | 'caster' | 'unknown';

export interface JobDefinition {
  readonly id: number;
  readonly abbreviation: string;
  readonly name: string;
  readonly role: JobRole;
  readonly color: string;
}

// Job colors follow FFLogs' palette so overlays and reports read consistently.
// Base classes share their job's color. Source: cactbot's rdmty theme, which
// documents its colors as adjusted to match FFLogs.
export const JOBS = [
  // Base classes (low-level characters and some third-party data sources)
  { id: 1, abbreviation: 'GLA', name: 'Gladiator', role: 'tank', color: '#A8D2E6' },
  { id: 2, abbreviation: 'PGL', name: 'Pugilist', role: 'melee', color: '#D69C00' },
  { id: 3, abbreviation: 'MRD', name: 'Marauder', role: 'tank', color: '#CF2621' },
  { id: 4, abbreviation: 'LNC', name: 'Lancer', role: 'melee', color: '#4164CD' },
  { id: 5, abbreviation: 'ARC', name: 'Archer', role: 'ranged', color: '#91BA5E' },
  { id: 6, abbreviation: 'CNJ', name: 'Conjurer', role: 'healer', color: '#EBDCC8' },
  { id: 7, abbreviation: 'THM', name: 'Thaumaturge', role: 'caster', color: '#A579D6' },
  { id: 26, abbreviation: 'ACN', name: 'Arcanist', role: 'caster', color: '#2D9B78' },
  { id: 29, abbreviation: 'ROG', name: 'Rogue', role: 'melee', color: '#AF1964' },

  // Tanks
  { id: 19, abbreviation: 'PLD', name: 'Paladin', role: 'tank', color: '#A8D2E6' },
  { id: 21, abbreviation: 'WAR', name: 'Warrior', role: 'tank', color: '#CF2621' },
  { id: 32, abbreviation: 'DRK', name: 'Dark Knight', role: 'tank', color: '#EF8618' },
  { id: 37, abbreviation: 'GNB', name: 'Gunbreaker', role: 'tank', color: '#796D30' },

  // Healers
  { id: 24, abbreviation: 'WHM', name: 'White Mage', role: 'healer', color: '#EBDCC8' },
  { id: 28, abbreviation: 'SCH', name: 'Scholar', role: 'healer', color: '#8657FF' },
  { id: 33, abbreviation: 'AST', name: 'Astrologian', role: 'healer', color: '#FFE74A' },
  { id: 40, abbreviation: 'SGE', name: 'Sage', role: 'healer', color: '#80A0F0' },

  // Melee
  { id: 20, abbreviation: 'MNK', name: 'Monk', role: 'melee', color: '#D69C00' },
  { id: 22, abbreviation: 'DRG', name: 'Dragoon', role: 'melee', color: '#4164CD' },
  { id: 30, abbreviation: 'NIN', name: 'Ninja', role: 'melee', color: '#AF1964' },
  { id: 34, abbreviation: 'SAM', name: 'Samurai', role: 'melee', color: '#E46D04' },
  { id: 39, abbreviation: 'RPR', name: 'Reaper', role: 'melee', color: '#965A90' },
  { id: 41, abbreviation: 'VPR', name: 'Viper', role: 'melee', color: '#108210' },

  // Physical ranged
  { id: 23, abbreviation: 'BRD', name: 'Bard', role: 'ranged', color: '#91BA5E' },
  { id: 31, abbreviation: 'MCH', name: 'Machinist', role: 'ranged', color: '#6EE1D6' },
  { id: 38, abbreviation: 'DNC', name: 'Dancer', role: 'ranged', color: '#E2B0AF' },

  // Casters
  { id: 25, abbreviation: 'BLM', name: 'Black Mage', role: 'caster', color: '#A579D6' },
  { id: 27, abbreviation: 'SMN', name: 'Summoner', role: 'caster', color: '#2D9B78' },
  { id: 35, abbreviation: 'RDM', name: 'Red Mage', role: 'caster', color: '#E87B7B' },
  { id: 36, abbreviation: 'BLU', name: 'Blue Mage', role: 'caster', color: '#6A8FD1' },
  { id: 42, abbreviation: 'PCT', name: 'Pictomancer', role: 'caster', color: '#FC92E1' },
] as const satisfies readonly JobDefinition[];

export type Job = (typeof JOBS)[number]['abbreviation'];

export const JOB_BY_ID: ReadonlyMap<number, JobDefinition> = new Map(
  JOBS.map((job) => [job.id, job]),
);

export const JOB_BY_ABBREVIATION: ReadonlyMap<string, JobDefinition> = new Map(
  JOBS.map((job) => [job.abbreviation, job]),
);

export function normalizeJobAbbreviation(value: unknown): Job | undefined {
  if (typeof value !== 'string') return undefined;

  const normalized = value.trim().toUpperCase();
  if (!normalized) return undefined;

  const definition = JOB_BY_ABBREVIATION.get(normalized);
  // The map is built only from the literal job table above, so its
  // abbreviation is always a member of the `Job` union.
  return definition?.abbreviation as Job | undefined;
}

export function normalizeJobId(value: unknown): Job | undefined {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return JOB_BY_ID.get(value)?.abbreviation as Job | undefined;
  }

  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    return JOB_BY_ID.get(Number(value))?.abbreviation as Job | undefined;
  }

  return undefined;
}

export function getJobDefinition(job: Job | undefined): JobDefinition | undefined {
  return job ? JOB_BY_ABBREVIATION.get(job) : undefined;
}

export function getJobRole(job: Job | undefined): JobRole {
  return getJobDefinition(job)?.role ?? 'unknown';
}

export const JOB_ROLE_LABELS: Record<JobRole, string> = {
  tank: 'Tank',
  healer: 'Healer',
  melee: 'Melee DPS',
  ranged: 'Physical Ranged DPS',
  caster: 'Caster DPS',
  unknown: 'Unknown role',
};
