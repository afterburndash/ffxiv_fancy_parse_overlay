import type { DataSource } from '@/core/models/combat';
import type { SourcePreference } from '@/store/settingsStore';

export interface SourceResolutionInput {
  preference: SourcePreference;
  /** `window.location.search`, including the leading `?` when present. */
  search: string;
  overlayAvailable: boolean;
}

export interface SourceResolution {
  mode: DataSource;
  reason: string;
  fromUrl: boolean;
}

/**
 * Decide whether the session should use live OverlayPlugin data or the local
 * simulation.
 *
 * Priority:
 * 1. `?mode=live|simulation` — useful for testing and for fixed overlay URLs.
 * 2. The persisted user preference, when it is not `auto`.
 * 3. OverlayPlugin environment detection.
 * 4. Simulation as the safe development default.
 */
export function resolveSourceMode({
  preference,
  search,
  overlayAvailable,
}: SourceResolutionInput): SourceResolution {
  const requested = new URLSearchParams(search).get('mode')?.trim().toLowerCase();

  if (requested === 'live' || requested === 'simulation') {
    return {
      mode: requested,
      reason: `Selected by the ?mode=${requested} URL parameter.`,
      fromUrl: true,
    };
  }

  if (preference === 'live' || preference === 'simulation') {
    return {
      mode: preference,
      reason: `Selected by the saved data-source preference (${preference}).`,
      fromUrl: false,
    };
  }

  if (overlayAvailable) {
    return {
      mode: 'live',
      reason: 'OverlayPlugin was detected, so live mode was selected automatically.',
      fromUrl: false,
    };
  }

  return {
    mode: 'simulation',
    reason:
      'No OverlayPlugin transport was detected, so the synthetic encounter was selected.',
    fromUrl: false,
  };
}
