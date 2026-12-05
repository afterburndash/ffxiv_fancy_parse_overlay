import { useMemo } from 'react';
import { buildAuraUptime, type AuraUptimeResult } from '@/core/combat/auraUptime';
import { buildDeathRecaps, type DeathRecap } from '@/core/combat/deathRecap';
import type { PullLog } from '@/core/events/pullEventLog';
import { useNow } from '@/features/overlay/useNow';
import { pullEventLog } from '@/store/combatStore';

export type PullScope = 'current' | 'previous';

/**
 * Derive a view from the current or previous pull log.
 *
 * The pull log is mutable and updated at log-line rate, so this re-reads it on
 * a one-second tick and recomputes only when its revision changed. `build` and
 * `empty` must be module-level constants.
 */
function usePullLogView<T>(
  scope: PullScope,
  build: (log: PullLog) => T,
  empty: T,
): T {
  useNow(1_000);
  const revision = pullEventLog.revision;

  return useMemo(() => {
    void revision;
    const log = scope === 'current' ? pullEventLog.current : pullEventLog.previous;
    return log ? build(log) : empty;
  }, [revision, scope, build, empty]);
}

const NO_RECAPS: readonly DeathRecap[] = [];
const newestRecapsFirst = (log: PullLog) => buildDeathRecaps(log).reverse();

/** Death recaps for the current or previous pull, newest first. */
export function useDeathRecaps(scope: PullScope): readonly DeathRecap[] {
  return usePullLogView(scope, newestRecapsFirst, NO_RECAPS);
}

const NO_UPTIME: AuraUptimeResult = { durationMs: undefined, targets: [] };

/** Per-player status uptime for the current or previous pull. */
export function useAuraUptime(scope: PullScope): AuraUptimeResult {
  return usePullLogView(scope, buildAuraUptime, NO_UPTIME);
}
