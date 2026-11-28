import type { EncounterViewModel } from '@/core/combat/encounterSummary';
import { formatCompact, formatNumber, formatRate } from '@/lib/format';
import { cn } from '@/lib/utils';

interface EncounterStatsProps {
  summary: EncounterViewModel;
  showHps: boolean;
  showDeaths: boolean;
}

interface StatTile {
  key: string;
  label: string;
  value: string;
  title?: string;
}

export function EncounterStats({
  summary,
  showHps,
  showDeaths,
}: EncounterStatsProps) {
  const tiles: StatTile[] = [
    {
      key: 'raid-dps',
      label: 'Raid DPS',
      value: formatRate(summary.raidDps),
      title: summary.raidDps === undefined ? undefined : formatNumber(summary.raidDps),
    },
  ];

  if (showHps) {
    tiles.push({
      key: 'raid-hps',
      label: 'Raid HPS',
      value: formatRate(summary.raidHps),
      title: summary.raidHps === undefined ? undefined : formatNumber(summary.raidHps),
    });
  }

  tiles.push({
    key: 'total-damage',
    label: 'Total damage',
    value: formatCompact(summary.totalDamage),
    title:
      summary.totalDamage === undefined
        ? undefined
        : formatNumber(summary.totalDamage),
  });

  if (showHps) {
    tiles.push({
      key: 'total-healing',
      label: 'Total healing',
      value: formatCompact(summary.totalHealing),
      title:
        summary.totalHealing === undefined
          ? undefined
          : formatNumber(summary.totalHealing),
    });
  }

  if (showDeaths) {
    tiles.push({
      key: 'deaths',
      label: 'Deaths',
      value: summary.deaths === undefined ? '—' : String(summary.deaths),
    });
  }

  return (
    <section
      aria-labelledby="totals-heading"
      className="panel animate-rise-in p-4 [animation-delay:180ms]"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="section-label">Encounter</div>
          <h2
            id="totals-heading"
            className="mt-1 text-sm font-semibold tracking-tight text-foreground"
          >
            Totals
          </h2>
        </div>
        <span className="text-[10px] text-faint">
          {summary.playerCount > 0 ? `${summary.playerCount} actors` : '—'}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {tiles.map((tile, index) => (
          <div
            key={tile.key}
            className={cn(
              'panel-quiet px-3 py-2.5',
              index === tiles.length - 1 && tiles.length % 2 === 1
                ? 'col-span-2'
                : undefined,
            )}
            title={tile.title}
          >
            <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
              {tile.label}
            </div>
            <div className="tabular mt-1.5 text-sm font-semibold text-foreground">
              {tile.value}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
