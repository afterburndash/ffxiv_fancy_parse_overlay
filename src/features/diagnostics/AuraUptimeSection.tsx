import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Segmented, type SegmentedOption } from '@/components/ui/segmented';
import type { AuraUptime, TargetAuraUptime } from '@/core/combat/auraUptime';
import { formatDuration } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCombatStore } from '@/store/combatStore';
import { useAuraUptime, type PullScope } from './usePullLogViews';

const SCOPE_OPTIONS: readonly SegmentedOption<PullScope>[] = [
  { value: 'current', label: 'This pull' },
  { value: 'previous', label: 'Previous pull' },
];

function AuraRow({ aura }: { aura: AuraUptime }) {
  const percent = Math.round(aura.uptimePercent);

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_5rem_2.5rem] items-center gap-2 py-0.5 text-[10px]">
      <span className={cn('min-w-0 truncate', aura.fromEnemy ? 'text-faint' : 'text-muted')}>
        {aura.name ?? '—'}
        <span className="text-faint">
          {' · '}
          {aura.fromEnemy ? 'enemy' : aura.sourceNames.join(', ') || '—'}
          {aura.applications > 1 ? ` · ${aura.applications}×` : ''}
        </span>
      </span>
      <span className="h-1 overflow-hidden rounded-full bg-white/[0.06]" aria-hidden="true">
        <span
          className={cn('block h-full rounded-full', aura.fromEnemy ? 'bg-danger/60' : 'bg-accent/70')}
          style={{ width: `${percent}%` }}
        />
      </span>
      <span className="tabular text-right font-medium text-foreground">{percent}%</span>
    </li>
  );
}

function TargetUptime({ target, open }: { target: TargetAuraUptime; open: boolean }) {
  return (
    <details open={open} className="rounded-lg border border-border/60 px-3 py-2">
      <summary className="cursor-pointer text-[11px] font-semibold text-foreground">
        {target.targetName ?? target.targetId}
        <span className="font-normal text-faint">
          {' · '}
          {target.auras.length} {target.auras.length === 1 ? 'status' : 'statuses'}
        </span>
      </summary>
      <ul className="mt-2">
        {target.auras.map((aura) => (
          <AuraRow key={aura.key} aura={aura} />
        ))}
      </ul>
    </details>
  );
}

/** Status uptime per party member, merged across sources, from lines 26/30. */
export function AuraUptimeSection() {
  const [scope, setScope] = useState<PullScope>('current');
  const { durationMs, targets } = useAuraUptime(scope);
  const localName = useCombatStore((state) => state.primaryPlayer?.name);

  return (
    <section aria-labelledby="aura-uptime-heading">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="size-3.5 text-faint" aria-hidden="true" />
          <h3 id="aura-uptime-heading" className="text-xs font-semibold text-foreground">
            Status uptime
          </h3>
        </div>
        <Segmented
          value={scope}
          options={SCOPE_OPTIONS}
          onChange={setScope}
          ariaLabel="Status uptime pull"
          size="xs"
        />
      </div>
      <p className="mt-1 text-[10px] text-faint">
        Share of the pull ({formatDuration(durationMs)}) each status was on a party member.
        Statuses gained before the pull and never removed are not seen.
      </p>

      {targets.length === 0 ? (
        <p className="mt-3 text-[11px] text-faint">No party statuses recorded for this pull.</p>
      ) : (
        <div className="mt-3 space-y-2">
          {targets.map((target) => (
            <TargetUptime
              key={target.targetId}
              target={target}
              open={target.targetName === localName}
            />
          ))}
        </div>
      )}
    </section>
  );
}
