import { describe, expect, it } from 'vitest';
import { hexToRgba } from '@/lib/color';

describe('hexToRgba', () => {
  it('converts job colors to alpha-blended CSS colors', () => {
    expect(hexToRgba('#4164CD', 0.3)).toBe('rgba(65, 100, 205, 0.3)');
    expect(hexToRgba('#FFFFFF', 0.04)).toBe('rgba(255, 255, 255, 0.04)');
    expect(hexToRgba('#000000', 0)).toBe('rgba(0, 0, 0, 0)');
  });

  it('leaves non-hex colors untouched', () => {
    expect(hexToRgba('currentColor', 0.5)).toBe('currentColor');
    expect(hexToRgba('#abc', 0.5)).toBe('#abc');
  });
});
