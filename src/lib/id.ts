let fallbackCounter = 0;

/**
 * Generate a unique ID without requiring `crypto.randomUUID`, which is not
 * guaranteed in older OverlayPlugin CEF builds.
 */
export function createId(prefix: string): string {
  const cryptoObject = globalThis.crypto;

  if (typeof cryptoObject?.randomUUID === 'function') {
    return `${prefix}-${cryptoObject.randomUUID()}`;
  }

  fallbackCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${fallbackCounter.toString(36)}`;
}
