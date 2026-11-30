/**
 * OverlayPlugin integration settings live here, not in components or stores.
 *
 * The WebSocket URL itself is not configured by this app: OverlayPlugin adds
 * `?OVERLAY_WS=...` to the overlay URL when its WebSocket server is used. This
 * keeps connection details out of application code.
 */
export const OVERLAYPLUGIN_COMMON_URL =
  import.meta.env.VITE_OVERLAYPLUGIN_COMMON_URL?.trim() ||
  'https://overlayplugin.github.io/OverlayPlugin/assets/shared/common.min.js';

export const COMMON_JS_LOAD_TIMEOUT_MS = 8_000;
export const HEARTBEAT_INTERVAL_MS = 10_000;
export const HEARTBEAT_TIMEOUT_MS = 4_000;
export const HEARTBEAT_STALE_AFTER_FAILURES = 2;
export const HEARTBEAT_DISCONNECTED_AFTER_FAILURES = 4;
/** Re-send the event subscription when a heartbeat succeeds but no event has arrived for this long. */
export const RESUBSCRIBE_AFTER_SILENCE_MS = 5_000;
/** At most one protocol warning per event type within this window. */
export const WARNING_RATE_LIMIT_MS = 5_000;
