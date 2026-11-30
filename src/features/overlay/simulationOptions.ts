import type { SimulationSpeed, SimulationState } from '@/core/models/combat';
import { formatSpeed } from '@/lib/format';

export const PHASE_LABELS: Record<SimulationState['phase'], string> = {
  idle: 'Preparing',
  running: 'In progress',
  paused: 'Paused',
  complete: 'Complete',
};

export const SPEED_OPTIONS = ([1, 2, 4, 8] as const).map((speed) => ({
  value: String(speed) as `${SimulationSpeed}`,
  label: formatSpeed(speed),
  ariaLabel: `Set simulation speed to ${speed} times`,
}));
