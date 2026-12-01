import type { ConnectionState, SimulationState } from '@/core/models/combat';
import type { EncounterViewModel } from '@/core/combat/encounterSummary';
import type { PartyRow } from '@/core/combat/partyViewModel';
import type { NameStyle } from '@/core/combat/displayName';
import type { OverlayView } from '@/store/settingsStore';
import { CompactFooter } from './CompactFooter';
import { CompactHeader } from './CompactHeader';
import { CompactPartyList } from './CompactPartyList';
import { CompactSplitView } from './CompactSplitView';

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
  /** `split` pairs a slim ladder with the DPS chart. */
  view?: OverlayView;
  splitNames?: NameStyle;
  onToggleView?: () => void;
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
  view = 'table',
  splitNames = 'short',
  onToggleView,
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
          view={view}
          onToggleView={onToggleView}
          onOpenSettings={onOpenSettings}
        />

        {view === 'split' ? (
          <CompactSplitView
            rows={rows}
            connection={connection}
            isSimulated={isSimulated}
            showBars={showBars}
            barOpacity={barOpacity}
            nameStyle={splitNames}
            durationMs={summary.durationMs}
          />
        ) : (
          <CompactPartyList
            rows={rows}
            connection={connection}
            isSimulated={isSimulated}
            showShare={showShare}
            showBars={showBars}
            barOpacity={barOpacity}
          />
        )}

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
