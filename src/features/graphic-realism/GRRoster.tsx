import type { ConnectionStatus } from '@/core/models/combat';
import type { PartyRow } from '@/core/combat/partyViewModel';
import { JOB_ROLE_LABELS } from '@/core/models/jobs';
import { hexToRgba } from '@/lib/color';
import { formatCompact, formatPercent, formatRate } from '@/lib/format';
import { GRSectionHead } from './GRStatus';

interface GRRosterProps {
  rows: readonly PartyRow[];
  showHps: boolean;
  showDamagePercent: boolean;
  showDeaths: boolean;
  showDamageBars: boolean;
  isSimulated: boolean;
  connectionStatus: ConnectionStatus;
}

function emptyMessage(
  isSimulated: boolean,
  status: ConnectionStatus,
): { title: string; detail: string } {
  if (isSimulated) {
    return {
      title: 'Preparing synthetic party',
      detail: 'The simulated pull starts immediately.',
    };
  }
  if (
    status === 'unavailable' ||
    status === 'disconnected' ||
    status === 'stale'
  ) {
    return {
      title: 'No live data',
      detail: 'Check OverlayPlugin and reconnect from settings.',
    };
  }
  return {
    title: 'Waiting for combat data',
    detail: 'Start a pull in FFXIV. ACT sends one snapshot per second.',
  };
}

export function GRRoster({
  rows,
  showHps,
  showDamagePercent,
  showDeaths,
  showDamageBars,
  isSimulated,
  connectionStatus,
}: GRRosterProps) {
  const hasHps = rows.some((row) => row.hps !== undefined);
  const hasDeaths = rows.some((row) => (row.deaths ?? 0) > 0);
  const empty = emptyMessage(isSimulated, connectionStatus);

  return (
    <section className="gr-panel gr-roster" aria-labelledby="gr-roster-title">
      <GRSectionHead
        index="01"
        title="Roster"
        meta={
          rows.length > 0
            ? `${rows.length} actors · ranked by damage`
            : 'no roster'
        }
      />
      <h2 id="gr-roster-title" className="sr-only">
        Party performance
      </h2>

      {rows.length === 0 ? (
        <div className="gr-empty">
          <strong>{empty.title}</strong>
          <span>{empty.detail}</span>
        </div>
      ) : (
        <ol className="gr-roster__list">
          {rows.map((row, index) => {
            const jobColor = row.jobColor;
            const dead = (row.deaths ?? 0) > 0;
            const barColor = jobColor
              ? hexToRgba(jobColor, 0.42)
              : 'var(--gr-accent)';

            return (
              <li
                key={row.key}
                className={[
                  'gr-row',
                  row.isPrimary ? 'is-local' : '',
                  dead ? 'is-dead' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {showDamageBars && row.barPercent > 0 ? (
                  <span
                    aria-hidden="true"
                    className="gr-row__bar"
                    style={{ width: `${row.barPercent}%`, background: barColor }}
                  />
                ) : null}

                <span className="gr-row__rank">
                  {String(index + 1).padStart(2, '0')}
                </span>

                <span
                  className="gr-row__job"
                  style={{ color: jobColor ?? undefined }}
                  title={row.jobName}
                >
                  {row.job ?? '—'}
                </span>

                <div className="gr-row__identity">
                  <div className="gr-row__name-line">
                    <span className="gr-row__name">{row.name}</span>
                    {row.isPrimary ? (
                      <span className="gr-row__local">Local</span>
                    ) : null}
                    {dead ? (
                      <span className="gr-row__dead">
                        Dead ×{row.deaths}
                      </span>
                    ) : null}
                  </div>
                  <div className="gr-row__detail">
                    <span>{row.jobName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{JOB_ROLE_LABELS[row.role]}</span>
                    {!row.hasCombatData ? (
                      <span className="gr-row__pending">Awaiting data</span>
                    ) : null}
                  </div>
                  <div className="gr-row__support">
                    {showHps && hasHps ? (
                      <span>
                        <em>HPS</em>
                        {formatRate(row.hps)}
                      </span>
                    ) : null}
                    {showDeaths && hasDeaths ? (
                      <span>
                        <em>Deaths</em>
                        {row.deaths === undefined ? '—' : row.deaths}
                      </span>
                    ) : null}
                    <span>
                      <em>Damage</em>
                      {formatCompact(row.damage)}
                    </span>
                  </div>
                </div>

                <div className="gr-row__performance">
                  <strong className="gr-row__dps">{formatRate(row.dps)}</strong>
                  <span className="gr-row__metric-label">DPS</span>
                </div>

                {showDamagePercent ? (
                  <div className="gr-row__share">
                    <strong>{formatPercent(row.damagePercent)}</strong>
                    <span className="gr-row__metric-label">Share</span>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
