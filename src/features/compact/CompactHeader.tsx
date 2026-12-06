import { DungeonRunToggle } from '@/features/overlay/DungeonRunToggle';
import { Columns2, FlaskConical, Settings2, Swords, Table2 } from 'lucide-react';
import type { ConnectionState } from '@/core/models/combat';
import type { EncounterViewModel } from '@/core/combat/encounterSummary';
import { formatDuration } from '@/lib/format';
import type { OverlayView } from '@/store/settingsStore';
import {
  combatStateLabel,
  connectionLabel,
  connectionTone,
} from '@/core/combat/statusView';

interface CompactHeaderProps {
  summary: EncounterViewModel;
  connection: ConnectionState;
  isSimulated: boolean;
  /** Current Standard view; omit `onToggleView` to hide the switch. */
  view?: OverlayView;
  onToggleView?: () => void;
  onOpenSettings: () => void;
}

function subtitleFor(summary: EncounterViewModel): string {
  if (summary.title === undefined && summary.playerCount === 0) {
    return 'Waiting for combat data';
  }

  const parts = [
    summary.zoneName ?? 'Zone unknown',
    summary.playerCount > 0 ? `${summary.playerCount} members` : null,
    combatStateLabel(summary).label,
  ];

  return parts.filter((part): part is string => part !== null).join(' · ');
}

export function CompactHeader({
  summary,
  connection,
  isSimulated,
  view = 'table',
  onToggleView,
  onOpenSettings,
}: CompactHeaderProps) {
  const tone = connectionTone(connection.status);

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
          <h1 className="ol-title" title={summary.title}>{summary.title ?? 'Awaiting encounter'}</h1>
          {isSimulated ? (
            <span className="ol-sim" title="Synthetic encounter data">
              <FlaskConical aria-hidden="true" />
              Sim
            </span>
          ) : null}
        </div>
        <p className="ol-subtitle">{subtitleFor(summary)}</p>
      </div>

      <div className="ol-status">
        <div className="ol-duration">{formatDuration(summary.durationMs)}</div>
        <div
          className={`ol-connection tone-${tone}`}
          title={connection.message ?? `Transport: ${connection.transport}`}
        >
          <span className="ol-connection-dot" aria-hidden="true" />
          {connectionLabel(connection.status)}
        </div>
      </div>

      {onToggleView ? (
        <button
          type="button"
          className="ol-settings-button"
          aria-label={
            view === 'split' ? 'Show full stat table' : 'Split with DPS chart'
          }
          title={
            view === 'split' ? 'Show full stat table' : 'Split with DPS chart'
          }
          onClick={onToggleView}
        >
          {view === 'split' ? (
            <Table2 aria-hidden="true" />
          ) : (
            <Columns2 aria-hidden="true" />
          )}
        </button>
      ) : null}

      <DungeonRunToggle className="ol-settings-button" />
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
