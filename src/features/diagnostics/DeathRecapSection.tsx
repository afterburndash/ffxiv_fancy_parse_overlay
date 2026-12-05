import { Skull } from 'lucide-react';
import { useState } from 'react';
import { Segmented, type SegmentedOption } from '@/components/ui/segmented';
import type { DeathRecap, DeathRecapHit } from '@/core/combat/deathRecap';
import { formatDuration, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDeathRecaps, type DeathRecapScope } from './useDeathRecaps';

const SCOPE_OPTIONS: readonly SegmentedOption<DeathRecapScope>[] = [
  { value: 'current', label: 'This pull' },
  { value: 'previous', label: 'Previous pull' },
];

function hitAmount(hit: DeathRecapHit): string {
  if (hit.kind === 'instant-death') return 'Instant death';
  const sign = hit.kind === 'heal' ? '+' : '−';
  const flags = `${hit.critical ? '!' : ''}${hit.directHit ? '*' : ''}`;
  return hit.amount === undefined ? '—' : `${sign}${formatNumber(hit.amount)}${flags}`;
}

function RecapCard({ recap }: { recap: DeathRecap }) {
  return (
    <li className="rounded-lg border border-border/60 px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-[11px] font-semibold text-foreground">
          {recap.victimName ?? '—'}
          <span className="font-normal text-faint"> · killed by {recap.killerName ?? '—'}</span>
        </p>
        <span className="tabular shrink-0 text-[10px] text-faint">
          {formatDuration(recap.elapsedMs)}
        </span>
      </div>

      {recap.hits.length === 0 ? (
        <p className="mt-2 text-[10px] text-faint">No hits recorded in the last 10 seconds.</p>
      ) : (
        <table className="mt-2 w-full text-[10px]">
          <thead className="sr-only">
            <tr>
              <th>Time</th>
              <th>Action</th>
              <th>Amount</th>
              <th>HP (sampled)</th>
            </tr>
          </thead>
          <tbody>
            {recap.hits.map((hit) => (
              <tr key={hit.id} className="align-baseline">
                <td className="tabular w-10 py-0.5 text-faint">{formatDuration(hit.elapsedMs)}</td>
                <td className="min-w-0 truncate py-0.5 text-muted">
                  {hit.actionName ?? '—'}
                  <span className="text-faint"> · {hit.sourceName ?? '—'}</span>
                </td>
                <td
                  className={cn(
                    'tabular py-0.5 text-right font-medium',
                    hit.kind === 'heal' ? 'text-success' : 'text-danger',
                  )}
                >
                  {hitAmount(hit)}
                </td>
                <td className="tabular w-12 py-0.5 text-right text-faint">
                  {hit.hpPercent === undefined ? '—' : `≈${Math.round(hit.hpPercent)}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {recap.activeStatuses.length > 0 ? (
        <p className="mt-2 truncate text-[10px] text-faint">
          Active: {recap.activeStatuses.map((status) => status.name ?? '—').join(', ')}
        </p>
      ) : null}
    </li>
  );
}

/** Party deaths for a pull, recorded from ACT log lines whether or not this sheet is open. */
export function DeathRecapSection() {
  const [scope, setScope] = useState<DeathRecapScope>('current');
  const recaps = useDeathRecaps(scope);

  return (
    <section aria-labelledby="death-recap-heading">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Skull className="size-3.5 text-faint" aria-hidden="true" />
          <h3 id="death-recap-heading" className="text-xs font-semibold text-foreground">
            Death recap
          </h3>
        </div>
        <Segmented
          value={scope}
          options={SCOPE_OPTIONS}
          onChange={setScope}
          ariaLabel="Death recap pull"
          size="xs"
        />
      </div>
      <p className="mt-1 text-[10px] text-faint">
        Last hits and heals before each party death. ! critical, * direct hit; HP is ACT&apos;s
        sample and may lag.
      </p>

      {recaps.length === 0 ? (
        <p className="mt-3 text-[11px] text-faint">No party deaths recorded for this pull.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {recaps.map((recap) => (
            <RecapCard key={recap.id} recap={recap} />
          ))}
        </ul>
      )}
    </section>
  );
}
