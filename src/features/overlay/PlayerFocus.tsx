import { HeartPulse, Shield, Skull, Timer, UserRoundSearch } from 'lucide-react';
import type { LocalPlayerViewModel } from '@/core/combat/partyViewModel';
import { JOB_ROLE_LABELS } from '@/core/models/jobs';
import { JobBadge } from '@/components/JobBadge';
import { formatPercent, formatRate } from '@/lib/format';
import { cn } from '@/lib/utils';

interface PlayerFocusProps {
  player: LocalPlayerViewModel;
  showHps: boolean;
  showDamageTaken: boolean;
  showDeaths: boolean;
}

function MiniStat({
  label,
  value,
  icon: Icon,
  className,
}: {
  label: string;
  value: string;
  icon: typeof HeartPulse;
  className?: string;
}) {
  return (
    <div className={cn('panel-quiet px-3 py-2.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
          {label}
        </span>
        <Icon className="size-3 text-faint" aria-hidden="true" />
      </div>
      <div className="tabular mt-1.5 text-sm font-semibold text-foreground">
        {value}
      </div>
    </div>
  );
}

export function PlayerFocus({
  player,
  showHps,
  showDamageTaken,
  showDeaths,
}: PlayerFocusProps) {
  const stats = [
    {
      key: 'recent',
      label: 'Last 10s',
      value: formatRate(player.recentDps),
      icon: Timer,
    },
    showHps
      ? {
          key: 'hps',
          label: 'HPS',
          value: formatRate(player.hps),
          icon: HeartPulse,
        }
      : null,
    showDamageTaken
      ? {
          key: 'taken',
          label: 'Damage taken',
          value: formatRate(player.damageTaken),
          icon: Shield,
        }
      : null,
    showDeaths
      ? {
          key: 'deaths',
          label: 'Deaths',
          value: player.deaths === undefined ? '—' : String(player.deaths),
          icon: Skull,
        }
      : null,
  ].filter((stat): stat is NonNullable<typeof stat> => stat !== null);

  return (
    <section
      aria-labelledby="player-heading"
      className="panel relative animate-rise-in overflow-hidden p-4 [animation-delay:120ms]"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px opacity-80"
        style={{
          background: `linear-gradient(90deg, transparent, ${player.jobColor ?? 'var(--border)'}, transparent)`,
        }}
      />

      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="section-label">Local player</div>
          <h2
            id="player-heading"
            className="mt-1 text-sm font-semibold tracking-tight text-foreground"
          >
            Your performance
          </h2>
        </div>
      </div>

      {!player.isIdentified ? (
        <div className="flex flex-col items-center gap-2 py-7 text-center">
          <div className="flex size-10 items-center justify-center rounded-xl border border-border bg-white/[0.03] text-faint">
            <UserRoundSearch className="size-4" aria-hidden="true" />
          </div>
          <p className="text-xs font-medium text-foreground">
            Waiting for player identity
          </p>
          <p className="max-w-[220px] text-[11px] leading-relaxed text-muted">
            ChangePrimaryPlayer has not reported your character yet.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-3 flex items-center gap-3">
            <JobBadge job={player.job} jobName={player.jobName} size="lg" />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-foreground">
                {player.name}
              </div>
              <div className="mt-0.5 truncate text-[10px] text-faint">
                {player.jobName ?? 'Unknown job'} ·{' '}
                {JOB_ROLE_LABELS[player.role]}
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-end justify-between gap-4">
            <div>
              <div className="section-label">Personal DPS</div>
              <div className="tabular mt-1.5 text-[28px] font-semibold leading-none tracking-[-0.02em] text-foreground">
                {formatRate(player.dps)}
              </div>
            </div>
            <div className="text-right">
              <div className="section-label">Damage share</div>
              <div className="tabular mt-1.5 text-lg font-semibold leading-none text-foreground">
                {formatPercent(player.damagePercent)}
              </div>
            </div>
          </div>

          {stats.length > 0 ? (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {stats.map((stat) => (
                <MiniStat
                  key={stat.key}
                  label={stat.label}
                  value={stat.value}
                  icon={stat.icon}
                  className={
                    stats.length % 2 === 1 && stat.key === stats.at(-1)?.key
                      ? 'col-span-2'
                      : undefined
                  }
                />
              ))}
            </div>
          ) : null}

          {!player.hasCombatData ? (
            <p className="mt-3 text-[10px] leading-relaxed text-warning/85">
              Waiting for this player&apos;s combat data. Statistics stay blank
              until ACT reports them.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
