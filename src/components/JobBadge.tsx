import { LIMIT_BREAK_NAME } from '@/core/models/combat';
import { getJobDefinition, type Job } from '@/core/models/jobs';
import { cn } from '@/lib/utils';

interface JobBadgeProps {
  job?: Job;
  jobName?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  /** Render only the icon art, without the badge background or border. */
  bare?: boolean;
}

const sizeClasses = {
  xs: 'size-6 rounded-md text-[8px]',
  sm: 'size-8 rounded-lg text-[10px]',
  md: 'size-9 rounded-lg text-[11px]',
  lg: 'size-12 rounded-xl text-sm',
} as const;

// These icons' art fills the whole 64px canvas; the rest keep ~6px of margin.
// Scale them down so every job reads at the same visual size.
const FULL_BLEED_ICONS = new Set(['pct', 'rpr', 'sge', 'vpr']);
const FULL_BLEED_SCALE = 53 / 64;

const iconModules = import.meta.glob('../assets/job-icons/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

function iconSrc(abbreviation: string): string | undefined {
  return iconModules[`../assets/job-icons/${abbreviation.toLowerCase()}.png`];
}

/**
 * A job icon on the job-color badge, or a standalone icon with `bare`. The
 * icon is decorative in badge mode; the wrapper keeps an accessible job name via
 * aria-label and title. If an icon is unavailable, the three-letter abbreviation
 * remains as a fallback.
 */
export function JobBadge({
  job,
  jobName,
  size = 'md',
  className,
  bare = false,
}: JobBadgeProps) {
  const definition = getJobDefinition(job);
  const label =
    definition?.abbreviation ?? (jobName === LIMIT_BREAK_NAME ? 'LB' : '—');
  const name = definition?.name ?? jobName ?? 'Unknown job';
  const icon = definition ? iconSrc(definition.abbreviation) : undefined;
  const fullBleed =
    definition !== undefined &&
    FULL_BLEED_ICONS.has(definition.abbreviation.toLowerCase());
  const iconScale = fullBleed ? { transform: `scale(${FULL_BLEED_SCALE})` } : undefined;

  if (bare) {
    return icon ? (
      <img
        src={icon}
        alt={name}
        title={name}
        draggable={false}
        style={iconScale}
        className={cn('shrink-0 object-contain', className)}
      />
    ) : (
      <span
        aria-label={name}
        title={name}
        className={cn('shrink-0 font-semibold', className)}
      >
        {label}
      </span>
    );
  }

  return (
    <span
      aria-label={name}
      title={name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden border font-semibold tracking-[0.04em]',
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
              padding: 2,
            }
          : { padding: 2 }
      }
    >
      {icon ? (
        <img
          src={icon}
          alt=""
          aria-hidden="true"
          draggable={false}
          style={{ width: '70%', height: '70%', ...iconScale }}
          className="object-contain"
        />
      ) : (
        label
      )}
    </span>
  );
}
