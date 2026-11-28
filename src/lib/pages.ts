export type AppPage = 'index.html' | 'overlay.html';

type Mode = 'live' | 'simulation';

function readMode(search: string): Mode | undefined {
  const mode = new URLSearchParams(search).get('mode');
  return mode === 'live' || mode === 'simulation' ? mode : undefined;
}

/**
 * Build a link between the dashboard and the compact overlay while preserving
 * the parameters that decide which data source to use.
 *
 * OverlayPlugin's common.js reads `OVERLAY_WS` directly from `location.href`
 * and passes it to `new WebSocket(...)` without decoding it. URLSearchParams
 * would percent-encode the URL and break the connection, so this function
 * assembles the small query string manually.
 */
export function buildPageHref(page: AppPage, search: string): string {
  const current = new URLSearchParams(search);
  const mode = readMode(search);
  const overlayWs = current.get('OVERLAY_WS');
  const parts: string[] = [];

  if (mode) parts.push(`mode=${mode}`);
  if (overlayWs) parts.push(`OVERLAY_WS=${overlayWs}`);

  return parts.length > 0 ? `${page}?${parts.join('&')}` : page;
}

export interface AbsolutePageHrefOptions {
  /**
   * Added for live/auto dashboards opened in a normal browser when the source
   * page did not carry an explicit OVERLAY_WS parameter.
   */
  defaultOverlayWs?: string;
}

/**
 * Resolve a page link against the current origin, preserving a raw WebSocket
 * parameter and optionally adding a default one for live mode.
 */
export function buildAbsolutePageHref(
  page: AppPage,
  search: string,
  baseHref: string,
  options: AbsolutePageHrefOptions = {},
): string {
  const current = new URLSearchParams(search);
  const mode = readMode(search);
  const overlayWs =
    current.get('OVERLAY_WS') ??
    (mode !== 'simulation' ? options.defaultOverlayWs : undefined);

  const base = new URL(page, baseHref);
  const parts: string[] = [];

  if (mode) parts.push(`mode=${mode}`);
  if (overlayWs) parts.push(`OVERLAY_WS=${overlayWs}`);

  const path = `${base.origin}${base.pathname}`;
  return parts.length > 0 ? `${path}?${parts.join('&')}` : path;
}

export function openPageInNewWindow(page: AppPage): void {
  const href = buildPageHref(page, window.location.search);
  window.open(href, '_blank', 'noopener,noreferrer');
}
