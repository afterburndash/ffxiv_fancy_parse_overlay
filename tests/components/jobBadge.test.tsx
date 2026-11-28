import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { JobBadge } from '@/components/JobBadge';

describe('JobBadge', () => {
  it('renders job icon art with an accessible job name', () => {
    render(<JobBadge job="BLM" jobName="Black Mage" size="sm" />);

    const badge = screen.getByLabelText('Black Mage');
    const icon = badge.querySelector('img');

    expect(icon).not.toBeNull();
    expect(icon?.getAttribute('src')).toMatch(/blm.*\.png/i);
    expect(icon?.getAttribute('alt')).toBe('');
  });

  it('renders a standalone icon without badge chrome', () => {
    const { container } = render(<JobBadge job="BLM" bare />);

    const icon = container.querySelector('img');
    expect(icon?.getAttribute('alt')).toBe('Black Mage');
    expect(container.querySelector('span')).toBeNull();
    expect(icon?.style.backgroundColor).toBe('');
  });

  it('labels Limit Break as LB instead of an unknown job', () => {
    render(<JobBadge jobName="Limit Break" />);

    expect(screen.getByLabelText('Limit Break').textContent).toBe('LB');
  });

  it('falls back to a dash for an unknown job', () => {
    render(<JobBadge job={undefined} />);

    expect(screen.getByLabelText('Unknown job').textContent).toBe('—');
  });
});
