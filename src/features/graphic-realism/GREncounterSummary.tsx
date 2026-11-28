import type { EncounterViewModel } from '@/core/combat/encounterSummary';
import { formatCompact, formatDuration, formatNumber } from '@/lib/format';
import { GRSectionHead, GRStatus } from './GRStatus';

interface GREncounterSummaryProps {
  summary: EncounterViewModel;
  showHps: boolean;
  showDeaths: boolean;
}

function Detail({ label, value, title }: { label: string; value: string; title?: string }) {
  return (
    <div className="gr-detail" title={title}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/**
 * One dominant metric (raid DPS) plus supporting figures separated by rules.
 * No equal-weight tiles: hierarchy is expressed through type size and order.
 */
export function GREncounterSummary({
  summary,
  showHps,
  showDeaths,
}: GREncounterSummaryProps) {
  const stateLabel =
    summary.active === true
      ? 'Encounter active'
      : summary.active === false
        ? 'Encounter ended'
        : 'Awaiting data';

  return (
    <section
      className="gr-panel gr-summary"
      aria-labelledby="gr-summary-title"
    >
      <GRSectionHead
        index="03"
        title="Encounter"
        meta={`${summary.playerCount} actors`}
      />
      <h2 id="gr-summary-title" className="sr-only">
        Encounter totals
      </h2>

      <div className="gr-summary__dominant">
        <span className="gr-label">Raid DPS</span>
        <strong className="gr-summary__value">
          {summary.raidDps === undefined ? '—' : formatNumber(summary.raidDps)}
        </strong>
        <GRStatus
          label={stateLabel}
          tone={
            summary.active === true
              ? 'active'
              : summary.active === false
                ? 'success'
                : 'idle'
          }
        />
      </div>

      <dl className="gr-summary__details">
        <Detail
          label="Total damage"
          value={formatCompact(summary.totalDamage)}
          title={
            summary.totalDamage === undefined
              ? undefined
              : formatNumber(summary.totalDamage)
          }
        />
        {showHps ? (
          <>
            <Detail
              label="Raid HPS"
              value={summary.raidHps === undefined ? '—' : formatNumber(summary.raidHps)}
            />
            <Detail
              label="Total healing"
              value={formatCompact(summary.totalHealing)}
              title={
                summary.totalHealing === undefined
                  ? undefined
                  : formatNumber(summary.totalHealing)
              }
            />
          </>
        ) : null}
        {showDeaths ? (
          <Detail
            label="Deaths"
            value={summary.deaths === undefined ? '—' : String(summary.deaths)}
          />
        ) : null}
        <Detail label="Duration" value={formatDuration(summary.durationMs)} />
      </dl>
    </section>
  );
}
