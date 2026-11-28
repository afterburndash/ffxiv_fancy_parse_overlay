import { describe, expect, it } from 'vitest';
import { resolveSourceMode } from '@/services/sourceResolution';

describe('resolveSourceMode', () => {
  it('lets the URL parameter override the saved preference', () => {
    const resolution = resolveSourceMode({
      preference: 'live',
      search: '?mode=simulation',
      overlayAvailable: true,
    });

    expect(resolution.mode).toBe('simulation');
    expect(resolution.fromUrl).toBe(true);
  });

  it('accepts ?mode=live even when OverlayPlugin is not detected', () => {
    const resolution = resolveSourceMode({
      preference: 'simulation',
      search: '?mode=live',
      overlayAvailable: false,
    });

    expect(resolution.mode).toBe('live');
    expect(resolution.fromUrl).toBe(true);
  });

  it('ignores unknown URL values', () => {
    const resolution = resolveSourceMode({
      preference: 'live',
      search: '?mode=production',
      overlayAvailable: true,
    });

    expect(resolution.mode).toBe('live');
    expect(resolution.fromUrl).toBe(false);
  });

  it('uses an explicit saved preference in auto mode', () => {
    expect(
      resolveSourceMode({
        preference: 'simulation',
        search: '',
        overlayAvailable: true,
      }).mode,
    ).toBe('simulation');

    expect(
      resolveSourceMode({
        preference: 'live',
        search: '',
        overlayAvailable: false,
      }).mode,
    ).toBe('live');
  });

  it('detects OverlayPlugin under the auto preference', () => {
    expect(
      resolveSourceMode({
        preference: 'auto',
        search: '',
        overlayAvailable: true,
      }).mode,
    ).toBe('live');
  });

  it('falls back to simulation when nothing else is available', () => {
    const resolution = resolveSourceMode({
      preference: 'auto',
      search: '',
      overlayAvailable: false,
    });

    expect(resolution.mode).toBe('simulation');
    expect(resolution.reason).toContain('No OverlayPlugin');
  });
});
