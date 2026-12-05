import { describe, expect, it } from 'vitest';
import {
  decodeActionEffects,
  decodeEffectAmount,
} from '@/core/events/actionEffects';

/** A line 21 with the given effect pairs at indices 8+ and zero padding. */
function abilityLine(...pairs: [string, string][]): string[] {
  const effects = pairs.flat();
  return [
    '21',
    '2026-11-27T10:15:30.0000000+09:00',
    '4000BEEF',
    'The Gilded Warden',
    '200',
    'Gilded Ruin',
    '10FF0001',
    'Aria Voss',
    ...effects,
    ...Array.from({ length: 16 - effects.length }, () => '0'),
    '50000',
    '100000',
  ];
}

describe('decodeEffectAmount', () => {
  it('reads the first two bytes for normal damage (cactbot examples)', () => {
    expect(decodeEffectAmount('47280000')).toBe(18216);
    expect(decodeEffectAmount('565D0000')).toBe(22109);
    expect(decodeEffectAmount('4620000')).toBe(0x0462);
  });

  it('reads D A B when the 0x4000 big-damage flag is set', () => {
    expect(decodeEffectAmount('423F400F')).toBe(999_999);
  });

  it('returns undefined for non-hex input', () => {
    expect(decodeEffectAmount('')).toBeUndefined();
    expect(decodeEffectAmount('xyz')).toBeUndefined();
  });
});

describe('decodeActionEffects', () => {
  it('decodes damage with crit and direct-hit severity bits', () => {
    expect(decodeActionEffects(abilityLine(['750003', '47280000']))).toEqual([
      { kind: 'damage', amount: 18216, critical: false, directHit: false },
    ]);
    expect(decodeActionEffects(abilityLine(['44714003', '47280000']))[0])
      .toMatchObject({ critical: false, directHit: true });
    expect(decodeActionEffects(abilityLine(['6003', '47280000']))[0])
      .toMatchObject({ critical: true, directHit: true });
  });

  it('finds damage shifted out of the first pair and keeps heals', () => {
    const effects = decodeActionEffects(
      abilityLine(['1E', '12340000'], ['200004', '10000'], ['5', '565D0000']),
    );
    expect(effects).toEqual([
      { kind: 'heal', amount: 1, critical: true, directHit: false },
      { kind: 'damage', amount: 22109, critical: false, directHit: false },
    ]);
  });

  it('reports instant death without an amount and ignores misses', () => {
    expect(
      decodeActionEffects(abilityLine(['1', '0'], ['33', '0'])),
    ).toEqual([
      { kind: 'instant-death', amount: undefined, critical: false, directHit: false },
    ]);
  });

  it('returns no effects for a short or empty line', () => {
    expect(decodeActionEffects(['21', 'ts'])).toEqual([]);
  });
});
