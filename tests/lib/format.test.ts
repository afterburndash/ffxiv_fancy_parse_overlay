import { describe, expect, it } from 'vitest';
import { formatPercent } from '@/lib/format';

describe('formatPercent', () => {
  it('drops trailing decimal places', () => {
    expect(formatPercent(4)).toBe('4%');
    expect(formatPercent(21)).toBe('21%');
  });

  it('rounds fractional percentages to whole numbers', () => {
    expect(formatPercent(4.25)).toBe('4%');
    expect(formatPercent(4.6)).toBe('5%');
  });

  it('keeps the missing-value placeholder', () => {
    expect(formatPercent(undefined)).toBe('—');
  });
});
