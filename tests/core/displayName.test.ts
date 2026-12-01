import { describe, expect, it } from 'vitest';
import { abbreviateName } from '@/core/combat/displayName';

describe('abbreviateName', () => {
  it('returns the trimmed full name', () => {
    expect(abbreviateName('  Aria Voss ', 'full')).toBe('Aria Voss');
  });

  it('shortens to first name and last initial', () => {
    expect(abbreviateName('Aria Voss', 'short')).toBe('Aria V.');
    expect(abbreviateName("Y'shtola Rhul", 'short')).toBe("Y'shtola R.");
    expect(abbreviateName('Aria van  voss', 'short')).toBe('Aria V.');
  });

  it('leaves single-word names untouched when shortening', () => {
    expect(abbreviateName('Aria', 'short')).toBe('Aria');
  });

  it('reduces to initials', () => {
    expect(abbreviateName('Aria Voss', 'initials')).toBe('AV');
    expect(abbreviateName('aria van voss', 'initials')).toBe('AV');
    expect(abbreviateName('Aria', 'initials')).toBe('Ar');
  });

  it('returns an empty string when hidden', () => {
    expect(abbreviateName('Aria Voss', 'hidden')).toBe('');
  });

  it('does not mangle Limit Break', () => {
    expect(abbreviateName('Limit Break', 'short')).toBe('Limit Break');
    expect(abbreviateName('Limit Break', 'initials')).toBe('LB');
  });

  it('handles empty input', () => {
    expect(abbreviateName('', 'short')).toBe('');
    expect(abbreviateName('   ', 'initials')).toBe('');
  });
});
