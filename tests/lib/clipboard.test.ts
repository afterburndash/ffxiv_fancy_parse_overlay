import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyTextToClipboard } from '@/lib/clipboard';

const originalExecCommand = document.execCommand;
const originalClipboard = navigator.clipboard;

function setExecCommand(value: typeof document.execCommand | undefined): void {
  Object.defineProperty(document, 'execCommand', {
    configurable: true,
    value,
  });
}

function setClipboard(value: unknown): void {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value,
  });
}

afterEach(() => {
  setExecCommand(originalExecCommand);
  setClipboard(originalClipboard);
  vi.restoreAllMocks();
});

describe('copyTextToClipboard', () => {
  it('uses execCommand first and cleans up the temporary textarea', async () => {
    const execCommand = vi.fn(() => true);
    setExecCommand(execCommand);
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });

    await expect(copyTextToClipboard('http://127.0.0.1:4173/')).resolves.toBe(
      true,
    );

    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(writeText).not.toHaveBeenCalled();
    expect(document.querySelectorAll('textarea')).toHaveLength(0);
  });

  it('falls back to the Clipboard API when execCommand fails', async () => {
    setExecCommand(vi.fn(() => false));
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });

    await expect(copyTextToClipboard('http://127.0.0.1:4173/')).resolves.toBe(
      true,
    );
    expect(writeText).toHaveBeenCalledWith('http://127.0.0.1:4173/');
  });

  it('reports failure when both clipboard paths fail', async () => {
    setExecCommand(vi.fn(() => false));
    setClipboard({
      writeText: vi.fn().mockRejectedValue(new Error('not allowed')),
    });

    await expect(copyTextToClipboard('http://127.0.0.1:4173/')).resolves.toBe(
      false,
    );
  });
});
