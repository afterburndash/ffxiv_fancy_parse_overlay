import { useDungeonRunToggle } from './useDungeonRunToggle';
import {
  Activity,
  FlaskConical,
  MapPin,
  PanelsTopLeft,
  Settings2,
  Swords,
} from 'lucide-react';
import type {
  ConnectionState,
  DataSource,
  SimulationState,
} from '@/core/models/combat';
import type { EncounterViewModel } from '@/core/combat/encounterSummary';
import { formatDuration } from '@/lib/format';
import {
  combatStateLabel,
  connectionLabel,
  connectionTone,
  sourceLabel,
  type StatusTone,
} from '@/core/combat/statusView';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface EncounterHeaderProps {
  summary: EncounterViewModel;
  connection: ConnectionState;
  source: DataSource | null;
  simulation: SimulationState | null;
  isSimulated: boolean;
  onOpenSettings: () => void;
  onOpenDiagnostics: () => void;
  onOpenCompactOverlay: () => void;
}

const TONE_CLASSES: Record<StatusTone, { dot: string; text: string }> = {
  idle: { dot: 'bg-faint', text: 'text-faint' },
  warning: { dot: 'bg-warning', text: 'text-warning' },
  success: { dot: 'bg-success', text: 'text-success' },
  danger: { dot: 'bg-danger', text: 'text-danger' },
};

export function EncounterHeader({
  summary,
  connection,
  source,
  simulation,
  isSimulated,
  onOpenSettings,
  onOpenDiagnostics,
  onOpenCompactOverlay,
}: EncounterHeaderProps) {
  const runToggle = useDungeonRunToggle();
  const toneClasses = TONE_CLASSES[connectionTone(connection.status)];
  const combat = combatStateLabel(summary, simulation);
  const zoneName = summary.zoneName ?? 'Zone unknown';

  return (
    <header className="animate-rise-in flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3.5">
        <div className="relative flex size-11 shrink-0 items-center justify-center rounded-xl border border-accent/25 bg-accent/[0.08] text-accent shadow-[0_0_44px_-14px_var(--accent)]">
          <Swords className="size-5" aria-hidden="true" />
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="section-label">Combat Companion</span>
            {isSimulated ? (
              <Badge variant="warning">
                <FlaskConical className="size-3" aria-hidden="true" />
                Simulation
              </Badge>
            ) : null}
          </div>

          <h1 className="mt-1 truncate text-xl font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">
            {summary.title ?? 'Awaiting encounter'}
          </h1>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3 text-faint" aria-hidden="true" />
              {zoneName}
            </span>
            <span className="text-faint" aria-hidden="true">
              ·
            </span>
            <span>{sourceLabel(source, isSimulated)}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-black/20 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em]',
            toneClasses.text,
          )}
          title={connection.message ?? `Transport: ${connection.transport}`}
        >
          <span
            aria-hidden="true"
            className={cn(
              'size-1.5 rounded-full',
              toneClasses.dot,
              connection.status === 'connected' && 'animate-pulse-soft',
            )}
          />
          {connectionLabel(connection.status)}
        </span>

        <div className="panel-quiet flex items-center gap-3 px-3 py-1.5">
          <div>
            <div className="section-label">Duration</div>
            <div className="tabular mt-1 text-base font-semibold leading-none text-foreground">
              {formatDuration(summary.durationMs)}
            </div>
          </div>

          <div className="h-8 w-px bg-border/70" aria-hidden="true" />

          <div>
            <div className="section-label">State</div>
            <div className="mt-1 flex items-center gap-1.5 text-xs font-medium leading-none text-foreground">
              <span
                aria-hidden="true"
                className={cn(
                  'size-1.5 rounded-full',
                  combat.state === 'active'
                    ? 'animate-pulse-soft bg-accent text-accent'
                    : combat.state === 'ended'
                      ? 'bg-success'
                      : 'bg-faint',
                )}
              />
              {combat.label}
            </div>
          </div>
        </div>

        <Button
          variant="ghost"
          size="icon"
          aria-label="Open compact overlay"
          title="Open compact overlay"
          onClick={onOpenCompactOverlay}
        >
          <PanelsTopLeft className="size-4" />
        </Button>
        {runToggle.available ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={runToggle.label}
            title={runToggle.label}
            onClick={runToggle.toggle}
          >
            <runToggle.Icon className="size-4" />
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open settings"
          title="Settings"
          onClick={onOpenSettings}
        >
          <Settings2 className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open diagnostics"
          title="Diagnostics"
          onClick={onOpenDiagnostics}
        >
          <Activity className="size-4" />
        </Button>
      </div>
    </header>
  );
}
