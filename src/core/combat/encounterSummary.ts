import type {
  DpsMemberPoint,
  DpsPoint,
  EncounterSnapshot,
} from '@/core/models/combat';
import { isLimitBreakName } from '@/core/models/combat';

export interface EncounterViewModel {
  title?: string;
  zoneName?: string;
  durationMs?: number;
  active?: boolean;
  totalDamage?: number;
  totalHealing?: number;
  raidDps?: number;
  raidHps?: number;
  deaths?: number;
  playerCount: number;
}

function sumIfComplete(
  values: readonly (number | undefined)[],
): number | undefined {
  if (values.length === 0) return undefined;
  if (values.some((value) => value === undefined)) return undefined;
  return values.reduce<number>((total, value) => total + (value ?? 0), 0);
}

function resolveTotalDamage(snapshot: EncounterSnapshot | null): number | undefined {
  if (!snapshot) return undefined;
  if (snapshot.totalDamage !== undefined) return snapshot.totalDamage;
  return sumIfComplete(snapshot.combatants.map((combatant) => combatant.damage));
}

function resolveTotalHealing(snapshot: EncounterSnapshot | null): number | undefined {
  if (!snapshot) return undefined;
  if (snapshot.totalHealing !== undefined) return snapshot.totalHealing;
  return sumIfComplete(snapshot.combatants.map((combatant) => combatant.healing));
}

function resolveRate(
  provided: number | undefined,
  total: number | undefined,
  durationMs: number | undefined,
): number | undefined {
  if (provided !== undefined) return provided;
  if (total === undefined || durationMs === undefined || durationMs <= 0) {
    return undefined;
  }
  return total / (durationMs / 1000);
}

export function buildEncounterSummary(
  snapshot: EncounterSnapshot | null,
): EncounterViewModel {
  if (!snapshot) {
    return { playerCount: 0 };
  }

  const totalDamage = resolveTotalDamage(snapshot);
  const totalHealing = resolveTotalHealing(snapshot);
  const deaths =
    snapshot.deaths ??
    sumIfComplete(snapshot.combatants.map((combatant) => combatant.deaths));

  return {
    title: snapshot.title,
    zoneName: snapshot.zoneName,
    durationMs: snapshot.durationMs,
    active: snapshot.active,
    totalDamage,
    totalHealing,
    raidDps: resolveRate(snapshot.raidDps, totalDamage, snapshot.durationMs),
    raidHps: resolveRate(snapshot.raidHps, totalHealing, snapshot.durationMs),
    deaths,
    // Limit Break is a damage row, not a party member.
    playerCount: snapshot.combatants.filter(
      (combatant) => !isLimitBreakName(combatant.name),
    ).length,
  };
}

/**
 * Convert a snapshot into a bounded chart point. Returns `undefined` when the
 * source has not provided enough information to plot either metric.
 *
 * Raid DPS may be reported or derived from totals; personal DPS comes from the
 * local player's combatant row and uses the same damage/duration fallback as the
 * party view model. Missing metrics stay undefined rather than becoming zero.
 */
export function buildDpsPoint(
  snapshot: EncounterSnapshot,
  primaryPlayerName?: string,
): DpsPoint | undefined {
  if (snapshot.durationMs === undefined || snapshot.durationMs <= 0) {
    return undefined;
  }

  const summary = buildEncounterSummary(snapshot);
  const raidDps = summary.raidDps;
  const raidDamage = summary.totalDamage;
  const durationSeconds = snapshot.durationMs / 1000;
  const primaryNormalized = primaryPlayerName
    ?.trim()
    .toLocaleLowerCase('en-US');

  let personalDps: number | undefined;
  let personalDamage: number | undefined;
  if (primaryPlayerName) {
    const exact = snapshot.combatants.find(
      (candidate) =>
        candidate.name.trim().toLocaleLowerCase('en-US') === primaryNormalized,
    );
    // ACT may expose the local combatant as "YOU" rather than the character
    // name used by ChangePrimaryPlayer and PartyChanged.
    const combatant =
      exact ??
      snapshot.combatants.find(
        (candidate) =>
          candidate.name.trim().toLocaleLowerCase('en-US') === 'you',
      );

    personalDamage = combatant?.damage;
    personalDps =
      combatant?.dps ??
      (combatant?.damage !== undefined
        ? combatant.damage / durationSeconds
        : undefined);
  }

  // Keep one entry per job-bearing combatant. Jobless pets and summons are
  // excluded, and ACT's local-player "YOU" alias is mapped to the real name.
  const membersByName = new Map<string, DpsMemberPoint>();
  for (const combatant of snapshot.combatants) {
    if (!combatant.job) continue;

    const normalized = combatant.name.trim().toLocaleLowerCase('en-US');
    const name =
      primaryNormalized && normalized === 'you' && primaryPlayerName
        ? primaryPlayerName
        : combatant.name;
    const key = name.trim().toLocaleLowerCase('en-US');
    const damage = combatant.damage;
    const member: DpsMemberPoint = {
      name,
      job: combatant.job,
      dps:
        combatant.dps ??
        (damage !== undefined ? damage / durationSeconds : undefined),
      damage,
    };

    const existing = membersByName.get(key);
    if (
      !existing ||
      (member.damage ?? -1) >= (existing.damage ?? -1)
    ) {
      membersByName.set(key, member);
    }
  }

  if (raidDps === undefined && personalDps === undefined) return undefined;

  return {
    elapsedMs: snapshot.durationMs,
    raidDps,
    personalDps,
    raidDamage,
    personalDamage,
    members: [...membersByName.values()],
    receivedAt: snapshot.receivedAt,
  };
}
