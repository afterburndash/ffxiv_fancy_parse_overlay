import { Skull, Users } from 'lucide-react';
import type { PartyRow } from '@/core/combat/partyViewModel';
import { JOB_ROLE_LABELS } from '@/core/models/jobs';
import type { ConnectionStatus } from '@/core/models/combat';
import type { LayoutMode } from '@/store/settingsStore';
import { JobBadge } from '@/components/JobBadge';
import { hexToRgba } from '@/lib/color';
import { formatPercent, formatRate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { emptyRosterMessage, needsActSetup } from '@/core/combat/statusView';
import { ConnectActSteps } from './ConnectActSteps';

interface PartyListProps {
  rows: readonly PartyRow[];
  layout: LayoutMode;
  showHps: boolean;
  showDamagePercent: boolean;
  showDeaths: boolean;
  showDamageBars: boolean;
  isSimulated: boolean;
  connectionStatus: ConnectionStatus;
}

interface MetricProps {
  value: string;
  label: string;
  strong?: boolean;
  className?: string;
}

function Metric({ value, label, strong = false, className }: MetricProps) {
  return (
    <div className={cn('shrink-0 text-right', className)}>
      <div
        className={cn(
          'tabular leading-none',
          strong
            ? 'text-sm font-semibold text-foreground'
            : 'text-xs font-medium text-muted',
        )}
      >
        {value}
      </div>
      <div className="mt-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
        {label}
      </div>
    </div>
  );
}

function EmptyParty({
  isSimulated,
  connectionStatus,
}: Pick<PartyListProps, 'isSimulated' | 'connectionStatus'>) {
  const { title, detail } = emptyRosterMessage(connectionStatus, isSimulated);

  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <div className="mb-1 flex size-10 items-center justify-center rounded-xl border border-border bg-white/[0.03] text-faint">
        <Users className="size-4" aria-hidden="true" />
      </div>
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="max-w-xs text-xs leading-relaxed text-muted">
        {detail}
      </p>
      {needsActSetup(connectionStatus, isSimulated) ? <ConnectActSteps /> : null}
    </div>
  );
}

function PartyRowItem({
  row,
  rank,
  layout,
  showHps,
  showDamagePercent,
  showDeaths,
  showDamageBars,
}: {
  row: PartyRow;
  rank: number;
  layout: LayoutMode;
  showHps: boolean;
  showDamagePercent: boolean;
  showDeaths: boolean;
  showDamageBars: boolean;
}) {
  const expanded = layout === 'expanded';
  const showDeathMetric = showDeaths && expanded && row.deaths !== undefined;
  const showHpsMetric = showHps && expanded;
  const { jobColor } = row;
  const barBackground = jobColor
    ? `linear-gradient(90deg, ${hexToRgba(jobColor, 0.025)}, ${hexToRgba(jobColor, 0.2)})`
    : undefined;
  // Keep the bar left of the metric cluster: right padding + each metric width + its 10px gap.
  const metricsWidth =
    16 +
    78 +
    (showDamagePercent ? 58 : 0) +
    (showHpsMetric ? 66 : 0) +
    (showDeathMetric ? 54 : 0);

  return (
    <li
      className="relative overflow-hidden transition-colors duration-150 hover:bg-white/[0.022]"
      aria-current={row.isPrimary ? 'true' : undefined}
    >
      {row.isPrimary ? (
        <span aria-hidden="true" className="absolute inset-y-0 left-0 z-10 w-0.5 bg-accent" />
      ) : null}
      {showDamageBars && row.barPercent > 0 ? (
        <div
          aria-hidden="true"
          data-testid="damage-bar"
          className={cn(
            'absolute inset-y-1 left-0 rounded-r-md',
            !jobColor &&
              'bg-gradient-to-r from-accent/[0.11] to-accent/[0.015]',
          )}
          style={{
            width: `calc((100% - ${metricsWidth}px) * ${row.barPercent / 100})`,
            background: barBackground,
          }}
        />
      ) : null}

      <div
        className={cn(
          'relative flex items-center gap-2.5 px-4',
          expanded ? 'py-2.5' : 'py-2',
        )}
      >
        <span className="tabular w-4 shrink-0 text-[10px] font-medium text-faint">
          {String(rank).padStart(2, '0')}
        </span>

        <JobBadge job={row.job} jobName={row.jobName} size={expanded ? 'md' : 'sm'} />

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className={cn(
                'truncate text-[13px] text-foreground',
                row.isPrimary ? 'font-bold' : 'font-medium',
              )}
            >
              {row.name}
              {row.isPrimary ? <span className="sr-only"> (you)</span> : null}
            </span>
            {row.deaths !== undefined && row.deaths > 0 ? (
              <span
                className="inline-flex shrink-0 items-center gap-0.5 text-[10px] text-danger"
                title={`${row.deaths} death${row.deaths === 1 ? '' : 's'}`}
              >
                <Skull className="size-3" aria-hidden="true" />
                {row.deaths}
              </span>
            ) : null}
          </div>

          {expanded ? (
            <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[10px] text-faint">
              <span className="truncate">{row.jobName}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{JOB_ROLE_LABELS[row.role]}</span>
              {!row.hasCombatData ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="shrink-0 text-warning/80">awaiting data</span>
                </>
              ) : null}
            </div>
          ) : null}
        </div>

        <Metric
          value={formatRate(row.dps)}
          label="DPS"
          strong
          className="w-[68px]"
        />

        {showDamagePercent ? (
          <Metric
            value={formatPercent(row.damagePercent)}
            label="Share"
            className="w-12"
          />
        ) : null}

        {showHpsMetric ? (
          <Metric
            value={formatRate(row.hps)}
            label="HPS"
            className="hidden w-14 sm:block"
          />
        ) : null}

        {showDeathMetric ? (
          <Metric
            value={row.deaths === undefined ? '—' : String(row.deaths)}
            label="Deaths"
            className="hidden w-11 sm:block"
          />
        ) : null}
      </div>
    </li>
  );
}

export function PartyList({
  rows,
  layout,
  showHps,
  showDamagePercent,
  showDeaths,
  showDamageBars,
  isSimulated,
  connectionStatus,
}: PartyListProps) {
  const hasHps = rows.some((row) => row.hps !== undefined);
  const hasDeaths = rows.some((row) => row.isDead);

  return (
    <section
      aria-labelledby="party-heading"
      className="panel animate-rise-in overflow-hidden [animation-delay:60ms]"
    >
      <div className="flex items-center justify-between gap-4 border-b border-border/60 px-4 py-3.5">
        <div>
          <div className="section-label">Roster</div>
          <h2
            id="party-heading"
            className="mt-1 text-sm font-semibold tracking-tight text-foreground"
          >
            Party performance
          </h2>
        </div>

        <div className="text-right">
          <div className="tabular text-xs font-medium text-muted">
            {rows.length > 0 ? `${rows.length} members` : 'No roster'}
          </div>
          <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
            Sorted by damage
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyParty
          isSimulated={isSimulated}
          connectionStatus={connectionStatus}
        />
      ) : (
        <ol className="divide-y divide-border/45">
          {rows.map((row, index) => (
            <PartyRowItem
              key={row.key}
              row={row}
              rank={index + 1}
              layout={layout}
              showHps={showHps && hasHps}
              showDamagePercent={showDamagePercent}
              showDeaths={showDeaths && hasDeaths}
              showDamageBars={showDamageBars}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
