import { describe, expect, it, vi } from 'vitest';
import { openWebsiteWithWs } from '@/integrations/overlayplugin/events';

function scopeWith(callOverlayHandler?: unknown): Window {
  return { callOverlayHandler } as unknown as Window;
}

describe('openWebsiteWithWs', () => {
  it('calls OverlayPlugin with the URL and reports success', async () => {
    const call = vi.fn().mockResolvedValue({});
    await expect(
      openWebsiteWithWs('https://example.test/index.html', scopeWith(call)),
    ).resolves.toBe(true);
    expect(call).toHaveBeenCalledWith({
      call: 'openWebsiteWithWS',
      url: 'https://example.test/index.html',
    });
  });

  it('returns false without the API, on $error, or on rejection', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(openWebsiteWithWs('u', scopeWith())).resolves.toBe(false);
    await expect(
      openWebsiteWithWs(
        'u',
        scopeWith(vi.fn().mockResolvedValue({ $error: 'WSServer is not running' })),
      ),
    ).resolves.toBe(false);
    await expect(
      openWebsiteWithWs('u', scopeWith(vi.fn().mockRejectedValue(new Error('x')))),
    ).resolves.toBe(false);
  });
});
