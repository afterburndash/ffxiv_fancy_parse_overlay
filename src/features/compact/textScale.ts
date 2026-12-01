import type { OverlayTextSize } from '@/store/settingsStore';

/**
 * Mirrors `--ol-scale` in `src/overlay/overlay.css`. The overlay's CSS scales
 * itself; the ECharts canvas cannot read that variable, so it takes the same
 * multiplier as a number. Keep the two in sync.
 */
export const OVERLAY_TEXT_SCALE: Record<OverlayTextSize, number> = {
  small: 1,
  medium: 1.18,
  large: 1.4,
  xlarge: 1.65,
};
