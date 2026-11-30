import type { StatusTone } from '@/core/combat/statusView';

export type GRStatusTone = 'active' | 'success' | 'warning' | 'danger' | 'idle';

/** Graphic Realism draws a healthy connection with its "active" accent. */
export function grTone(tone: StatusTone): GRStatusTone {
  return tone === 'success' ? 'active' : tone;
}
