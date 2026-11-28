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
  ConnectionStatus,
  DataSource,
  SimulationState,
} from '@/core/models/combat';
import type { EncounterViewModel } from '@/core/combat/encounterSummary';
import { formatDuration } from '@/lib/format';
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

interface ConnectionMeta {
  label: string;
  dotClass: string;
  textClass: string;
}

const CONNECTION_META: Record<ConnectionStatus, ConnectionMeta> = {
  idle: { label: 'Idle', dotClass: 'bg-faint', textClass: 'text-faint' },
  loading: {
    label: 'Connecting',
    dotClass: 'bg-warning',
    textClass: 'text-warning',
  },
  waiting: {
    label: 'Waiting',
    dotClass: 'bg-warning',
    textClass: 'text-warning',
  },
  connected: {
    label: 'Live',
    dotClass: 'bg-success',
    textClass: 'text-success',
  },
  stale: {
    label: 'Stale',
    dotClass: 'bg-warning',
    textClass: 'text-warning',
  },
  disconnected: {
    label: 'Offline',
    dotClass: 'bg-danger',
    textClass: 'text-danger',
  },
  unavailable: {
    label: 'Unavailable',
    dotClass: 'bg-danger',
    textClass: 'text-danger',
  },
  simulation: {
    label: 'Local sim',
    dotClass: 'bg-warning',
    textClass: 'text-warning',
  },
};

function resolveCombatLabel(
  summary: EncounterViewModel,
  simulation: SimulationState | null,
): { label: string; active: boolean; complete: boolean } {
  if (simulation?.phase === 'complete') {
    return { label: 'Encounter complete', active: false, complete: true };
  }

  if (summary.active === true || simulation?.phase === 'running') {
    return { label: 'In combat', active: true, complete: false };
  }

  if (summary.active === false) {
    return { label: 'Encounter ended', active: false, complete: true };
  }

  if (summary.durationMs !== undefined) {
    return { label: 'Encounter', active: false, complete: false };
  }

  return { label: 'Awaiting data', active: false, complete: false };
}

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
  const connectionMeta = CONNECTION_META[connection.status];
  const combat = resolveCombatLabel(summary, simulation);
  const zoneName = summary.zoneName ?? 'Zone unknown';
  const sourceLabel = isSimulated
    ? 'Synthetic encounter'
    : source === 'live'
      ? 'ACT / OverlayPlugin'
      : 'No data source';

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
            <span>{sourceLabel}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-black/20 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em]',
            connectionMeta.textClass,
          )}
          title={connection.message ?? `Transport: ${connection.transport}`}
        >
          <span
            aria-hidden="true"
            className={cn(
              'size-1.5 rounded-full',
              connectionMeta.dotClass,
              connection.status === 'connected' && 'animate-pulse-soft',
            )}
          />
          {connectionMeta.label}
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
                  combat.active
                    ? 'animate-pulse-soft bg-accent text-accent'
                    : combat.complete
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
