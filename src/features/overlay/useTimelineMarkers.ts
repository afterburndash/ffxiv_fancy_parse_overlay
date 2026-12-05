import { useMemo } from 'react';
import {
  buildTimelineMarkers,
  type TimelineMarker,
} from '@/core/combat/timelineMarkers';
import { pullEventLog } from '@/store/combatStore';
import { useNow } from './useNow';

const NO_MARKERS: readonly TimelineMarker[] = [];

/**
 * Timeline markers for the current pull. Re-reads the mutable pull log on a
 * one-second tick and recomputes only when its revision changed; disabled
 * callers (the compact overlay) do not tick at all.
 */
export function useTimelineMarkers(enabled: boolean): readonly TimelineMarker[] {
  useNow(1_000, enabled);
  const revision = enabled ? pullEventLog.revision : -1;

  return useMemo(() => {
    if (revision < 0) return NO_MARKERS;
    return buildTimelineMarkers(pullEventLog.current);
  }, [revision]);
}
