import { SIMULATION_AUTO_RESTART_MS } from '@/config/app';
import type {
  CombatantSnapshot,
  EncounterSnapshot,
  SimulationPhase,
  SimulationSpeed,
  SimulationState,
} from '@/core/models/combat';
import type { DomainEvent, DomainEventListener } from '@/core/models/events';
import { getJobDefinition, type Job } from '@/core/models/jobs';
import { parseLogLine } from '@/core/events/logLineParser';
import { createId } from '@/lib/id';
import type {
  SimulatedActor,
  SimulatedEncounterFixture,
  SimulationWindow,
} from '@/mocks/fixtures/encounters/types';

interface ActorRuntime {
  actor: SimulatedActor;
  damage: number;
  healing: number;
  damageTaken: number;
  deaths: number;
  alive: boolean;
  /** Cumulative damage after each simulated second, index 0 = pull start. */
  damageBySecond: number[];
}

export interface SimulationEngineOptions {
  speed?: SimulationSpeed;
  now?: () => number;
  autoRestartMs?: number;
  seed?: number;
}

function hash32(seed: number, index: number, second: number): number {
  let hash =
    seed ^
    Math.imul(index + 1, 0x9e3779b1) ^
    Math.imul(second + 1, 0x85ebca6b);

  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
  return (hash ^ (hash >>> 16)) >>> 0;
}

/** Deterministic ±8% variance so changing DPS is visible without randomness. */
function jitterFor(seed: number, index: number, second: number): number {
  const hash = hash32(seed, index, second);
  return 0.92 + (hash % 161) / 1000;
}

const SIMULATED_MAX_HP = 100_000;

/** Two-minute party buffs each simulated job casts at burst start (status ID hex, name). */
const SIMULATED_RAID_BUFFS: Partial<Record<Job, readonly (readonly [string, string])[]>> = {
  DRG: [['312', 'Battle Litany']],
  MNK: [['4A1', 'Brotherhood']],
  BRD: [['8D', 'Battle Voice'], ['B94', 'Radiant Finale']],
  PCT: [['E65', 'Starry Muse']],
};

/** Encode a damage amount as a line 21 effect value (cactbot "Ability Damage"). */
function encodeDamageValue(amount: number): string {
  const value =
    amount <= 0xffff
      ? amount * 0x10000
      : ((amount >>> 8) & 0xff) * 0x1000000 +
        (amount & 0xff) * 0x10000 +
        0x4000 +
        ((amount >>> 16) & 0xff);
  return value.toString(16).toUpperCase();
}

function multiplierAt(
  windows: readonly SimulationWindow[],
  elapsedMs: number,
): number {
  for (const window of windows) {
    if (elapsedMs >= window.startMs && elapsedMs < window.endMs) {
      return window.multiplier;
    }
  }
  return 1;
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Mirrors ACT `Last10DPS`: damage over the trailing (up to) 10 seconds. */
function last10Dps(damageBySecond: readonly number[]): number | undefined {
  const back = Math.min(10, damageBySecond.length - 1);
  if (back <= 0) return undefined;
  const last = damageBySecond.length - 1;
  return ((damageBySecond[last] ?? 0) - (damageBySecond[last - back] ?? 0)) / back;
}

/**
 * Deterministic, timer-driven encounter simulation.
 *
 * One simulated second is always applied at a time, even at 4× or 8× speed, so
 * the same fixture and seed produce the same damage and event sequence
 * regardless of playback speed. Tests can use fake timers or call `tick()`
 * directly.
 */
export class SimulationEngine {
  private readonly fixture: SimulatedEncounterFixture;
  private readonly listeners = new Set<DomainEventListener>();
  private readonly now: () => number;
  private readonly autoRestartMs: number;
  private readonly seed: number;

  private speed: SimulationSpeed;
  private phase: SimulationPhase = 'idle';
  private elapsedMs = 0;
  private runNumber = 0;
  private runSeed = 0;
  private encounterId = '';
  private actors: ActorRuntime[] = [];
  private nextPullAt: number | undefined;
  private tickTimer: ReturnType<typeof setInterval> | undefined;
  private restartTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    fixture: SimulatedEncounterFixture,
    options: SimulationEngineOptions = {},
  ) {
    this.fixture = fixture;
    this.speed = options.speed ?? 1;
    this.now = options.now ?? Date.now;
    this.autoRestartMs = options.autoRestartMs ?? SIMULATION_AUTO_RESTART_MS;
    this.seed = options.seed ?? fixture.seed;
  }

  subscribe(listener: DomainEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start(): void {
    this.clearTimers();
    this.initializeRun();
    this.startTickTimer();
  }

  stop(): void {
    this.clearTimers();
    this.phase = 'idle';
  }

  pause(): void {
    if (this.phase !== 'running') return;
    this.phase = 'paused';
    this.clearTickTimer();
    this.emitState();
  }

  resume(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'running';
    this.startTickTimer();
    this.emitState();
  }

  restart(): void {
    this.clearTimers();
    this.initializeRun();
    this.startTickTimer();
  }

  setSpeed(speed: SimulationSpeed): void {
    this.speed = speed;
    this.emitState();
  }

  tick(): void {
    if (this.phase !== 'running') return;

    for (let step = 0; step < this.speed; step += 1) {
      this.advanceOneSecond();
      if (this.elapsedMs >= this.fixture.durationMs) {
        this.phase = 'complete';
        break;
      }
    }

    this.emitSnapshot();

    if (this.phase === 'complete') {
      this.finishRun();
    } else {
      this.emitState();
    }
  }

  private initializeRun(): void {
    this.runNumber += 1;
    // Each run is deterministic, but shifts the jitter seed so consecutive pulls
    // differ slightly. Otherwise comparison lines would overlap exactly.
    this.runSeed = this.seed + (this.runNumber - 1) * 7_919;
    this.elapsedMs = 0;
    this.phase = 'running';
    this.nextPullAt = undefined;
    this.encounterId = `${this.fixture.id}#${this.runNumber}`;
    this.actors = this.fixture.actors.map((actor) => ({
      actor,
      damage: 0,
      healing: 0,
      damageTaken: 0,
      deaths: 0,
      alive: true,
      damageBySecond: [0],
    }));

    const now = this.now();

    this.emit({
      type: 'zone',
      zone: {
        id: this.fixture.zoneId,
        name: this.fixture.zoneName,
        changedAt: now,
      },
    });
    this.emit({
      type: 'party',
      members: this.buildParty(),
      receivedAt: now,
    });
    this.emit({
      type: 'primary-player',
      player: { name: this.fixture.primaryPlayerName },
    });
    this.emitState();
    this.emitSnapshot();
  }

  private startTickTimer(): void {
    this.clearTickTimer();
    this.tickTimer = setInterval(() => {
      this.tick();
    }, 1_000);
  }

  private clearTickTimer(): void {
    if (this.tickTimer !== undefined) {
      clearInterval(this.tickTimer);
      this.tickTimer = undefined;
    }
  }

  private clearTimers(): void {
    this.clearTickTimer();
    if (this.restartTimer !== undefined) {
      clearTimeout(this.restartTimer);
      this.restartTimer = undefined;
    }
  }

  private advanceOneSecond(): void {
    if (this.elapsedMs >= this.fixture.durationMs) return;

    const nextElapsed = Math.min(
      this.fixture.durationMs,
      this.elapsedMs + 1_000,
    );
    const second = Math.floor(nextElapsed / 1_000);

    this.actors.forEach((runtime, index) => {
      const actor = runtime.actor;

      if (
        runtime.alive &&
        actor.deathAtMs !== undefined &&
        nextElapsed >= actor.deathAtMs
      ) {
        runtime.alive = false;
        runtime.deaths += 1;
        this.emitDamageTakenLog(actor, 120_000, 18, second);
        this.emitDeathLog(actor);
      } else if (
        !runtime.alive &&
        actor.reviveAtMs !== undefined &&
        nextElapsed >= actor.reviveAtMs
      ) {
        runtime.alive = true;
      }

      if (!runtime.alive) return;

      const jitter = jitterFor(this.runSeed, index, second);
      const burst = multiplierAt(this.fixture.burstWindows, nextElapsed);
      runtime.damage += actor.baseDps * jitter * burst;

      if (actor.baseHps > 0) {
        const healJitter = jitterFor(this.runSeed + 17, index, second);
        const healMultiplier = multiplierAt(
          this.fixture.healingWindows,
          nextElapsed,
        );
        runtime.healing += actor.baseHps * healJitter * healMultiplier;
      }

      runtime.damageTaken += actor.damageTakenPerSecond * jitter;
    });

    this.actors.forEach((runtime) => runtime.damageBySecond.push(runtime.damage));
    this.elapsedMs = nextElapsed;

    if (second % 2 === 0) {
      this.emitAbilityLog(second);
    }

    if (second % 3 === 0) {
      const alive = this.actors.filter((runtime) => runtime.alive);
      const runtime = alive[(second / 3) % alive.length];
      if (runtime) {
        const jitter = jitterFor(this.runSeed + 31, alive.length, second);
        this.emitDamageTakenLog(
          runtime.actor,
          Math.round(runtime.actor.damageTakenPerSecond * 3 * jitter),
          Math.round(55 + (jitter - 0.92) * 250),
          second,
        );
      }
    }

    if (second % 30 === 0) {
      this.emitBossCast(second);
    }

    if (this.isBurstStart(second * 1_000)) {
      this.emitBuffLog();
    }
  }

  private finishRun(): void {
    this.clearTickTimer();
    this.nextPullAt = this.now() + this.autoRestartMs;
    this.emitState();

    if (this.autoRestartMs > 0) {
      this.restartTimer = setTimeout(() => {
        this.restart();
      }, this.autoRestartMs);
    }
  }

  private emitSnapshot(): void {
    const elapsedSeconds = this.elapsedMs / 1_000;
    const totalDamage = sum(this.actors.map((runtime) => runtime.damage));
    const totalHealing = sum(this.actors.map((runtime) => runtime.healing));
    const deaths = sum(this.actors.map((runtime) => runtime.deaths));

    const combatants: CombatantSnapshot[] = this.actors.map((runtime) => ({
      id: runtime.actor.name,
      name: runtime.actor.name,
      job: runtime.actor.job,
      dps: elapsedSeconds > 0 ? runtime.damage / elapsedSeconds : undefined,
      last10Dps: last10Dps(runtime.damageBySecond),
      hps: elapsedSeconds > 0 ? runtime.healing / elapsedSeconds : undefined,
      damage: runtime.damage,
      healing: runtime.healing,
      damageTaken: runtime.damageTaken,
      deaths: runtime.deaths,
      damagePercent:
        totalDamage > 0 ? (runtime.damage / totalDamage) * 100 : undefined,
      healingPercent:
        totalHealing > 0 ? (runtime.healing / totalHealing) * 100 : undefined,
      critRate: 20 + ((runtime.actor.name.length * 3) % 16),
      directHitRate: 24 + ((runtime.actor.name.length * 5) % 20),
      critDirectHitRate:
        ((20 + ((runtime.actor.name.length * 3) % 16)) *
          (24 + ((runtime.actor.name.length * 5) % 20))) /
        100,
      maxHitName: runtime.actor.actions[0],
      maxHitAmount:
        elapsedSeconds > 0
          ? Math.round(
              (runtime.damage / Math.max(1, elapsedSeconds)) *
                (2.4 + (runtime.actor.name.length % 4) * 0.3),
            )
          : undefined,
    }));

    const snapshot: EncounterSnapshot = {
      encounterId: this.encounterId,
      title: this.fixture.title,
      zoneName: this.fixture.zoneName,
      durationMs: this.elapsedMs,
      active: this.phase !== 'complete',
      totalDamage,
      totalHealing,
      raidDps: elapsedSeconds > 0 ? totalDamage / elapsedSeconds : undefined,
      raidHps: elapsedSeconds > 0 ? totalHealing / elapsedSeconds : undefined,
      deaths,
      combatants,
      receivedAt: this.now(),
      source: 'simulation',
    };

    this.emit({ type: 'snapshot', snapshot });
  }

  private emitState(): void {
    const state: SimulationState = {
      running: this.phase === 'running',
      phase: this.phase,
      elapsedMs: this.elapsedMs,
      durationMs: this.fixture.durationMs,
      speed: this.speed,
      scenarioId: this.fixture.id,
      nextPullAt: this.nextPullAt,
    };

    this.emit({ type: 'simulation', state });
  }

  private buildParty() {
    return this.fixture.actors.map((actor) => {
      const definition = getJobDefinition(actor.job);

      return {
        id: actor.actorId,
        name: actor.name,
        job: actor.job,
        jobId: definition?.id,
        inParty: true,
      };
    });
  }

  private isBurstStart(elapsedMs: number): boolean {
    return this.fixture.burstWindows.some(
      (window) => window.startMs === elapsedMs,
    );
  }

  private emitAbilityLog(second: number): void {
    const alive = this.actors.filter((runtime) => runtime.alive);
    if (alive.length === 0) return;

    const runtime = alive[Math.floor(second / 2) % alive.length];
    if (!runtime) return;

    const actor = runtime.actor;
    const actionName =
      actor.actions[second % actor.actions.length] ?? 'Attack';
    const actionId = (
      0x100 +
      ((second * 37 + actor.actorId.length * 11) % 0xe00)
    )
      .toString(16)
      .toUpperCase();

    const timestamp = new Date(this.now()).toISOString();
    const line = [
      '21',
      timestamp,
      actor.actorId,
      actor.name,
      actionId,
      actionName,
      this.fixture.boss.actorId,
      this.fixture.boss.name,
      '0',
      '0',
      ...Array.from({ length: 44 }, () => '0'),
    ];

    this.emitParsedLog(line);
  }

  private emitDamageTakenLog(
    target: SimulatedActor,
    amount: number,
    hpPercent: number,
    second: number,
  ): void {
    const boss = this.fixture.boss;
    const actionName = boss.casts[second % boss.casts.length] ?? 'Attack';
    const effects = ['3', encodeDamageValue(amount)];
    const line = [
      '21',
      new Date(this.now()).toISOString(),
      boss.actorId,
      boss.name,
      '7',
      actionName,
      target.actorId,
      target.name,
      ...effects,
      ...Array.from({ length: 16 - effects.length }, () => '0'),
      String(Math.round((SIMULATED_MAX_HP * hpPercent) / 100)),
      String(SIMULATED_MAX_HP),
      ...Array.from({ length: 28 }, () => '0'),
    ];

    this.emitParsedLog(line);
  }

  private emitBossCast(second: number): void {
    const cast =
      this.fixture.boss.casts[second % this.fixture.boss.casts.length] ??
      'Unknown Cast';
    const target = this.actors[0]?.actor;
    if (!target) return;

    const timestamp = new Date(this.now()).toISOString();
    const line = [
      '20',
      timestamp,
      this.fixture.boss.actorId,
      this.fixture.boss.name,
      (0x200 + (second % 0x200)).toString(16).toUpperCase(),
      cast,
      target.actorId,
      target.name,
      '3.00',
      '0',
      '0',
      '0',
      '0',
    ];

    this.emitParsedLog(line);
  }

  /** Two-minute party buffs: one line 26 per living party member per buff. */
  private emitBuffLog(): void {
    const timestamp = new Date(this.now()).toISOString();
    for (const source of this.actors) {
      if (!source.alive) continue;
      for (const [statusId, name] of SIMULATED_RAID_BUFFS[source.actor.job] ?? []) {
        for (const runtime of this.actors) {
          if (!runtime.alive) continue;
          this.emitParsedLog([
            '26',
            timestamp,
            statusId,
            name,
            '20.00',
            source.actor.actorId,
            source.actor.name,
            runtime.actor.actorId,
            runtime.actor.name,
            '00',
            '100000',
            '100000',
          ]);
        }
      }
    }
  }

  private emitDeathLog(target: SimulatedActor): void {
    const timestamp = new Date(this.now()).toISOString();
    const line = [
      '25',
      timestamp,
      target.actorId,
      target.name,
      this.fixture.boss.actorId,
      this.fixture.boss.name,
    ];

    this.emitParsedLog(line);
  }

  private emitParsedLog(line: readonly string[]): void {
    const result = parseLogLine(
      { line, rawLine: line.join('|') },
      { receivedAt: this.now(), encounterId: this.encounterId },
    );

    if (result.ok) {
      this.emit({ type: 'log-line', event: result.event });
      return;
    }

    console.error('[Simulation] Generated an invalid synthetic log line.', result.reason);
    this.emit({
      type: 'warning',
      warning: {
        id: createId('warning'),
        at: this.now(),
        eventType: 'SimulationLogLine',
        message: result.reason,
      },
    });
  }

  private emit(event: DomainEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (error) {
        console.error('[Simulation] Domain event listener failed.', error);
      }
    }
  }
}
