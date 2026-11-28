import type { ConnectionState, SimulationState } from '@/core/models/combat';
import type { EncounterViewModel } from '@/core/combat/encounterSummary';
import type { PartyRow } from '@/core/combat/partyViewModel';
import { CompactFooter } from './CompactFooter';
import { CompactHeader } from './CompactHeader';
import { CompactPartyList } from './CompactPartyList';

export interface CompactOverlayProps {
  summary: EncounterViewModel;
  rows: readonly PartyRow[];
  connection: ConnectionState;
  simulation: SimulationState | null;
  isSimulated: boolean;
  showShare: boolean;
  showBars: boolean;
  showFooter: boolean;
  /** 0–1 multiplier for damage-bar shading. */
  barOpacity?: number;
  onOpenSettings: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
}

/**
 * The actual in-game overlay surface.
 *
 * Styled with the dedicated plain-CSS overlay stylesheet so it also works in
 * OverlayPlugin's older embedded Chromium, which ignores Tailwind 4's cascade
 * layers and color-mix() declarations.
 */
export function CompactOverlay({
  summary,
  rows,
  connection,
  simulation,
  isSimulated,
  showShare,
  showBars,
  showFooter,
  barOpacity = 1,
  onOpenSettings,
  onPause,
  onResume,
  onRestart,
}: CompactOverlayProps) {
  return (
    <section
      data-testid="compact-overlay"
      aria-label="Compact combat overlay"
      className="ol-panel"
    >
      <div className="ol-panel-glow" aria-hidden="true" />
      <div className="ol-panel-accent" aria-hidden="true" />

      <div className="ol-panel-body">
        <CompactHeader
          summary={summary}
          connection={connection}
          isSimulated={isSimulated}
          onOpenSettings={onOpenSettings}
        />

        <CompactPartyList
          rows={rows}
          connection={connection}
          isSimulated={isSimulated}
          showShare={showShare}
          showBars={showBars}
          barOpacity={barOpacity}
        />

        {showFooter ? (
          <CompactFooter
            rowCount={rows.length}
            raidDps={summary.raidDps}
            isSimulated={isSimulated}
            simulation={simulation}
            onPause={onPause}
            onResume={onResume}
            onRestart={onRestart}
          />
        ) : null}
      </div>
    </section>
  );
}
