import { FlaskConical, Settings2, Swords } from 'lucide-react';
import type { ConnectionState, ConnectionStatus } from '@/core/models/combat';
import type { EncounterViewModel } from '@/core/combat/encounterSummary';
import { formatDuration } from '@/lib/format';

interface CompactHeaderProps {
  summary: EncounterViewModel;
  connection: ConnectionState;
  isSimulated: boolean;
  onOpenSettings: () => void;
}

type Tone = 'success' | 'warning' | 'danger' | 'faint';

const CONNECTION_META: Record<
  ConnectionStatus,
  { label: string; tone: Tone }
> = {
  idle: { label: 'Idle', tone: 'faint' },
  loading: { label: 'Wait', tone: 'warning' },
  waiting: { label: 'Wait', tone: 'warning' },
  connected: { label: 'Live', tone: 'success' },
  stale: { label: 'Stale', tone: 'warning' },
  disconnected: { label: 'Offline', tone: 'danger' },
  unavailable: { label: 'Offline', tone: 'danger' },
  simulation: { label: 'Local', tone: 'warning' },
};

function subtitleFor(
  summary: EncounterViewModel,
  isSimulated: boolean,
): string {
  if (summary.title === undefined && summary.playerCount === 0) {
    return 'Waiting for combat data';
  }

  const parts = [
    summary.zoneName ?? 'Zone unknown',
    summary.playerCount > 0 ? `${summary.playerCount} members` : null,
    summary.active === true
      ? 'In combat'
      : summary.active === false
        ? 'Ended'
        : isSimulated
          ? 'Synthetic pull'
          : null,
  ];

  return parts.filter((part): part is string => part !== null).join(' · ');
}

export function CompactHeader({
  summary,
  connection,
  isSimulated,
  onOpenSettings,
}: CompactHeaderProps) {
  const status = CONNECTION_META[connection.status];

  return (
    <header className="ol-header">
      <div
        className={
          summary.active === true ? 'ol-brand is-active' : 'ol-brand'
        }
      >
        <Swords aria-hidden="true" />
      </div>

      <div className="ol-heading">
        <div className="ol-title-row">
          <h1 className="ol-title">{summary.title ?? 'Awaiting encounter'}</h1>
          {isSimulated ? (
            <span className="ol-sim" title="Synthetic encounter data">
              <FlaskConical aria-hidden="true" />
              Sim
            </span>
          ) : null}
        </div>
        <p className="ol-subtitle">{subtitleFor(summary, isSimulated)}</p>
      </div>

      <div className="ol-status">
        <div className="ol-duration">{formatDuration(summary.durationMs)}</div>
        <div
          className={`ol-connection tone-${status.tone}`}
          title={connection.message ?? `Transport: ${connection.transport}`}
        >
          <span className="ol-connection-dot" aria-hidden="true" />
          {status.label}
        </div>
      </div>

      <button
        type="button"
        className="ol-settings-button"
        aria-label="Overlay settings"
        title="Overlay settings"
        onClick={onOpenSettings}
      >
        <Settings2 aria-hidden="true" />
      </button>
    </header>
  );
}
