import { lazy, Suspense } from 'react';
import type { PartyRow } from '@/core/combat/partyViewModel';
import type { NameStyle } from '@/core/combat/displayName';
import type { ConnectionState } from '@/core/models/combat';
import { CompactSplitList } from './CompactSplitList';

// The chart and its controls load on demand so the table view stays light.
const CompactTrendPanel = lazy(() =>
  import('./CompactTrendPanel').then((m) => ({ default: m.CompactTrendPanel })),
);

interface CompactSplitViewProps {
  rows: readonly PartyRow[];
  connection: ConnectionState;
  isSimulated: boolean;
  showBars: boolean;
  barOpacity: number;
  nameStyle: NameStyle;
  durationMs?: number;
}

/** Slim DPS ladder on the left, the dashboard's DPS trend on the right. */
export function CompactSplitView({ durationMs, ...list }: CompactSplitViewProps) {
  return (
    <div className="ol-split" data-testid="compact-split">
      <CompactSplitList {...list} />
      <Suspense fallback={<div className="ol-trend" />}>
        <CompactTrendPanel durationMs={durationMs} />
      </Suspense>
    </div>
  );
}
