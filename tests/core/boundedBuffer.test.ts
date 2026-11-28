import { describe, expect, it } from 'vitest';
import { appendBounded } from '@/core/events/boundedBuffer';

describe('appendBounded', () => {
  it('keeps the newest entries up to the limit', () => {
    let items: number[] = [];
    for (let value = 1; value <= 5; value += 1) {
      items = appendBounded(items, value, 3);
    }
    expect(items).toEqual([3, 4, 5]);
  });

  it('does not mutate the original array', () => {
    const original = [1, 2, 3];
    const next = appendBounded(original, 4, 3);
    expect(original).toEqual([1, 2, 3]);
    expect(next).toEqual([2, 3, 4]);
  });

  it('disables buffering when the limit is non-positive', () => {
    expect(appendBounded([1, 2], 3, 0)).toEqual([]);
    expect(appendBounded([1, 2], 3, -1)).toEqual([]);
  });

  it('supports a limit of one', () => {
    expect(appendBounded([1], 2, 1)).toEqual([2]);
  });
});
