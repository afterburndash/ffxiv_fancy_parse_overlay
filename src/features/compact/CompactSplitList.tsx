import type { PartyRow } from '@/core/combat/partyViewModel';
import type { ConnectionState } from '@/core/models/combat';
import { abbreviateName, type NameStyle } from '@/core/combat/displayName';
import { JobBadge } from '@/components/JobBadge';
import { hexToRgba } from '@/lib/color';
import { formatRate } from '@/lib/format';
import { EmptyRows } from './CompactPartyList';

interface CompactSplitListProps {
  rows: readonly PartyRow[];
  connection: ConnectionState;
  isSimulated: boolean;
  showBars: boolean;
  barOpacity: number;
  nameStyle: NameStyle;
}

/**
 * The slim ladder shown beside the DPS chart: job icon, optional abbreviated
 * name, encounter DPS. Row, bar and text styling are shared with the full
 * table so the two views read as one overlay.
 */
export function CompactSplitList({
  rows,
  connection,
  isSimulated,
  showBars,
  barOpacity,
  nameStyle,
}: CompactSplitListProps) {
  if (rows.length === 0) {
    return (
      <div className="ol-split-list is-empty">
        <EmptyRows connection={connection} isSimulated={isSimulated} />
      </div>
    );
  }

  const nameHidden = nameStyle === 'hidden';

  return (
    <ol
      className={
        nameHidden ? 'ol-split-list is-nameless' : 'ol-split-list'
      }
      aria-label="Party DPS"
    >
      {rows.map((row) => {
        const { jobColor } = row;
        const barBackground = jobColor
          ? `linear-gradient(90deg, ${hexToRgba(jobColor, 0.025 * barOpacity)}, ${hexToRgba(jobColor, barOpacity)})`
          : undefined;

        return (
          <li
            key={row.key}
            className={row.isPrimary ? 'ol-row is-primary' : 'ol-row'}
            aria-current={row.isPrimary ? 'true' : undefined}
            title={`${row.name} · ${row.jobName}`}
          >
            {showBars && barOpacity > 0 && row.barPercent > 0 ? (
              <span
                aria-hidden="true"
                className="ol-row-bar"
                style={{
                  width: `${row.barPercent}%`,
                  background: barBackground,
                }}
              />
            ) : null}

            <JobBadge
              job={row.job}
              jobName={row.jobName}
              size="xs"
              bare
              className="ol-job-icon"
            />

            {nameHidden ? (
              <span className="ol-sr-only">{row.name}</span>
            ) : (
              <div className="ol-player">
                <span className="ol-player-name">
                  {abbreviateName(row.name, nameStyle)}
                </span>
                {row.isPrimary ? (
                  <span className="ol-sr-only"> (you)</span>
                ) : null}
              </div>
            )}

            <span className="ol-metric ol-dps" title="Encounter DPS">
              {formatRate(row.dps)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
