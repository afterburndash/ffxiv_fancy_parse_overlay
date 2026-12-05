import { z } from 'zod';
import { PERSISTED_PULL_LIMIT, PULL_HISTORY_STORAGE_KEY } from '@/config/app';
import type { PullHistoryEntry } from '@/core/models/combat';

const optionalNumber = z.number().optional();

const pullHistorySchema = z.array(
  z.object({
    encounterId: z.string(),
    title: z.string().optional(),
    zoneName: z.string().optional(),
    durationMs: z.number(),
    completedAt: z.number(),
    points: z.array(
      z.object({
        elapsedMs: z.number(),
        raidDps: optionalNumber,
        personalDps: optionalNumber,
        raidDamage: optionalNumber,
        personalDamage: optionalNumber,
        members: z
          .array(
            z.object({
              name: z.string(),
              job: z.string().optional(),
              dps: optionalNumber,
              damage: optionalNumber,
            }),
          )
          .optional(),
        receivedAt: z.number(),
      }),
    ),
  }),
);

/**
 * Read saved live pulls. Missing, corrupt, or unreadable storage yields `[]`.
 *
 * Live encounter IDs restart at `live-1` with every adapter session, so saved
 * pulls get IDs of their own; otherwise a new pull would replace a saved one.
 */
export function loadPullHistory(
  storage: Storage | undefined = globalThis.localStorage,
): PullHistoryEntry[] {
  try {
    const raw = storage?.getItem(PULL_HISTORY_STORAGE_KEY);
    if (!raw) return [];

    const parsed = pullHistorySchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      console.warn('[PullHistory] Ignoring malformed saved pull history.');
      return [];
    }

    // Job strings were written by this app from normalized jobs.
    return (parsed.data as PullHistoryEntry[])
      .slice(-PERSISTED_PULL_LIMIT)
      .map((entry, index) => ({
        ...entry,
        encounterId: `saved-${entry.completedAt}-${index}`,
      }));
  } catch (error) {
    console.warn('[PullHistory] Could not read saved pull history.', error);
    return [];
  }
}

/** Save the most recent live pulls; an empty list removes the saved copy. */
export function savePullHistory(
  entries: readonly PullHistoryEntry[],
  storage: Storage | undefined = globalThis.localStorage,
): void {
  try {
    if (entries.length === 0) {
      storage?.removeItem(PULL_HISTORY_STORAGE_KEY);
      return;
    }
    storage?.setItem(
      PULL_HISTORY_STORAGE_KEY,
      JSON.stringify(entries.slice(-PERSISTED_PULL_LIMIT)),
    );
  } catch (error) {
    // Quota exceeded or storage disabled: keep the in-memory history only.
    console.warn('[PullHistory] Could not save pull history.', error);
  }
}
