const integerFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

const oneDecimalFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 1,
});

const compactFormatter = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 2,
});

export function formatNumber(value: number | undefined, maximumFractionDigits = 0): string {
  if (value === undefined || !Number.isFinite(value)) return '—';
  if (maximumFractionDigits <= 0) return integerFormatter.format(value);
  return oneDecimalFormatter.format(value);
}

export function formatRate(value: number | undefined): string {
  return formatNumber(value, 0);
}

const compactTenthsFormatter = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function formatCompact(
  value: number | undefined,
  tenths = false,
): string {
  if (value === undefined || !Number.isFinite(value)) return '—';
  return (tenths ? compactTenthsFormatter : compactFormatter).format(value);
}

export function formatPercent(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return '—';
  return `${integerFormatter.format(value)}%`;
}

/** Format an elapsed duration as `MM:SS` or `H:MM:SS`. */
export function formatDuration(milliseconds: number | undefined): string {
  if (milliseconds === undefined || !Number.isFinite(milliseconds) || milliseconds < 0) {
    return '—';
  }

  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const paddedSeconds = String(seconds).padStart(2, '0');

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${paddedSeconds}`;
  }

  return `${String(minutes).padStart(2, '0')}:${paddedSeconds}`;
}

export function formatRelativeTime(
  timestamp: number | undefined,
  now = Date.now(),
): string {
  if (timestamp === undefined || !Number.isFinite(timestamp)) return 'never';

  const elapsedSeconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (elapsedSeconds < 3) return 'just now';
  if (elapsedSeconds < 60) return `${elapsedSeconds}s ago`;

  const minutes = Math.floor(elapsedSeconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

export function formatSpeed(speed: number): string {
  return `${speed}×`;
}
