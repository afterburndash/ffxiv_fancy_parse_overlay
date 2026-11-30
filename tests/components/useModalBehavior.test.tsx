import { fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useModalBehavior } from '@/components/ui/useModalBehavior';

function Modal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLButtonElement>(null);
  useModalBehavior(open, onClose, dialogRef, firstRef);

  return (
    <>
      <button type="button">Opener</button>
      {open ? (
        <div ref={dialogRef} role="dialog">
          <button ref={firstRef} type="button">
            First
          </button>
          <button type="button">Last</button>
        </div>
      ) : null}
    </>
  );
}

describe('useModalBehavior', () => {
  it('focuses, wraps Tab, closes on Escape, and restores focus', () => {
    const onClose = vi.fn();
    const { rerender } = render(<Modal open={false} onClose={onClose} />);
    const opener = screen.getByText('Opener');
    opener.focus();

    rerender(<Modal open onClose={onClose} />);
    const first = screen.getByText('First');
    const last = screen.getByText('Last');
    expect(first).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(first).toHaveFocus();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(<Modal open={false} onClose={onClose} />);
    expect(opener).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
  });
});
