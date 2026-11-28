import { getJobDefinition, type Job } from '@/core/models/jobs';
import { cn } from '@/lib/utils';

interface JobBadgeProps {
  job?: Job;
  jobName?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeClasses = {
  xs: 'size-6 rounded-md text-[8px]',
  sm: 'size-8 rounded-lg text-[10px]',
  md: 'size-9 rounded-lg text-[11px]',
  lg: 'size-12 rounded-xl text-sm',
} as const;

/**
 * A text job badge instead of game icons, so the prototype has no third-party
 * art licensing dependency. The job color is metadata, not a damage signal.
 */
export function JobBadge({
  job,
  jobName,
  size = 'md',
  className,
}: JobBadgeProps) {
  const definition = getJobDefinition(job);
  const label = definition?.abbreviation ?? '—';
  const name = definition?.name ?? jobName ?? 'Unknown job';

  return (
    <span
      aria-label={name}
      title={name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center border font-semibold tracking-[0.04em]',
        definition
          ? 'border-current/25'
          : 'border-border bg-white/[0.04] text-faint',
        sizeClasses[size],
        className,
      )}
      style={
        definition
          ? {
              color: definition.color,
              backgroundColor: `${definition.color}18`,
              borderColor: `${definition.color}3d`,
            }
          : undefined
      }
    >
      {label}
    </span>
  );
}
