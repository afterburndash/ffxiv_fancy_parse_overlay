import type {
  ConnectionStatus,
  DataSource,
  SimulationState,
} from '@/core/models/combat';
import type { EncounterViewModel } from './encounterSummary';

/** Presentation-neutral tone; each presentation maps it to its own classes. */
export type StatusTone = 'idle' | 'warning' | 'success' | 'danger';

const CONNECTION: Record<ConnectionStatus, { label: string; tone: StatusTone }> = {
  idle: { label: 'Idle', tone: 'idle' },
  loading: { label: 'Connecting', tone: 'warning' },
  waiting: { label: 'Waiting', tone: 'warning' },
  connected: { label: 'Live', tone: 'success' },
  stale: { label: 'Stale', tone: 'warning' },
  disconnected: { label: 'Offline', tone: 'danger' },
  unavailable: { label: 'Unavailable', tone: 'danger' },
  simulation: { label: 'Local sim', tone: 'warning' },
};

export function connectionLabel(status: ConnectionStatus): string {
  return CONNECTION[status].label;
}

export function connectionTone(status: ConnectionStatus): StatusTone {
  return CONNECTION[status].tone;
}

type CombatState = 'active' | 'ended' | 'idle';

export function combatStateLabel(
  summary: Pick<EncounterViewModel, 'active' | 'durationMs'>,
  simulation: Pick<SimulationState, 'phase'> | null = null,
): { label: string; state: CombatState } {
  if (simulation?.phase === 'complete' || summary.active === false) {
    return { label: 'Encounter ended', state: 'ended' };
  }
  if (summary.active === true || simulation?.phase === 'running') {
    return { label: 'In combat', state: 'active' };
  }
  if (summary.durationMs !== undefined) {
    return { label: 'Encounter', state: 'idle' };
  }
  return { label: 'Awaiting data', state: 'idle' };
}

export function sourceLabel(
  source: DataSource | null,
  isSimulated: boolean,
): string {
  if (isSimulated) return 'Synthetic encounter';
  return source === 'live' ? 'ACT / OverlayPlugin' : 'No data source';
}

/** True when a live page has no OverlayPlugin connection and needs setup steps. */
export function needsActSetup(
  status: ConnectionStatus,
  isSimulated: boolean,
): boolean {
  return !isSimulated && (status === 'unavailable' || status === 'disconnected');
}

export function emptyRosterMessage(
  status: ConnectionStatus,
  isSimulated: boolean,
  surface: 'overlay' | 'dashboard' = 'dashboard',
): { title: string; detail: string } {
  if (needsActSetup(status, isSimulated)) {
    return {
      title: 'No live data',
      detail:
        surface === 'overlay'
          ? 'Add overlay.html as a URL overlay in OverlayPlugin, then start ACT.'
          : 'Connect ACT with the steps below.',
    };
  }
  if (isSimulated) {
    return {
      title: 'Preparing synthetic party',
      detail: 'The simulated pull starts immediately.',
    };
  }
  if (status === 'stale') {
    return {
      title: 'No live data',
      detail: 'Check OverlayPlugin and reconnect from settings.',
    };
  }
  if (status === 'loading' || status === 'waiting') {
    return {
      title: 'Connecting to ACT',
      detail: 'Waiting for OverlayPlugin data.',
    };
  }
  return {
    title: 'Waiting for combat data',
    detail: 'Start a pull in FFXIV. ACT sends one snapshot per second.',
  };
}
