import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { MonitorPlay } from 'lucide-react';
import { detectOverlayEnvironment } from '@/integrations/overlayplugin/events';
import { sessionController } from '@/services';
import { useSettingsStore } from '@/store/settingsStore';
import { useOverlayViewModel } from '@/features/overlay/useOverlayViewModel';
import { useSettingsSync } from '@/features/settings/useSettingsSync';
import { CompactOverlay } from '@/features/compact/CompactOverlay';

// Only the Standard overlay is in the initial bundle; the rest load on demand.
const CompactSettingsSheet = lazy(() =>
  import('@/features/compact/CompactSettingsSheet').then((m) => ({
    default: m.CompactSettingsSheet,
  })),
);
const GRCompactOverlay = lazy(() =>
  import('@/features/graphic-realism/GRCompactOverlay').then((m) => ({
    default: m.GRCompactOverlay,
  })),
);
const ReadoutOverlay = lazy(() =>
  import('@/features/readout/ReadoutOverlay').then((m) => ({
    default: m.ReadoutOverlay,
  })),
);
const CockpitOverlay = lazy(() =>
  import('@/features/cockpit/CockpitOverlay').then((m) => ({
    default: m.CockpitOverlay,
  })),
);

/**
 * Compact overlay entry point.
 *
 * Loaded from `overlay.html`, this page is intended to be the URL used by ACT /
 * OverlayPlugin. Inside an overlay it renders on a transparent background. When
 * opened in a normal browser it shows a preview backdrop and setup hint.
 */
export default function OverlayApp() {
  const {
    summary,
    partyView,
    connection,
    simulation,
    isSimulated,
  } = useOverlayViewModel();

  const visualMode = useSettingsStore((state) => state.visualMode);
  const overlayShowShare = useSettingsStore((state) => state.overlayShowShare);
  const overlayShowBars = useSettingsStore((state) => state.overlayShowBars);
  const overlayShowFooter = useSettingsStore((state) => state.overlayShowFooter);
  const overlayFont = useSettingsStore((state) => state.overlayFont);
  const overlayTextSize = useSettingsStore(
    (state) => state.overlayTextSize,
  );
  const overlayDensity = useSettingsStore((state) => state.overlayDensity);
  const overlayBackgroundOpacity = useSettingsStore(
    (state) => state.overlayBackgroundOpacity,
  );
  const overlayBarOpacity = useSettingsStore(
    (state) => state.overlayBarOpacity,
  );
  const overlayChromeOpacity = useSettingsStore(
    (state) => state.overlayChromeOpacity,
  );
  const overlayView = useSettingsStore((state) => state.overlayView);
  const overlaySplitNames = useSettingsStore(
    (state) => state.overlaySplitNames,
  );
  const setOverlayView = useSettingsStore((state) => state.setOverlayView);

  const [settingsOpen, setSettingsOpen] = useState(false);
  useSettingsSync();

  const overlayMode = useMemo(
    () =>
      new URLSearchParams(window.location.search).get('overlay') === '1' ||
      detectOverlayEnvironment().inOverlay,
    [],
  );

  useEffect(() => {
    document.documentElement.dataset.font = overlayFont;
    document.documentElement.dataset.textSize = overlayTextSize;
    document.documentElement.dataset.density = overlayDensity;
  }, [overlayFont, overlayTextSize, overlayDensity]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty(
      '--ol-bg-opacity',
      String(overlayBackgroundOpacity / 100),
    );
    root.style.setProperty(
      '--ol-chrome-opacity',
      String(overlayChromeOpacity / 100),
    );
  }, [overlayBackgroundOpacity, overlayChromeOpacity]);

  useEffect(() => {
    document.documentElement.dataset.overlay = overlayMode ? 'true' : 'false';
  }, [overlayMode]);

  useEffect(() => {
    void sessionController.start();
    return () => sessionController.stop();
  }, []);

  useEffect(() => {
    document.title = summary.title
      ? `${summary.title} · Combat Overlay`
      : 'Combat Overlay';
  }, [summary.title]);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const presentationProps = {
    summary,
    rows: partyView.rows,
    connection,
    simulation,
    isSimulated,
    showShare: overlayShowShare,
    showBars: overlayShowBars,
    barOpacity: Math.min(1, Math.max(0, overlayBarOpacity / 100)),
    showFooter: overlayShowFooter,
    onOpenSettings: () => setSettingsOpen(true),
    onPause: () => sessionController.pauseSimulation(),
    onResume: () => sessionController.resumeSimulation(),
    onRestart: () => sessionController.restartSimulation(),
  };

  return (
    <div className={overlayMode ? 'overlay-mode' : 'overlay-preview'}>
      <div
        className={
          overlayMode ? 'overlay-mode-inner' : 'overlay-preview-inner'
        }
      >
        {!overlayMode ? (
          <div className="overlay-preview-label">
            <MonitorPlay aria-hidden="true" />
            Compact overlay preview
          </div>
        ) : null}

        <Suspense fallback={null}>
          {visualMode === 'graphic-realism' ? (
            <GRCompactOverlay {...presentationProps} />
          ) : visualMode === 'cockpit' ? (
            <CockpitOverlay {...presentationProps} />
          ) : visualMode === 'readout' ? (
            <ReadoutOverlay {...presentationProps} />
          ) : (
            <CompactOverlay
              {...presentationProps}
              view={overlayView}
              splitNames={overlaySplitNames}
              onToggleView={() =>
                setOverlayView(overlayView === 'split' ? 'table' : 'split')
              }
            />
          )}
        </Suspense>

        {!overlayMode ? (
          <p className="overlay-preview-hint">
            Use <code>overlay.html</code> as the ACT/OverlayPlugin URL. Inside an
            overlay the page background is transparent and the panel is sized
            for the game window.
          </p>
        ) : null}
      </div>

      {settingsOpen ? (
        <Suspense fallback={null}>
          <CompactSettingsSheet open onClose={closeSettings} />
        </Suspense>
      ) : null}
    </div>
  );
}
