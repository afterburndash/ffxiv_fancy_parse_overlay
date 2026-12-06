import { DungeonRunToggle } from '@/features/overlay/DungeonRunToggle';
import { Activity, PanelsTopLeft, Settings2 } from 'lucide-react';
import type {
  ConnectionState,
  DataSource,
  SimulationState,
} from '@/core/models/combat';
import type { EncounterViewModel } from '@/core/combat/encounterSummary';
import { formatDuration } from '@/lib/format';
import { GRStatus } from './GRStatus';
import {
  combatStateLabel,
  connectionLabel,
  connectionTone,
  sourceLabel,
} from '@/core/combat/statusView';
import { grTone } from './GRStatusTone';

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
  const combat = combatStateLabel(summary, simulation);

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
            <span>{sourceLabel(source, isSimulated).toUpperCase()}</span>
            {isSimulated ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="gr-sim-note">Simulation</span>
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
            tone={combat.state === 'active' ? 'active' : 'idle'}
            title="Encounter state"
          />
          <GRStatus
            label={connectionLabel(connection.status)}
            tone={grTone(connectionTone(connection.status))}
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
          <DungeonRunToggle className="gr-icon-button" />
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
