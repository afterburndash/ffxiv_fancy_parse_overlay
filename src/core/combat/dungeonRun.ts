import type {
  CombatantSnapshot,
  CompletedPull,
  EncounterSnapshot,
  PartyMember,
} from '@/core/models/combat';

/** Every pull completed since entering one dungeon instance. */
export interface DungeonRun {
  /** Zone-change time; identifies this visit. */
  startedAt: number;
  zoneName?: string;
  pulls: readonly CompletedPull[];
}

/**
 * Add or replace (same encounter re-archived) a completed pull in the run.
 * A pull that started before the run's zone change is ignored: ACT often ends
 * the previous duty's encounter only after the next zone has loaded.
 */
export function addRunPull(run: DungeonRun, pull: CompletedPull): DungeonRun {
  const startedAt = pull.completedAt - (pull.snapshot.durationMs ?? 0);
  if (startedAt < run.startedAt) return run;
  const id = pull.snapshot.encounterId;
  return {
    ...run,
    pulls: [...run.pulls.filter((p) => p.snapshot.encounterId !== id), pull],
  };
}

function sum(values: readonly (number | undefined)[]): number | undefined {
  let total: number | undefined;
  for (const value of values) {
    if (value !== undefined) total = (total ?? 0) + value;
  }
  return total;
}

function perSecond(
  amount: number | undefined,
  durationMs: number | undefined,
): number | undefined {
  return amount === undefined || !durationMs ? undefined : amount / (durationMs / 1000);
}

/**
 * Combine the run's pulls (plus the in-progress one, if any) into a single
 * snapshot. Amounts are summed; rates are recomputed over the summed combat
 * time (downtime between pulls is excluded). Per-pull percentages such as crit
 * rate and trailing-window DPS cannot be combined and are left undefined.
 */
export function combineDungeonRun(
  run: DungeonRun,
  live: EncounterSnapshot | null,
  liveParty: readonly PartyMember[],
): { snapshot: EncounterSnapshot; party: readonly PartyMember[] } | undefined {
  const snapshots = run.pulls.map((pull) => pull.snapshot);
  if (
    live?.active === true &&
    !snapshots.some((s) => s.encounterId === live.encounterId)
  ) {
    snapshots.push(live);
  }
  if (snapshots.length === 0) return undefined;

  const durationMs = sum(snapshots.map((s) => s.durationMs));
  const byName = new Map<string, CombatantSnapshot[]>();
  for (const snapshot of snapshots) {
    for (const combatant of snapshot.combatants) {
      byName.set(combatant.name, [...(byName.get(combatant.name) ?? []), combatant]);
    }
  }

  const combatants = [...byName.values()].map((entries): CombatantSnapshot => {
    const latest = entries.at(-1)!;
    const damage = sum(entries.map((c) => c.damage));
    const healing = sum(entries.map((c) => c.healing));
    const maxHit = entries.reduce<CombatantSnapshot | undefined>(
      (best, c) =>
        c.maxHitAmount !== undefined &&
        (best?.maxHitAmount === undefined || c.maxHitAmount > best.maxHitAmount)
          ? c
          : best,
      undefined,
    );
    return {
      id: latest.id,
      name: latest.name,
      job: latest.job,
      jobId: latest.jobId,
      damage,
      healing,
      dps: perSecond(damage, durationMs),
      hps: perSecond(healing, durationMs),
      damageTaken: sum(entries.map((c) => c.damageTaken)),
      deaths: sum(entries.map((c) => c.deaths)),
      maxHitName: maxHit?.maxHitName,
      maxHitAmount: maxHit?.maxHitAmount,
    };
  });

  const totalDamage = sum(combatants.map((c) => c.damage));
  const totalHealing = sum(combatants.map((c) => c.healing));
  for (const combatant of combatants) {
    if (combatant.damage !== undefined && totalDamage) {
      combatant.damagePercent = (combatant.damage / totalDamage) * 100;
    }
    if (combatant.healing !== undefined && totalHealing) {
      combatant.healingPercent = (combatant.healing / totalHealing) * 100;
    }
  }

  const latest = snapshots.at(-1)!;
  const lastPull = run.pulls.at(-1);
  return {
    snapshot: {
      encounterId: `run-${run.startedAt}`,
      title: `Run total · ${snapshots.length} ${snapshots.length === 1 ? 'pull' : 'pulls'}`,
      zoneName: run.zoneName ?? latest.zoneName,
      durationMs,
      active: live?.active === true,
      totalDamage,
      totalHealing,
      raidDps: perSecond(totalDamage, durationMs),
      raidHps: perSecond(totalHealing, durationMs),
      deaths: sum(snapshots.map((s) => s.deaths)),
      combatants,
      receivedAt: latest.receivedAt,
      source: latest.source,
    },
    party: live?.active === true ? liveParty : (lastPull?.party ?? []),
  };
}
