import type { ActionEffect } from '@/core/models/events';

/** Effect-pair slots on lines 21/22: eight [flags, value] pairs at indices 8–23. */
const FIRST_EFFECT_INDEX = 8;
const EFFECT_PAIR_COUNT = 8;

const DAMAGE_TYPES = new Set([0x03, 0x05, 0x06]);
const HEAL_TYPE = 0x04;
const INSTANT_DEATH_TYPE = 0x33;
const BIG_DAMAGE_MASK = 0x4000;
const CRIT_BIT = 0x20;
const DIRECT_HIT_BIT = 0x40;

function hex(value: string | undefined): number | undefined {
  if (!value || !/^[0-9a-f]{1,8}$/i.test(value.trim())) return undefined;
  return Number.parseInt(value.trim(), 16);
}

/**
 * Decode one value into an amount (cactbot LogGuide, "Ability Damage").
 * Pad to ABCD bytes: normally the amount is AB; when 0x4000 is set it is DAB.
 */
export function decodeEffectAmount(valueHex: string): number | undefined {
  const value = hex(valueHex);
  if (value === undefined) return undefined;

  const a = (value >>> 24) & 0xff;
  const b = (value >>> 16) & 0xff;
  const d = value & 0xff;
  return (value & BIG_DAMAGE_MASK) !== 0
    ? (d << 16) | (a << 8) | b
    : (a << 8) | b;
}

/**
 * Decode the damage, heal and instant-death entries of a line 21/22.
 *
 * Pairs are iterated rather than read from a fixed slot because a heal or
 * status entry can shift damage out of the first pair. Other effect types
 * (misses, statuses, aggro) are not returned.
 */
export function decodeActionEffects(line: readonly string[]): ActionEffect[] {
  const effects: ActionEffect[] = [];

  for (let pair = 0; pair < EFFECT_PAIR_COUNT; pair += 1) {
    const flags = hex(line[FIRST_EFFECT_INDEX + pair * 2]);
    const valueHex = line[FIRST_EFFECT_INDEX + pair * 2 + 1];
    if (flags === undefined || valueHex === undefined) continue;

    const type = flags & 0xff;
    if (DAMAGE_TYPES.has(type)) {
      const severity = (flags >>> 8) & 0xff;
      effects.push({
        kind: 'damage',
        amount: decodeEffectAmount(valueHex),
        critical: (severity & CRIT_BIT) !== 0,
        directHit: (severity & DIRECT_HIT_BIT) !== 0,
      });
    } else if (type === HEAL_TYPE) {
      const severity = (flags >>> 16) & 0xff;
      effects.push({
        kind: 'heal',
        amount: decodeEffectAmount(valueHex),
        critical: (severity & CRIT_BIT) !== 0,
        directHit: false,
      });
    } else if (type === INSTANT_DEATH_TYPE) {
      effects.push({
        kind: 'instant-death',
        amount: undefined,
        critical: false,
        directHit: false,
      });
    }
  }

  return effects;
}
