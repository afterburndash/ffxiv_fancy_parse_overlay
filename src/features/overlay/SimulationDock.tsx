import {
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { SimulationSpeed, SimulationState } from '@/core/models/combat';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { formatDuration, formatSpeed } from '@/lib/format';
import { useNow } from './useNow';

interface SimulationDockProps {
  simulation: SimulationState;
  scenarioName: string;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onSpeedChange: (speed: SimulationSpeed) => void;
}

const PHASE_LABELS: Record<SimulationState['phase'], string> = {
  idle: 'Preparing',
  running: 'In progress',
  paused: 'Paused',
  complete: 'Complete',
};

const SPEED_OPTIONS = ([1, 2, 4, 8] as const).map((speed) => ({
  value: String(speed) as `${SimulationSpeed}`,
  label: formatSpeed(speed),
  ariaLabel: `Set simulation speed to ${speed} times`,
}));

export function SimulationDock({
  simulation,
  scenarioName,
  onPause,
  onResume,
  onRestart,
  onSpeedChange,
}: SimulationDockProps) {
  const countdownActive =
    simulation.phase === 'complete' && simulation.nextPullAt !== undefined;
  const now = useNow(500, countdownActive);
  const secondsUntilNextPull = countdownActive
    ? Math.max(0, Math.ceil(((simulation.nextPullAt ?? now) - now) / 1_000))
    : undefined;

  const progress =
    simulation.durationMs > 0
      ? Math.min(100, (simulation.elapsedMs / simulation.durationMs) * 100)
      : 0;

  const timingLabel =
    secondsUntilNextPull !== undefined
      ? `Next pull in ${secondsUntilNextPull}s`
      : `${PHASE_LABELS[simulation.phase]} · ${formatDuration(simulation.elapsedMs)} / ${formatDuration(simulation.durationMs)}`;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-5 sm:pb-4">
      <div className="pointer-events-auto relative mx-auto flex max-w-3xl flex-wrap items-center gap-2.5 overflow-hidden rounded-2xl border border-warning/25 bg-surface/95 px-3 py-2.5 shadow-[0_24px_70px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:gap-3 sm:px-4">
        <Badge variant="warning" className="shrink-0">
          <FlaskConical className="size-3" aria-hidden="true" />
          Simulated
        </Badge>

        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-medium text-foreground">
            {scenarioName}
          </div>
          <div className="tabular mt-0.5 truncate text-[10px] text-faint">
            {timingLabel}
          </div>
        </div>

        <Segmented
          value={String(simulation.speed) as `${SimulationSpeed}`}
          options={SPEED_OPTIONS}
          onChange={(value) => onSpeedChange(Number(value) as SimulationSpeed)}
          ariaLabel="Simulation speed"
          size="xs"
          className="shrink-0"
        />

        <div className="flex shrink-0 items-center gap-1">
          {simulation.phase === 'paused' ? (
            <Button
              variant="secondary"
              size="icon-sm"
              aria-label="Resume simulation"
              title="Resume"
              onClick={onResume}
            >
              <Play className="size-3.5" />
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="icon-sm"
              aria-label="Pause simulation"
              title="Pause"
              disabled={simulation.phase !== 'running'}
              onClick={onPause}
            >
              <Pause className="size-3.5" />
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Restart simulation"
            title="Restart"
            onClick={onRestart}
          >
            <RotateCcw className="size-3.5" />
          </Button>
        </div>

        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-0.5 bg-warning/15"
        >
          <div
            className="h-full bg-warning/70 transition-[width] duration-500 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
