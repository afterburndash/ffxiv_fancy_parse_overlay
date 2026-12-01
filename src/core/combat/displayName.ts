import { isLimitBreakName } from '@/core/models/combat';

/**
 * How a player name is shown where horizontal space is tight (the split
 * overlay view). `hidden` returns an empty string; callers keep the full name
 * for tooltips and screen readers.
 */
export type NameStyle = 'full' | 'short' | 'initials' | 'hidden';

function words(name: string): string[] {
  return name.trim().split(/\s+/).filter(Boolean);
}

function firstLetter(word: string): string {
  return Array.from(word)[0]?.toLocaleUpperCase('en-US') ?? '';
}

/**
 * Abbreviate an FFXIV character name.
 *
 * - `short`: first name plus last-name initial ("Aria Voss" → "Aria V.").
 * - `initials`: one letter per end of the name ("Aria Voss" → "AV"); a single
 *   word keeps its first two letters.
 *
 * Limit Break is not a person, so `short` leaves it alone and `initials`
 * yields the same "LB" label used by the job badge.
 */
export function abbreviateName(name: string, style: NameStyle): string {
  if (style === 'hidden') return '';

  const parts = words(name);
  if (style === 'full' || parts.length === 0) return name.trim();

  if (isLimitBreakName(name)) {
    return style === 'initials' ? 'LB' : name.trim();
  }

  const [first] = parts;
  const last = parts.at(-1);

  if (style === 'short') {
    return parts.length === 1 || !first || !last
      ? name.trim()
      : `${first} ${firstLetter(last)}.`;
  }

  if (parts.length === 1) return Array.from(parts[0] ?? '').slice(0, 2).join('');
  return `${firstLetter(first ?? '')}${firstLetter(last ?? '')}`;
}
