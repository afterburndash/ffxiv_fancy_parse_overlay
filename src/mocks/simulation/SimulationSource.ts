import type {
  ConnectionState,
  SimulationSpeed,
} from '@/core/models/combat';
import type {
  CombatSource,
  DomainEvent,
  DomainEventListener,
  SimulationControls,
} from '@/core/models/events';
import type { SimulatedEncounterFixture } from '@/mocks/fixtures/encounters/types';
import {
  SimulationEngine,
  type SimulationEngineOptions,
} from './SimulationEngine';

/**
 * Simulation source implementing the same boundary as the live OverlayPlugin
 * adapter. The UI and session controller cannot tell which source is active
 * except through the explicit `source` and connection state labels.
 */
export class SimulationSource implements CombatSource {
  readonly kind = 'simulation' as const;
  readonly simulationControls: SimulationControls;

  private readonly listeners = new Set<DomainEventListener>();
  private readonly engine: SimulationEngine;
  private readonly unsubscribeEngine: () => void;
  private started = false;

  constructor(
    fixture: SimulatedEncounterFixture,
    options: SimulationEngineOptions = {},
  ) {
    this.engine = new SimulationEngine(fixture, options);
    this.unsubscribeEngine = this.engine.subscribe((event) => {
      this.emit(event);
    });

    this.simulationControls = {
      pause: () => this.engine.pause(),
      resume: () => this.engine.resume(),
      restart: () => this.engine.restart(),
      setSpeed: (speed: SimulationSpeed) => this.engine.setSpeed(speed),
    };
  }

  subscribe(listener: DomainEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start(): Promise<void> {
    if (this.started) return Promise.resolve();
    this.started = true;

    this.emit({
      type: 'connection',
      connection: this.createConnection(),
    });

    this.engine.start();
    return Promise.resolve();
  }

  stop(): void {
    this.started = false;
    this.engine.stop();
    this.unsubscribeEngine();
  }

  private createConnection(): ConnectionState {
    return {
      status: 'simulation',
      transport: 'simulation',
      message: 'Synthetic encounter data. No ACT connection is used.',
      receivedEvents: 0,
    };
  }

  private emit(event: DomainEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (error) {
        console.error('[Simulation] Domain event listener failed.', error);
      }
    }
  }
}
