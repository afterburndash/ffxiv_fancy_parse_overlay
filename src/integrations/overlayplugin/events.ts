import type { ConnectionTransport } from '@/core/models/combat';

export const OVERLAY_EVENT_NAMES = [
  'CombatData',
  'LogLine',
  'ChangeZone',
  'ChangePrimaryPlayer',
  'PartyChanged',
] as const;

export type OverlayEventName = (typeof OVERLAY_EVENT_NAMES)[number];

export interface OverlayPluginApi {
  ready?: boolean;
  callHandler?: (
    message: string,
    callback?: (response: string) => void,
  ) => void;
}

export interface OverlayPluginWindow {
  addOverlayListener?: (
    event: string,
    callback: (payload: unknown) => void,
  ) => void;
  removeOverlayListener?: (
    event: string,
    callback: (payload: unknown) => void,
  ) => void;
  callOverlayHandler?: (message: Record<string, unknown>) => Promise<unknown>;
  startOverlayEvents?: () => void;
  OverlayPluginApi?: OverlayPluginApi;
}

declare global {
  // The shared OverlayPlugin library augments `window` at runtime.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface Window extends OverlayPluginWindow {}
}

export interface OverlayEnvironment {
  inOverlay: boolean;
  transport: ConnectionTransport;
  websocketUrl?: string;
}

export function detectOverlayEnvironment(
  scope: Window = window,
): OverlayEnvironment {
  const websocketUrl = new URLSearchParams(scope.location.search).get('OVERLAY_WS');
  const hasWebSocket = Boolean(websocketUrl);
  const hasCefApi = isEmbeddedOverlayBrowser(scope);

  return {
    inOverlay: hasWebSocket || hasCefApi,
    transport: hasWebSocket ? 'websocket' : hasCefApi ? 'cef' : 'unknown',
    websocketUrl: websocketUrl ?? undefined,
  };
}

/** True inside OverlayPlugin's embedded CEF browser. */
export function isEmbeddedOverlayBrowser(scope: Window = window): boolean {
  return Boolean(scope.OverlayPluginApi);
}

export function hasOverlayPluginApi(scope: Window = window): boolean {
  return (
    typeof scope.addOverlayListener === 'function' &&
    typeof scope.removeOverlayListener === 'function' &&
    typeof scope.callOverlayHandler === 'function' &&
    typeof scope.startOverlayEvents === 'function'
  );
}

/**
 * Ask OverlayPlugin to open `url` in the system's default browser. OverlayPlugin
 * appends `OVERLAY_WS` for its own WSServer, so the page arrives connected.
 * Resolves false when the API is missing or the handler reports an error (for
 * example, WSServer is not running).
 */
export async function openWebsiteWithWs(
  url: string,
  scope: Window = window,
): Promise<boolean> {
  const call = scope.callOverlayHandler;
  if (typeof call !== 'function') return false;

  try {
    const result: unknown = await call.call(scope, {
      call: 'openWebsiteWithWS',
      url,
    });
    if (typeof result === 'object' && result !== null && '$error' in result) {
      console.warn('[OverlayPlugin] openWebsiteWithWS failed:', result.$error);
      return false;
    }
    return true;
  } catch (error) {
    console.warn('[OverlayPlugin] openWebsiteWithWS failed.', error);
    return false;
  }
}
