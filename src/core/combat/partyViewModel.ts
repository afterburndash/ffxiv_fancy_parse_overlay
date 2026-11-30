import type {
  CombatantSnapshot,
  EncounterSnapshot,
  PartyMember,
  PrimaryPlayer,
} from '@/core/models/combat';
import { isLimitBreakName, LIMIT_BREAK_NAME } from '@/core/models/combat';
import {
  getJobDefinition,
  getJobRole,
  type Job,
  type JobRole,
} from '@/core/models/jobs';

export interface PartyRow {
  key: string;
  name: string;
  job?: Job;
  jobName: string;
  jobColor?: string;
  role: JobRole;
  isPrimary: boolean;
  hasCombatData: boolean;
  dps?: number;
  /** ACT `Last10DPS`: DPS over the trailing 10 seconds. */
  recentDps?: number;
  hps?: number;
  damage?: number;
  damagePercent?: number;
  healing?: number;
  healingPercent?: number;
  damageTaken?: number;
  deaths?: number;
  /** True when ACT reports at least one death; false when unknown. */
  isDead: boolean;
  critRate?: number;
  directHitRate?: number;
  critDirectHitRate?: number;
  maxHitName?: string;
  maxHitAmount?: number;
  /** Bar width relative to the highest-damage row (0–100). */
  barPercent: number;
}

export interface LocalPlayerViewModel {
  isIdentified: boolean;
  name?: string;
  job?: Job;
  jobName?: string;
  jobColor?: string;
  role: JobRole;
  dps?: number;
  /** ACT `Last10DPS`; undefined when the source does not report it. */
  recentDps?: number;
  hps?: number;
  damagePercent?: number;
  damageTaken?: number;
  deaths?: number;
  hasCombatData: boolean;
}

interface PartyViewModel {
  rows: PartyRow[];
  localPlayer: LocalPlayerViewModel;
  totalDamage?: number;
  totalHealing?: number;
}

interface BuildPartyViewModelOptions {
  snapshot: EncounterSnapshot | null;
  party: readonly PartyMember[];
  primaryPlayer: PrimaryPlayer | null;
}

const EMPTY_LOCAL_PLAYER: LocalPlayerViewModel = {
  isIdentified: false,
  role: 'unknown',
  hasCombatData: false,
};

function normalizeName(name: string): string {
  return name.trim().toLocaleLowerCase('en-US');
}

/** ACT sometimes names the local combatant "YOU" inside CombatData. */
const LOCAL_PLAYER_ALIAS = 'you';

function findCombatant(
  combatantByName: ReadonlyMap<string, CombatantSnapshot>,
  name: string,
  primaryName: string | undefined,
): CombatantSnapshot | undefined {
  const normalized = normalizeName(name);
  const exact = combatantByName.get(normalized);
  if (exact) return exact;

  if (primaryName && normalizeName(primaryName) === normalized) {
    return combatantByName.get(LOCAL_PLAYER_ALIAS);
  }

  return undefined;
}

function derivePercent(
  value: number | undefined,
  total: number | undefined,
): number | undefined {
  if (value === undefined || total === undefined || total <= 0) return undefined;
  return (value / total) * 100;
}

function deriveRate(
  value: number | undefined,
  durationMs: number | undefined,
): number | undefined {
  if (value === undefined || durationMs === undefined || durationMs <= 0) {
    return undefined;
  }
  return value / (durationMs / 1000);
}

function makeRow(
  name: string,
  member: PartyMember | undefined,
  combatant: CombatantSnapshot | undefined,
  snapshot: EncounterSnapshot | null,
  primaryName: string | undefined,
): PartyRow {
  const job = combatant?.job ?? member?.job;
  const definition = getJobDefinition(job);
  const isLimitBreak = isLimitBreakName(name);
  const durationMs = snapshot?.durationMs;

  const damage = combatant?.damage;
  const healing = combatant?.healing;
  const dps = combatant?.dps ?? deriveRate(damage, durationMs);
  const hps = combatant?.hps ?? deriveRate(healing, durationMs);

  return {
    key: member?.id ?? combatant?.id ?? name,
    name,
    job,
    jobName: isLimitBreak
      ? LIMIT_BREAK_NAME
      : (definition?.name ?? 'Unknown job'),
    jobColor: definition?.color,
    role: getJobRole(job),
    isPrimary: primaryName !== undefined && normalizeName(primaryName) === normalizeName(name),
    hasCombatData: combatant !== undefined,
    dps,
    recentDps: combatant?.last10Dps,
    hps,
    damage,
    damagePercent:
      combatant?.damagePercent ?? derivePercent(damage, snapshot?.totalDamage),
    healing,
    healingPercent:
      combatant?.healingPercent ?? derivePercent(healing, snapshot?.totalHealing),
    damageTaken: combatant?.damageTaken,
    deaths: combatant?.deaths,
    isDead: (combatant?.deaths ?? 0) > 0,
    critRate: combatant?.critRate,
    directHitRate: combatant?.directHitRate,
    critDirectHitRate: combatant?.critDirectHitRate,
    maxHitName: combatant?.maxHitName,
    maxHitAmount: combatant?.maxHitAmount,
    barPercent: 0,
  };
}

/**
 * Merge the authoritative party roster from `PartyChanged` with the latest
 * ACT combat snapshot.
 *
 * When a roster is known, roster members and any job-bearing combatants missing
 * from a stale `PartyChanged` are shown. This avoids displaying pets or summoned
 * allies as party members while recovering players that ACT drops from the
 * roster. If no roster is available, the ACT combatant list is used directly.
 *
 * Missing statistics stay `undefined`; the UI renders placeholders rather than
 * zeros. Rates and percentages are derived only when the source values and the
 * encounter totals needed to compute them are present.
 */
export function buildPartyViewModel({
  snapshot,
  party,
  primaryPlayer,
}: BuildPartyViewModelOptions): PartyViewModel {
  const combatantByName = new Map<string, CombatantSnapshot>();

  for (const combatant of snapshot?.combatants ?? []) {
    combatantByName.set(normalizeName(combatant.name), combatant);
  }

  const rosterByName = new Map<string, PartyMember>();
  for (const member of party) {
    if (member.inParty === false) continue;
    rosterByName.set(normalizeName(member.name), member);
  }

  const primaryName = primaryPlayer?.name;
  const names = new Set<string>();

  if (rosterByName.size > 0) {
    for (const normalized of rosterByName.keys()) {
      names.add(normalized);
    }

    // Some ACT/OverlayPlugin versions send `PartyChanged` without a member who
    // is still present in CombatData. Recover job-bearing combatants that are
    // missing from the roster so a full party cannot silently lose a row. The
    // roster-size guard avoids turning a solo/trust session into a fake party,
    // and the job check keeps pets and summons out of the table.
    if (rosterByName.size >= 2) {
      for (const combatant of snapshot?.combatants ?? []) {
        const normalized = normalizeName(combatant.name);
        if (names.has(normalized)) continue;
        if (!combatant.job) continue;
        if (primaryName && normalized === LOCAL_PLAYER_ALIAS) continue;
        names.add(normalized);
      }
    }
  } else {
    for (const combatant of snapshot?.combatants ?? []) {
      const normalized = normalizeName(combatant.name);
      // When the local player is known, their "YOU" entry is mapped onto the
      // primary-player row below instead of becoming a second row named YOU.
      if (primaryName && normalized === LOCAL_PLAYER_ALIAS) continue;
      names.add(normalized);
    }
  }

  // Limit Break deals damage but never appears in PartyChanged. Add it to the
  // table explicitly; the job filter above still keeps pets and summons out.
  for (const combatant of snapshot?.combatants ?? []) {
    if (isLimitBreakName(combatant.name)) {
      names.add(normalizeName(combatant.name));
    }
  }

  if (primaryName) {
    names.add(normalizeName(primaryName));
  }

  const rows: PartyRow[] = [];

  for (const normalizedName of names) {
    const member = rosterByName.get(normalizedName);
    const combatant = findCombatant(
      combatantByName,
      normalizedName,
      primaryName,
    );
    const isPrimaryRow =
      primaryName !== undefined &&
      normalizedName === normalizeName(primaryName);
    const name = isPrimaryRow
      ? (member?.name ?? primaryName)
      : (member?.name ?? combatant?.name);
    if (!name) continue;

    rows.push(makeRow(name, member, combatant, snapshot, primaryName));
  }

  const topDamage = rows.reduce<number | undefined>((highest, row) => {
    if (row.damage === undefined) return highest;
    return highest === undefined ? row.damage : Math.max(highest, row.damage);
  }, undefined);

  for (const row of rows) {
    row.barPercent =
      row.damage !== undefined && topDamage !== undefined && topDamage > 0
        ? Math.min(100, (row.damage / topDamage) * 100)
        : 0;
  }

  rows.sort((left, right) => {
    if (left.damage !== undefined && right.damage !== undefined) {
      if (right.damage !== left.damage) return right.damage - left.damage;
    } else if (left.damage !== undefined) {
      return -1;
    } else if (right.damage !== undefined) {
      return 1;
    }

    if (left.dps !== undefined && right.dps !== undefined && right.dps !== left.dps) {
      return right.dps - left.dps;
    }

    return left.name.localeCompare(right.name);
  });

  const localPlayer = buildLocalPlayer(rows, primaryName, snapshot);

  return {
    rows,
    localPlayer,
    totalDamage: snapshot?.totalDamage,
    totalHealing: snapshot?.totalHealing,
  };
}

function buildLocalPlayer(
  rows: readonly PartyRow[],
  primaryName: string | undefined,
  snapshot: EncounterSnapshot | null,
): LocalPlayerViewModel {
  if (!primaryName) return EMPTY_LOCAL_PLAYER;

  const normalized = normalizeName(primaryName);
  const row = rows.find((candidate) => normalizeName(candidate.name) === normalized);

  if (!row) {
    return {
      isIdentified: true,
      name: primaryName,
      role: 'unknown',
      hasCombatData: false,
    };
  }

  return {
    isIdentified: true,
    name: row.name,
    job: row.job,
    jobName: row.jobName,
    jobColor: row.jobColor,
    role: row.role,
    dps: row.dps,
    recentDps: row.recentDps,
    hps: row.hps,
    damagePercent: row.damagePercent,
    damageTaken: row.damageTaken,
    deaths: row.deaths,
    hasCombatData: row.hasCombatData && snapshot !== null,
  };
}
