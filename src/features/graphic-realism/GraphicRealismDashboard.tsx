import type { DashboardViewModel } from '@/features/overlay/useOverlayViewModel';
import type { LayoutMode, ThemeId } from '@/store/settingsStore';
import { GRHeader } from './GRHeader';
import { GRRoster } from './GRRoster';
import { GRLocalPlayer } from './GRLocalPlayer';
import { GREncounterSummary } from './GREncounterSummary';
import { GRTelemetry } from './GRTelemetry';

interface GraphicRealismDashboardProps {
  vm: DashboardViewModel;
  settings: {
    layout: LayoutMode;
    theme: ThemeId;
    showHps: boolean;
    showDamagePercent: boolean;
    showDamageTaken: boolean;
    showDeaths: boolean;
    showDamageBars: boolean;
    showTrend: boolean;
  };
  onOpenSettings: () => void;
  onOpenDiagnostics: () => void;
  onOpenCompactOverlay: () => void;
  docked?: boolean;
}

/**
 * Theme-specific presentation shell. It consumes the same view model as the
 * Standard dashboard and performs no combat calculations of its own.
 */
export function GraphicRealismDashboard({
  vm,
  settings,
  onOpenSettings,
  onOpenDiagnostics,
  onOpenCompactOverlay,
  docked = false,
}: GraphicRealismDashboardProps) {
  const {
    summary,
    partyView,
    connection,
    source,
    simulation,
    isSimulated,
    trendPoints,
    trendPreviousPulls,
    trendDurationMs,
    reviewingCompletedPull,
    clearPullHistory,
  } = vm;

  return (
    <div className={docked ? 'gr-root gr-root--docked' : 'gr-root'}>
      <main id="main" className="gr-shell">
        <GRHeader
          summary={summary}
          connection={connection}
          source={source}
          simulation={simulation}
          isSimulated={isSimulated}
          onOpenSettings={onOpenSettings}
          onOpenDiagnostics={onOpenDiagnostics}
          onOpenCompactOverlay={onOpenCompactOverlay}
        />

        <div className="gr-body">
          <GRRoster
            rows={partyView.rows}
            showHps={settings.showHps}
            showDamagePercent={settings.showDamagePercent}
            showDeaths={settings.showDeaths}
            showDamageBars={settings.showDamageBars}
            isSimulated={isSimulated}
            connectionStatus={connection.status}
          />

          <aside className="gr-aside">
            <GRLocalPlayer
              player={partyView.localPlayer}
              showHps={settings.showHps}
              showDamageTaken={settings.showDamageTaken}
              showDeaths={settings.showDeaths}
            />
            <GREncounterSummary
              summary={summary}
              showHps={settings.showHps}
              showDeaths={settings.showDeaths}
            />
          </aside>
        </div>

        {settings.layout === 'expanded' && settings.showTrend ? (
          <GRTelemetry
            points={trendPoints}
            previousPulls={trendPreviousPulls}
            durationMs={trendDurationMs}
            theme={settings.theme}
            reviewingCompletedPull={reviewingCompletedPull}
            onClearHistory={clearPullHistory}
          />
        ) : null}

        <footer className="gr-footer">
          <span>FFXIV Combat Companion · Graphic Realism</span>
          <span>
            {isSimulated
              ? 'Synthetic data — not a real encounter'
              : 'Read-only ACT / OverlayPlugin integration'}
            <span aria-hidden="true"> · </span>
            Experimental presentation
          </span>
        </footer>
      </main>
    </div>
  );
}
