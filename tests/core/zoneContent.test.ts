import { describe, expect, it } from 'vitest';
import { lookupZoneContentKind } from '@/core/combat/zoneContent';

describe('lookupZoneContentKind', () => {
  it('classifies known zones from game data', () => {
    expect(lookupZoneContentKind(1036)).toBe('dungeon'); // Sastasha
    expect(lookupZoneContentKind(1002)).toBe('raid'); // Gates of Pandæmonium
  });

  it('returns undefined for unknown, non-duty, or missing zones', () => {
    expect(lookupZoneContentKind(1001)).toBeUndefined(); // Strategy Room
    expect(lookupZoneContentKind(999_999)).toBeUndefined();
    expect(lookupZoneContentKind(undefined)).toBeUndefined();
  });
});
