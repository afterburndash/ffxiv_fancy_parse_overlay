import { Skull, Star, Users } from 'lucide-react';
import type { PartyRow } from '@/core/combat/partyViewModel';
import { getJobDefinition, JOB_ROLE_LABELS } from '@/core/models/jobs';
import type { ConnectionStatus } from '@/core/models/combat';
import type { LayoutMode } from '@/store/settingsStore';
import { JobBadge } from '@/components/JobBadge';
import { hexToRgba } from '@/lib/color';
import { formatPercent, formatRate } from '@/lib/format';
import { cn } from '@/lib/utils';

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
  let title = 'No party data yet';
  let description =
    'Party and combatant rows appear once ACT reports an encounter.';

  if (isSimulated) {
    title = 'Preparing the synthetic party';
    description =
      'The simulated pull starts immediately. Use the dock to pause, change speed, or restart.';
  } else if (
    connectionStatus === 'loading' ||
    connectionStatus === 'waiting' ||
    connectionStatus === 'idle'
  ) {
    title = 'Waiting for combat data';
    description =
      'Start a pull in FFXIV. ACT sends one snapshot per second while combat is active.';
  } else if (
    connectionStatus === 'unavailable' ||
    connectionStatus === 'disconnected' ||
    connectionStatus === 'stale'
  ) {
    title = 'No live data';
    description =
      'Check OverlayPlugin and the overlay URL, then reconnect from settings.';
  }

  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <div className="mb-1 flex size-10 items-center justify-center rounded-xl border border-border bg-white/[0.03] text-faint">
        <Users className="size-4" aria-hidden="true" />
      </div>
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="max-w-xs text-xs leading-relaxed text-muted">
        {description}
      </p>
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
  const jobColor = getJobDefinition(row.job)?.color;
  const barBackground = jobColor
    ? `linear-gradient(90deg, ${hexToRgba(jobColor, 0.025)}, ${hexToRgba(jobColor, 0.2)})`
    : undefined;

  return (
    <li
      className={cn(
        'relative overflow-hidden transition-colors duration-150 hover:bg-white/[0.022]',
        row.isPrimary && 'bg-accent/[0.035]',
      )}
    >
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
            width: `${row.barPercent}%`,
            background: barBackground,
          }}
        />
      ) : null}

      {row.isPrimary ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-accent/70"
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
            <span className="truncate text-[13px] font-medium text-foreground">
              {row.name}
            </span>
            {row.isPrimary ? (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-accent/25 bg-accent/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-accent">
                <Star className="size-2.5" aria-hidden="true" />
                You
              </span>
            ) : null}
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
  const hasDeaths = rows.some((row) => (row.deaths ?? 0) > 0);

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
