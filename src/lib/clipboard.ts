/**
 * Copy plain text using a temporary textarea and `document.execCommand`.
 *
 * This is deliberately tried before the async Clipboard API because
 * OverlayPlugin embeds CEF 95, where `navigator.clipboard` can exist but reject
 * writes. The synchronous path also runs directly inside the click's user
 * activation, which `execCommand('copy')` requires in some CEF builds.
 */
function copyWithExecCommand(text: string): boolean {
  if (typeof document.execCommand !== 'function') return false;

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.setAttribute('aria-hidden', 'true');
  textarea.tabIndex = -1;
  textarea.style.position = 'fixed';
  textarea.style.top = '0';
  textarea.style.left = '-9999px';
  textarea.style.width = '1px';
  textarea.style.height = '1px';
  textarea.style.opacity = '0';

  const previousFocus = document.activeElement;
  document.body.appendChild(textarea);

  try {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch (error) {
    console.warn('[Clipboard] execCommand copy failed.', error);
    return false;
  } finally {
    textarea.remove();
    if (previousFocus instanceof HTMLElement) {
      previousFocus.focus();
    }
  }
}

/**
 * Copy text, preferring the CEF-compatible synchronous path and falling back to
 * the Clipboard API. Returns whether a copy attempt reported success.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (copyWithExecCommand(text)) return true;

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      console.warn('[Clipboard] navigator.clipboard.writeText failed.', error);
    }
  }

  return false;
}
