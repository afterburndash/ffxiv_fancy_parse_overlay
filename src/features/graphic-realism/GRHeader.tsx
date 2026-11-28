import { Activity, PanelsTopLeft, Settings2 } from 'lucide-react';
import type {
  ConnectionState,
  DataSource,
  SimulationState,
} from '@/core/models/combat';
import type { EncounterViewModel } from '@/core/combat/encounterSummary';
import { formatDuration } from '@/lib/format';
import { GRStatus } from './GRStatus';
import { connectionStatus } from './connectionMeta';
import type { GRStatusTone } from './GRStatusTone';

interface GRHeaderProps {
  summary: EncounterViewModel;
  connection: ConnectionState;
  source: DataSource | null;
  simulation: SimulationState | null;
  isSimulated: boolean;
  onOpenSettings: () => void;
  onOpenDiagnostics: () => void;
  onOpenCompactOverlay: () => void;
}

function combatState(
  summary: EncounterViewModel,
  simulation: SimulationState | null,
): { label: string; tone: GRStatusTone } {
  if (simulation?.phase === 'complete' || summary.active === false) {
    return { label: 'Encounter ended', tone: 'idle' };
  }
  if (summary.active === true || simulation?.phase === 'running') {
    return { label: 'In combat', tone: 'active' };
  }
  if (summary.durationMs !== undefined) {
    return { label: 'Encounter', tone: 'idle' };
  }
  return { label: 'Awaiting data', tone: 'idle' };
}

export function GRHeader({
  summary,
  connection,
  source,
  simulation,
  isSimulated,
  onOpenSettings,
  onOpenDiagnostics,
  onOpenCompactOverlay,
}: GRHeaderProps) {
  const connectionMeta = connectionStatus(connection.status);
  const combat = combatState(summary, simulation);
  const sourceLabel = isSimulated
    ? 'SYNTHETIC SOURCE'
    : source === 'live'
      ? 'ACT / OVERLAYPLUGIN'
      : 'NO DATA SOURCE';

  return (
    <header className="gr-masthead">
      <div className="gr-masthead__identity">
        <div className="gr-mark" aria-hidden="true">
          CC
        </div>
        <div className="gr-masthead__copy">
          <div className="gr-kicker">
            FFXIV <span aria-hidden="true">/</span> Combat telemetry
          </div>
          <h1 className="gr-title">{summary.title ?? 'Awaiting encounter'}</h1>
          <div className="gr-masthead__meta">
            <span>{summary.zoneName ?? 'Zone unknown'}</span>
            <span aria-hidden="true">·</span>
            <span>{sourceLabel}</span>
            {isSimulated ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="gr-sim-note">Simulated</span>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="gr-masthead__readouts">
        <div className="gr-readout">
          <span className="gr-label">Elapsed</span>
          <strong className="gr-readout__value">
            {formatDuration(summary.durationMs)}
          </strong>
        </div>
        <div className="gr-masthead__statuses">
          <GRStatus
            label={combat.label}
            tone={combat.tone}
            title="Encounter state"
          />
          <GRStatus
            label={connectionMeta.label}
            tone={connectionMeta.tone}
            title={connection.message ?? `Transport: ${connection.transport}`}
          />
        </div>
        <div className="gr-masthead__actions">
          <button
            type="button"
            className="gr-icon-button"
            aria-label="Open compact overlay"
            title="Open compact overlay"
            onClick={onOpenCompactOverlay}
          >
            <PanelsTopLeft aria-hidden="true" />
          </button>
          <button
            type="button"
            className="gr-icon-button"
            aria-label="Open settings"
            title="Settings"
            onClick={onOpenSettings}
          >
            <Settings2 aria-hidden="true" />
          </button>
          <button
            type="button"
            className="gr-icon-button"
            aria-label="Open diagnostics"
            title="Diagnostics"
            onClick={onOpenDiagnostics}
          >
            <Activity aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
