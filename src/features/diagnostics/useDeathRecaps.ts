import { useMemo } from 'react';
import { buildDeathRecaps, type DeathRecap } from '@/core/combat/deathRecap';
import { useNow } from '@/features/overlay/useNow';
import { pullEventLog } from '@/store/combatStore';

export type DeathRecapScope = 'current' | 'previous';

/**
 * Death recaps for the current or previous pull, newest first.
 *
 * The pull log is mutable and updated at log-line rate, so this re-reads it on
 * a one-second tick and recomputes only when its revision changed.
 */
export function useDeathRecaps(scope: DeathRecapScope): readonly DeathRecap[] {
  useNow(1_000);
  const revision = pullEventLog.revision;

  return useMemo(() => {
    void revision;
    const log = scope === 'current' ? pullEventLog.current : pullEventLog.previous;
    return log ? buildDeathRecaps(log).reverse() : [];
  }, [revision, scope]);
}
