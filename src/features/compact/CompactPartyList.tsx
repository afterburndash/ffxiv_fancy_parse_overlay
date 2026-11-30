import { Activity } from 'lucide-react';
import type { PartyRow } from '@/core/combat/partyViewModel';
import type { ConnectionState } from '@/core/models/combat';
import { JobBadge } from '@/components/JobBadge';
import { hexToRgba } from '@/lib/color';
import { formatCompact, formatPercent, formatRate } from '@/lib/format';
import { emptyRosterMessage } from '@/core/combat/statusView';

interface CompactPartyListProps {
  rows: readonly PartyRow[];
  connection: ConnectionState;
  isSimulated: boolean;
  showShare: boolean;
  showBars: boolean;
  barOpacity: number;
}

function EmptyRows({
  connection,
  isSimulated,
}: Pick<CompactPartyListProps, 'connection' | 'isSimulated'>) {
  const { title, detail } = emptyRosterMessage(connection.status, isSimulated, 'overlay');

  return (
    <div className="ol-empty">
      <div className="ol-empty-icon">
        <Activity aria-hidden="true" />
      </div>
      <p className="ol-empty-title">{title}</p>
      <p className="ol-empty-text">{detail}</p>
    </div>
  );
}

export function CompactPartyList({
  rows,
  connection,
  isSimulated,
  showShare,
  showBars,
  barOpacity,
}: CompactPartyListProps) {
  if (rows.length === 0) {
    return <EmptyRows connection={connection} isSimulated={isSimulated} />;
  }

  return (
    <ol className={showShare ? 'ol-list' : 'ol-list no-share'}>
      <li className="ol-columns" aria-hidden="true">
        <span className="ol-column-rank">#</span>
        <span />
        <span className="ol-column-name">Name</span>
        {showShare ? (
          <span className="ol-column-dpct" title="Damage share">
            D%
          </span>
        ) : null}
        <span className="ol-column-dps" title="Encounter DPS">
          DPS
        </span>
        <span className="ol-column-ch" title="Critical Hit Rate">
          CH
        </span>
        <span className="ol-column-dh" title="Direct Hit Rate">
          DH
        </span>
        <span
          className="ol-column-cdh"
          title="Critical Direct Hit Rate"
        >
          !!!
        </span>
        <span className="ol-column-maxhit" title="Maximum hit">
          Max Hit
        </span>
        <span className="ol-column-deaths" title="Deaths">
          Dead
        </span>
      </li>

      {rows.map((row, index) => {
        const { jobColor } = row;
        const barBackground = jobColor
          ? `linear-gradient(90deg, ${hexToRgba(jobColor, 0.025 * barOpacity)}, ${hexToRgba(jobColor, barOpacity)})`
          : undefined;

        return (
          <li
            key={row.key}
            className={row.isPrimary ? 'ol-row is-primary' : 'ol-row'}
            aria-current={row.isPrimary ? 'true' : undefined}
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

            <span className="ol-rank">{index + 1}</span>

            <JobBadge
              job={row.job}
              jobName={row.jobName}
              size="xs"
              bare
              className="ol-job-icon"
            />

            <div className="ol-player">
              <span
                className="ol-player-name"
                title={`${row.name} · ${row.jobName}`}
              >
                {row.name}
              </span>
              {row.isPrimary ? <span className="ol-sr-only"> (you)</span> : null}
              {!row.hasCombatData ? (
                <span
                  className="ol-pending"
                  title="Waiting for ACT combat data"
                >
                  …
                </span>
              ) : null}
            </div>

            {showShare ? (
              <span className="ol-metric ol-dpct" title="Damage share">
                {formatPercent(row.damagePercent)}
              </span>
            ) : null}

            <span className="ol-metric ol-dps" title="Encounter DPS">
              {formatRate(row.dps)}
            </span>

            <span className="ol-metric ol-ch" title="Critical Hit Rate">
              {formatPercent(row.critRate)}
            </span>

            <span className="ol-metric ol-dh" title="Direct Hit Rate">
              {formatPercent(row.directHitRate)}
            </span>

            <span
              className="ol-metric ol-cdh"
              title="Critical Direct Hit Rate"
            >
              {formatPercent(row.critDirectHitRate)}
            </span>

            <span
              className="ol-maxhit"
              title={
                row.maxHitName && row.maxHitAmount !== undefined
                  ? `${row.maxHitName} — ${formatRate(row.maxHitAmount)}`
                  : 'Maximum hit'
              }
            >
              {row.maxHitName ? (
                <span className="ol-maxhit-name">{row.maxHitName}</span>
              ) : null}
              <span className="ol-maxhit-value">
                {formatCompact(row.maxHitAmount)}
              </span>
            </span>

            <span className="ol-metric ol-deaths" title="Deaths">
              {row.deaths === undefined ? '—' : row.deaths}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
