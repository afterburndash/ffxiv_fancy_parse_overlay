import { COMMON_JS_LOAD_TIMEOUT_MS, OVERLAYPLUGIN_COMMON_URL } from './config';
import { hasOverlayPluginApi } from './events';

const SCRIPT_ID = 'overlayplugin-common-js';
let inFlightLoad: Promise<void> | null = null;

interface LoadOptions {
  timeoutMs?: number;
  document?: Document;
  scope?: Window;
}

/**
 * Load OverlayPlugin's official shared library on demand.
 *
 * It is loaded only when live mode is selected. Simulation mode therefore works
 * with no network access and no ACT installation. If the CDN is unavailable,
 * `VITE_OVERLAYPLUGIN_COMMON_URL` can point at a vendored copy.
 */
export function loadOverlayPluginCommon(
  url = OVERLAYPLUGIN_COMMON_URL,
  options: LoadOptions = {},
): Promise<void> {
  const doc = options.document ?? document;
  const scope = options.scope ?? window;
  const timeoutMs = options.timeoutMs ?? COMMON_JS_LOAD_TIMEOUT_MS;

  if (hasOverlayPluginApi(scope)) return Promise.resolve();
  if (inFlightLoad) return inFlightLoad;

  inFlightLoad = new Promise<void>((resolve, reject) => {
    const existing = doc.getElementById(SCRIPT_ID);
    if (existing) existing.remove();

    const script = doc.createElement('script');
    script.id = SCRIPT_ID;
    script.src = url;
    script.async = true;

    let settled = false;
    const timeout = window.setTimeout(() => {
      finish(new Error(`Timed out loading OverlayPlugin common.js from ${url}.`));
    }, timeoutMs);

    function finish(error?: Error): void {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);

      if (error) {
        script.remove();
        inFlightLoad = null;
        reject(error);
        return;
      }

      if (!hasOverlayPluginApi(scope)) {
        script.remove();
        inFlightLoad = null;
        reject(
          new Error(
            'OverlayPlugin common.js loaded but did not expose the expected API functions.',
          ),
        );
        return;
      }

      resolve();
    }

    script.addEventListener('load', () => finish());
    script.addEventListener('error', () => {
      finish(new Error(`Failed to load OverlayPlugin common.js from ${url}.`));
    });

    doc.head.append(script);
  });

  return inFlightLoad;
}
