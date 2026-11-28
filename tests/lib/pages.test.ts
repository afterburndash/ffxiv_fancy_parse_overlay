import { describe, expect, it } from 'vitest';
import {
  buildAbsolutePageHref,
  buildPageHref,
} from '@/lib/pages';

describe('buildPageHref', () => {
  it('links to the other page without parameters', () => {
    expect(buildPageHref('overlay.html', '')).toBe('overlay.html');
  });

  it('preserves a valid mode', () => {
    expect(buildPageHref('overlay.html', '?mode=simulation')).toBe(
      'overlay.html?mode=simulation',
    );
    expect(buildPageHref('index.html', '?mode=live')).toBe(
      'index.html?mode=live',
    );
  });

  it('preserves an unencoded OverlayPlugin WebSocket transport', () => {
    const href = buildPageHref(
      'overlay.html',
      '?OVERLAY_WS=ws://127.0.0.1:10501/ws&mode=live',
    );

    expect(href).toContain('overlay.html?');
    expect(href).toContain('mode=live');
    expect(href).toContain('OVERLAY_WS=ws://127.0.0.1:10501/ws');
    expect(href).not.toContain('%3A');
  });

  it('decodes an already-encoded WebSocket parameter before rebuilding it', () => {
    const href = buildPageHref(
      'overlay.html',
      '?OVERLAY_WS=ws%3A%2F%2F127.0.0.1%3A10501%2Fws',
    );

    expect(href).toBe('overlay.html?OVERLAY_WS=ws://127.0.0.1:10501/ws');
  });

  it('ignores unrelated and invalid parameters', () => {
    expect(buildPageHref('overlay.html', '?mode=production&foo=bar')).toBe(
      'overlay.html',
    );
  });
});

describe('buildAbsolutePageHref', () => {
  const base = 'http://127.0.0.1:4173/overlay.html?mode=simulation';

  it('resolves the dashboard against the current origin', () => {
    expect(
      buildAbsolutePageHref('index.html', '?mode=simulation', base),
    ).toBe('http://127.0.0.1:4173/index.html?mode=simulation');
  });

  it('adds the default WebSocket URL for live mode only', () => {
    expect(
      buildAbsolutePageHref('index.html', '', base, {
        defaultOverlayWs: 'ws://127.0.0.1:10501/ws',
      }),
    ).toBe(
      'http://127.0.0.1:4173/index.html?OVERLAY_WS=ws://127.0.0.1:10501/ws',
    );

    expect(
      buildAbsolutePageHref('index.html', '?mode=simulation', base, {
        defaultOverlayWs: 'ws://127.0.0.1:10501/ws',
      }),
    ).toBe('http://127.0.0.1:4173/index.html?mode=simulation');
  });

  it('does not percent-encode an existing WebSocket URL', () => {
    const href = buildAbsolutePageHref(
      'index.html',
      '?OVERLAY_WS=ws://127.0.0.1:10501/ws',
      base,
    );

    expect(href).toBe(
      'http://127.0.0.1:4173/index.html?OVERLAY_WS=ws://127.0.0.1:10501/ws',
    );
  });
});
