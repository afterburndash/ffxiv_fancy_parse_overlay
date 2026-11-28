import type { ConnectionStatus } from '@/core/models/combat';
import type { GRStatusTone } from './GRStatusTone';

const TONES: Record<ConnectionStatus, GRStatusTone> = {
  idle: 'idle',
  loading: 'warning',
  waiting: 'warning',
  connected: 'active',
  stale: 'warning',
  disconnected: 'danger',
  unavailable: 'danger',
  simulation: 'warning',
};

const LABELS: Record<ConnectionStatus, string> = {
  idle: 'Idle',
  loading: 'Connecting',
  waiting: 'Waiting',
  connected: 'Live',
  stale: 'Stale',
  disconnected: 'Offline',
  unavailable: 'Unavailable',
  simulation: 'Local sim',
};

export function connectionStatus(status: ConnectionStatus): {
  tone: GRStatusTone;
  label: string;
} {
  return { tone: TONES[status], label: LABELS[status] };
}
