import type { DataSource, SimulationSpeed } from '@/core/models/combat';
import type { CombatSource } from '@/core/models/events';
import { createId } from '@/lib/id';
import { OverlayPluginAdapter } from '@/integrations/overlayplugin';
import { detectOverlayEnvironment } from '@/integrations/overlayplugin/events';
import { getSimulationFixture } from '@/mocks/fixtures/encounters';
import { useCombatStore } from '@/store/combatStore';
import { useSettingsStore } from '@/store/settingsStore';
import { resolveSourceMode, type SourceResolution } from './sourceResolution';

export interface CombatSessionControllerOptions {
  scope?: Window;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Owns the active combat source and its lifecycle.
 *
 * React components only read Zustand state and call controller commands. They
 * never register OverlayPlugin listeners or touch the simulation engine
 * directly, which keeps the integration boundary in one place.
 */
export class CombatSessionController {
  private readonly scope: Window;
  private source: CombatSource | null = null;
  private unsubscribe: (() => void) | null = null;
  private activeMode: DataSource | null = null;
  private started = false;
  private generation = 0;

  constructor(options: CombatSessionControllerOptions = {}) {
    this.scope = options.scope ?? window;
  }

  getResolution(): SourceResolution {
    return resolveSourceMode({
      preference: useSettingsStore.getState().sourcePreference,
      search: this.scope.location.search,
      overlayAvailable: detectOverlayEnvironment(this.scope).inOverlay,
    });
  }

  getActiveMode(): DataSource | null {
    return this.activeMode;
  }

  async start(): Promise<void> {
    if (this.started) return;

    this.started = true;
    await this.activate(this.getResolution().mode);
  }

  stop(): void {
    if (!this.started && this.source === null) return;

    this.started = false;
    this.generation += 1;
    this.teardownSource();
    this.activeMode = null;
    useCombatStore.getState().resetSession();
  }

  /** Recreate the active source, preserving the current resolution. */
  async reconnect(): Promise<void> {
    if (!this.started) {
      await this.start();
      return;
    }

    await this.activate(this.getResolution().mode);
  }

  /** Apply a newly saved data-source preference. */
  async applySourcePreference(): Promise<void> {
    if (!this.started) return;

    const resolution = this.getResolution();
    if (resolution.mode === this.activeMode && this.source !== null) return;

    await this.activate(resolution.mode);
  }

  async selectSimulationScenario(scenarioId: string): Promise<void> {
    useSettingsStore.getState().setSimulationScenario(scenarioId);

    if (this.activeMode === 'simulation' && this.started) {
      await this.activate('simulation', { resetHistory: true });
    }
  }

  pauseSimulation(): void {
    this.source?.simulationControls?.pause();
  }

  resumeSimulation(): void {
    this.source?.simulationControls?.resume();
  }

  restartSimulation(): void {
    this.source?.simulationControls?.restart();
  }

  setSimulationSpeed(speed: SimulationSpeed): void {
    useSettingsStore.getState().setSimulationSpeed(speed);
    this.source?.simulationControls?.setSpeed(speed);
  }

  private async activate(
    mode: DataSource,
    options: { resetHistory?: boolean } = {},
  ): Promise<void> {
    const generation = ++this.generation;
    const preserveHistory =
      this.activeMode === mode && options.resetHistory !== true;
    this.teardownSource();

    const store = useCombatStore.getState();
    store.resetSession({ preserveHistory });
    store.setSource(mode);
    if (mode === 'live' && !preserveHistory) store.restorePullHistory();
    this.activeMode = mode;

    const source = await this.createSource(mode);
    // A newer activate() or stop() ran while the simulation chunk loaded.
    if (generation !== this.generation) return;
    this.source = source;

    this.unsubscribe = source.subscribe((event) => {
      if (generation !== this.generation) return;
      useCombatStore.getState().applyEvent(event);
    });

    try {
      await source.start();
    } catch (error) {
      if (generation !== this.generation) return;

      console.error('[Session] Combat source failed to start.', error);
      useCombatStore.getState().applyEvent({
        type: 'warning',
        warning: {
          id: createId('warning'),
          at: Date.now(),
          eventType: 'Session',
          message: `Combat source failed to start: ${errorMessage(error)}`,
          details: error,
        },
      });
      useCombatStore.getState().applyEvent({
        type: 'connection',
        connection: {
          status: 'unavailable',
          transport: mode === 'simulation' ? 'simulation' : 'unknown',
          receivedEvents: 0,
          message: `The ${mode} source could not start. ${errorMessage(error)}`,
        },
      });
    }
  }

  private async createSource(mode: DataSource): Promise<CombatSource> {
    if (mode === 'simulation') {
      // Loaded on demand so live overlays never download the simulation engine.
      const { SimulationSource } = await import('@/mocks/simulation');
      const settings = useSettingsStore.getState();
      const fixture = getSimulationFixture(settings.simulationScenarioId);

      return new SimulationSource(fixture, {
        speed: settings.simulationSpeed,
      });
    }

    return new OverlayPluginAdapter({
      scope: this.scope,
      // Every log line type is recorded only while the diagnostics sheet is open;
      // party-diagnostic lines (death recaps) are always recorded.
      shouldCaptureLogDetails: () =>
        useCombatStore.getState().logCaptureEnabled,
    });
  }

  private teardownSource(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;

    if (this.source) {
      try {
        this.source.stop();
      } catch (error) {
        console.warn('[Session] Combat source failed to stop cleanly.', error);
      }
      this.source = null;
    }
  }
}
