import { Users } from 'lucide-react';
import type { PartyRow } from '@/core/combat/partyViewModel';
import type { ConnectionStatus } from '@/core/models/combat';
import type { LayoutMode } from '@/store/settingsStore';
import { useSettingsStore } from '@/store/settingsStore';
import { JobBadge } from '@/components/JobBadge';
import { hexToRgba } from '@/lib/color';
import { formatCompact, formatPercent, formatRate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { emptyRosterMessage, needsActSetup } from '@/core/combat/statusView';
import { ConnectActSteps } from './ConnectActSteps';

interface PartyListProps {
  rows: readonly PartyRow[];
  layout: LayoutMode;
  showDamagePercent: boolean;
  showDeaths: boolean;
  showDamageBars: boolean;
  isSimulated: boolean;
  connectionStatus: ConnectionStatus;
}

// Same white-on-bar legibility treatment as the in-game overlay rows.
const SHADOW =
  '[text-shadow:0_1px_1px_rgba(0,0,0,0.95),0_0_3px_rgba(0,0,0,0.8)]';
const CELL = cn('truncate text-center text-white', SHADOW);
const STAT = cn(CELL, 'tabular text-xs font-semibold');

function gridColumns(showShare: boolean, showDeaths: boolean): string {
  return [
    '28px',
    'minmax(120px,1fr)',
    showShare ? '56px' : null,
    '84px',
    '56px',
    '56px',
    '56px',
    '170px',
    showDeaths ? '52px' : null,
  ]
    .filter(Boolean)
    .join(' ');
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
  columns,
  barOpacity,
  expanded,
  showDamagePercent,
  showDeaths,
  showDamageBars,
}: {
  row: PartyRow;
  columns: string;
  barOpacity: number;
  expanded: boolean;
  showDamagePercent: boolean;
  showDeaths: boolean;
  showDamageBars: boolean;
}) {
  const { jobColor } = row;
  const barBackground = jobColor
    ? `linear-gradient(90deg, ${hexToRgba(jobColor, 0.025 * barOpacity)}, ${hexToRgba(jobColor, barOpacity)})`
    : undefined;

  return (
    <li
      className="relative overflow-hidden transition-colors duration-150 hover:bg-white/[0.022]"
      aria-current={row.isPrimary ? 'true' : undefined}
    >
      {row.isPrimary ? (
        <span aria-hidden="true" className="absolute inset-y-0 left-0 z-10 w-0.5 bg-accent" />
      ) : null}
      {showDamageBars && barOpacity > 0 && row.barPercent > 0 ? (
        <div
          aria-hidden="true"
          data-testid="damage-bar"
          className={cn(
            'absolute inset-y-0 left-0',
            !jobColor && 'bg-gradient-to-r from-accent/[0.11] to-accent/[0.015]',
          )}
          style={{ width: `${row.barPercent}%`, background: barBackground }}
        />
      ) : null}

      <div
        className={cn(
          'relative grid items-center px-4',
          expanded ? 'h-11' : 'h-9',
        )}
        style={{ gridTemplateColumns: columns }}
      >
        <JobBadge
          job={row.job}
          jobName={row.jobName}
          size="sm"
          bare
          className="size-6"
        />

        <span
          className={cn(
            'truncate text-[13px] text-white',
            SHADOW,
            row.isPrimary ? 'font-bold' : 'font-medium',
          )}
          title={`${row.name} · ${row.jobName}`}
        >
          {row.name}
          {row.isPrimary ? <span className="sr-only"> (you)</span> : null}
        </span>

        {showDamagePercent ? (
          <span className={STAT}>{formatPercent(row.damagePercent)}</span>
        ) : null}
        <span className={cn(CELL, 'tabular text-base font-bold')}>
          {formatRate(row.dps)}
        </span>
        <span className={STAT}>{formatPercent(row.critRate)}</span>
        <span className={STAT}>{formatPercent(row.directHitRate)}</span>
        <span className={STAT}>{formatPercent(row.critDirectHitRate)}</span>
        <span
          className={cn(
            'flex min-w-0 items-baseline justify-between gap-1.5 pl-3 text-white',
            SHADOW,
          )}
        >
          {row.maxHitName ? (
            <span className="min-w-0 flex-1 truncate text-left text-[10px]">
              {row.maxHitName}
            </span>
          ) : null}
          <span className="tabular shrink-0 text-xs font-semibold">
            {formatCompact(row.maxHitAmount, true)}
          </span>
        </span>
        {showDeaths ? (
          <span className={STAT}>
            {row.deaths === undefined ? '—' : row.deaths}
          </span>
        ) : null}
      </div>
    </li>
  );
}

export function PartyList({
  rows,
  layout,
  showDamagePercent,
  showDeaths,
  showDamageBars,
  isSimulated,
  connectionStatus,
}: PartyListProps) {
  const barOpacity = useSettingsStore((state) => state.overlayBarOpacity) / 100;
  const columns = gridColumns(showDamagePercent, showDeaths);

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
        <div className="overflow-x-auto">
          <div className="min-w-[640px]">
            <div
              aria-hidden="true"
              className={cn(
                'grid items-center border-b border-border/60 px-4 py-1.5 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] text-white',
                SHADOW,
              )}
              style={{ gridTemplateColumns: columns }}
            >
              <span />
              <span>Name</span>
              {showDamagePercent ? <span className="text-center">D%</span> : null}
              <span className="text-center">DPS</span>
              <span className="text-center">CH</span>
              <span className="text-center">DH</span>
              <span className="text-center">!!!</span>
              <span className="text-center">Max Hit</span>
              {showDeaths ? <span className="text-center">Dead</span> : null}
            </div>
            <ol className="divide-y divide-border/45">
              {rows.map((row) => (
                <PartyRowItem
                  key={row.key}
                  row={row}
                  columns={columns}
                  barOpacity={barOpacity}
                  expanded={layout === 'expanded'}
                  showDamagePercent={showDamagePercent}
                  showDeaths={showDeaths}
                  showDamageBars={showDamageBars}
                />
              ))}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
