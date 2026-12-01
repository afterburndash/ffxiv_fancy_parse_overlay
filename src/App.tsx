import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { SIMULATION_SCENARIOS } from '@/mocks/fixtures/encounters';
import { sessionController } from '@/services';
import { useSettingsStore } from '@/store/settingsStore';
import { openPageInNewWindow } from '@/lib/pages';
import { DiagnosticsSheet } from '@/features/diagnostics/DiagnosticsSheet';
import { DpsTrendCard } from '@/features/overlay/DpsTrendChart';
import { EncounterHeader } from '@/features/overlay/EncounterHeader';
import { EncounterStats } from '@/features/overlay/EncounterStats';
import { PartyList } from '@/features/overlay/PartyList';
import { PlayerFocus } from '@/features/overlay/PlayerFocus';
import { SimulationDock } from '@/features/overlay/SimulationDock';
import { useDashboardViewModel } from '@/features/overlay/useOverlayViewModel';
import { SettingsSheet } from '@/features/settings/SettingsSheet';
import { useSettingsSync } from '@/features/settings/useSettingsSync';
import { cn } from '@/lib/utils';
import { APP_VERSION } from '@/config/app';

// Non-default presentations load on demand to keep the Standard path small.
const GraphicRealismDashboard = lazy(() =>
  import('@/features/graphic-realism/GraphicRealismDashboard').then((m) => ({
    default: m.GraphicRealismDashboard,
  })),
);
const ReadoutDashboard = lazy(() =>
  import('@/features/readout/ReadoutDashboard').then((m) => ({
    default: m.ReadoutDashboard,
  })),
);
const CockpitDashboard = lazy(() =>
  import('@/features/cockpit/CockpitDashboard').then((m) => ({
    default: m.CockpitDashboard,
  })),
);

export default function App() {
  const vm = useDashboardViewModel();
  const {
    summary,
    partyView,
    connection,
    simulation,
    trendPoints,
    trendPreviousPulls,
    reviewingCompletedPull,
    clearPullHistory,
    source,
    isSimulated,
  } = vm;

  const visualMode = useSettingsStore((state) => state.visualMode);
  const theme = useSettingsStore((state) => state.theme);
  const layout = useSettingsStore((state) => state.layout);
  const showHps = useSettingsStore((state) => state.showHps);
  const showDamagePercent = useSettingsStore((state) => state.showDamagePercent);
  const showDamageTaken = useSettingsStore((state) => state.showDamageTaken);
  const showDeaths = useSettingsStore((state) => state.showDeaths);
  const showDamageBars = useSettingsStore((state) => state.showDamageBars);
  const showTrend = useSettingsStore((state) => state.showTrend);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  useSettingsSync();

  // Presentation choice is separate from transport detection: the dashboard
  // can use `?OVERLAY_WS=` for live data and still remain the full dashboard.
  const overlayMode = useMemo(
    () => new URLSearchParams(window.location.search).get('overlay') === '1',
    [],
  );

  useEffect(() => {
    document.documentElement.dataset.overlay = overlayMode ? 'true' : 'false';
    return () => {
      document.documentElement.dataset.overlay = 'false';
    };
  }, [overlayMode]);

  useEffect(() => {
    void sessionController.start();
    return () => sessionController.stop();
  }, []);

  useEffect(() => {
    document.title = summary.title
      ? `${summary.title} · FFXIV Combat Companion`
      : 'FFXIV Combat Companion';
  }, [summary.title]);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const closeDiagnostics = useCallback(() => setDiagnosticsOpen(false), []);

  const scenarioName =
    SIMULATION_SCENARIOS.find(
      (scenario) => scenario.id === simulation?.scenarioId,
    )?.name ?? 'Synthetic encounter';

  const dockVisible = isSimulated && simulation !== null;

  return (
    <div className={cn('relative min-h-screen', overlayMode && 'min-h-0')}>
      {visualMode === 'graphic-realism' ? (
        <Suspense fallback={null}>
        <GraphicRealismDashboard
          vm={vm}
          settings={{
            layout,
            theme,
            showHps,
            showDamagePercent,
            showDamageTaken,
            showDeaths,
            showDamageBars,
            showTrend,
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenDiagnostics={() => setDiagnosticsOpen(true)}
          onOpenCompactOverlay={() => openPageInNewWindow('overlay.html')}
          docked={dockVisible}
        />
        </Suspense>
      ) : visualMode === 'cockpit' ? (
        <Suspense fallback={null}>
        <CockpitDashboard
          vm={vm}
          settings={{ layout, theme, showDamagePercent, showDamageBars, showTrend }}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenDiagnostics={() => setDiagnosticsOpen(true)}
          onOpenCompactOverlay={() => openPageInNewWindow('overlay.html')}
          onPause={() => sessionController.pauseSimulation()}
          onResume={() => sessionController.resumeSimulation()}
          onRestart={() => sessionController.restartSimulation()}
          onSpeedChange={(speed) => sessionController.setSimulationSpeed(speed)}
        />
        </Suspense>
      ) : visualMode === 'readout' ? (
        <Suspense fallback={null}>
        <ReadoutDashboard
          vm={vm}
          settings={{
            layout,
            theme,
            showHps,
            showDamagePercent,
            showDamageTaken,
            showDeaths,
            showDamageBars,
            showTrend,
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenDiagnostics={() => setDiagnosticsOpen(true)}
          onOpenCompactOverlay={() => openPageInNewWindow('overlay.html')}
          onPause={() => sessionController.pauseSimulation()}
          onResume={() => sessionController.resumeSimulation()}
          onRestart={() => sessionController.restartSimulation()}
          onSpeedChange={(speed) => sessionController.setSimulationSpeed(speed)}
        />
        </Suspense>
      ) : (
      <main
        id="main"
        className={cn(
          'relative mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-5 sm:px-6 sm:py-7',
          overlayMode && 'max-w-4xl gap-3 px-3 py-3',
          dockVisible && 'pb-28 sm:pb-24',
        )}
      >
        <EncounterHeader
          summary={summary}
          connection={connection}
          source={source}
          simulation={simulation}
          isSimulated={isSimulated}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenDiagnostics={() => setDiagnosticsOpen(true)}
          onOpenCompactOverlay={() => openPageInNewWindow('overlay.html')}
        />

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.85fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            <PartyList
              rows={partyView.rows}
              layout={layout}
              showDamagePercent={showDamagePercent}
              showDeaths={showDeaths}
              showDamageBars={showDamageBars}
              isSimulated={isSimulated}
              connectionStatus={connection.status}
            />

            {layout === 'expanded' && showTrend ? (
              <DpsTrendCard
                points={trendPoints}
                previousPulls={trendPreviousPulls}
                durationMs={summary.durationMs}
                theme={theme}
                reviewingCompletedPull={reviewingCompletedPull}
                onClearHistory={clearPullHistory}
              />
            ) : null}
          </div>

          <aside className="flex min-w-0 flex-col gap-4">
            <PlayerFocus
              player={partyView.localPlayer}
              showDamageTaken={showDamageTaken}
              showDeaths={showDeaths}
            />

            <EncounterStats
              summary={summary}
              showDeaths={showDeaths}
            />
          </aside>
        </div>

        {!overlayMode ? (
          <footer className="mt-1 flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] text-faint">
            <span>FFXIV Combat Companion · Prototype</span>
            <span>
              {isSimulated
                ? 'Synthetic data — not a real encounter'
                : 'Read-only ACT / OverlayPlugin integration'}{' '}
              · v{APP_VERSION}
            </span>
          </footer>
        ) : null}
      </main>
      )}

      {dockVisible && visualMode !== 'readout' && visualMode !== 'cockpit' ? (
        <SimulationDock
          simulation={simulation}
          scenarioName={scenarioName}
          onPause={() => sessionController.pauseSimulation()}
          onResume={() => sessionController.resumeSimulation()}
          onRestart={() => sessionController.restartSimulation()}
          onSpeedChange={(speed) => sessionController.setSimulationSpeed(speed)}
        />
      ) : null}

      <SettingsSheet open={settingsOpen} onClose={closeSettings} />
      <DiagnosticsSheet open={diagnosticsOpen} onClose={closeDiagnostics} />
    </div>
  );
}
