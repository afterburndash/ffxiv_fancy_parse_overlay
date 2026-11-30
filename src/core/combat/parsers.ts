/**
 * Parsing helpers for values exported by ACT's MiniParse event source.
 *
 * ACT exports most values as strings. Missing or non-numeric values are often
 * `"---"`, an empty string, or `"N/A"`. These helpers return `undefined` for
 * unavailable data so the UI can render an explicit placeholder instead of a
 * fabricated zero.
 */

const PLAIN_NUMBER = /^-?\d+(?:\.\d+)?$/;
// Commas are accepted only as thousands separators; a decimal comma such as
// "327394,16" is ambiguous and must not collapse into 32739416.
const THOUSANDS_NUMBER = /^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/;

export function parseActNumber(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }

  if (typeof value !== 'string') return undefined;

  const trimmed = value.trim();
  const normalized = THOUSANDS_NUMBER.test(trimmed)
    ? trimmed.replaceAll(',', '')
    : trimmed;
  if (!PLAIN_NUMBER.test(normalized)) return undefined;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function parseActPercent(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }

  if (typeof value !== 'string') return undefined;

  const normalized = value.trim().replace(/%$/, '');
  return parseActNumber(normalized);
}

/**
 * Parse ACT's `DURATION` (seconds) or `duration` (`MM:SS` / `HH:MM:SS`).
 * Returns milliseconds.
 */
export function parseActDurationMs(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value * 1000 : undefined;
  }

  if (typeof value !== 'string') return undefined;

  const trimmed = value.trim();
  if (!trimmed) return undefined;

  if (trimmed.includes(':')) {
    return parseClockDurationMs(trimmed);
  }

  const seconds = parseActNumber(trimmed);
  return seconds !== undefined && seconds >= 0 ? seconds * 1000 : undefined;
}

export function parseClockDurationMs(value: string): number | undefined {
  const parts = value.trim().split(':');
  if (parts.length < 2 || parts.length > 3) return undefined;

  const numbers = parts.map((part) => Number(part));
  if (numbers.some((part) => !Number.isFinite(part) || part < 0)) {
    return undefined;
  }

  const seconds = numbers.at(-1) ?? 0;
  const minutes = numbers.at(-2) ?? 0;
  const hours = numbers.length === 3 ? (numbers[0] ?? 0) : 0;

  if (seconds >= 60 || (numbers.length === 3 && minutes >= 60)) {
    return undefined;
  }

  return ((hours * 60 + minutes) * 60 + seconds) * 1000;
}

export function parseBoolean(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === '1') return true;
  if (value === 0 || value === '0') return false;
  if (typeof value !== 'string') return undefined;

  const normalized = value.trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  return undefined;
}

export function readNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function parseLogTimestamp(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function parseHexId(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number.parseInt(value, 16);
  return Number.isFinite(parsed) ? parsed : undefined;
}

interface ParsedMaxHit {
  name?: string;
  amount?: number;
}

/**
 * ACT's `maxhit` export is formatted as `Ability name-Damage`, for example
 * `Nobono Nobo-Fire-249` or `Heavens' Thrust-102772`. Ability names may contain
 * hyphens, so split at the final numeric segment rather than the first hyphen.
 */
export function parseActMaxHit(value: unknown): ParsedMaxHit {
  const raw = readNonEmptyString(value);
  if (!raw || raw === '---' || raw.toUpperCase() === 'N/A') return {};

  const match = /^(.*)-([\d,]+(?:\.\d+)?)\s*$/.exec(raw);
  if (!match) return { name: raw };

  return {
    name: readNonEmptyString(match[1]),
    amount: parseActNumber(match[2]),
  };
}
