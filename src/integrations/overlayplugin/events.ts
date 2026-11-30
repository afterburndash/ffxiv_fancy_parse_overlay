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
