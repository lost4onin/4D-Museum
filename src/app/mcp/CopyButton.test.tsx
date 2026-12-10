import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CopyButton } from './CopyButton';

afterEach(() => vi.restoreAllMocks());

describe('CopyButton', () => {
  it('copies the text and announces it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<CopyButton text="abc" />);
    fireEvent.click(screen.getByRole('button'));
    expect(writeText).toHaveBeenCalledWith('abc');
    expect(await screen.findByText('Copié dans le presse-papiers')).toBeInTheDocument();
  });

  it('stays quiet when the clipboard is refused', async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('no')) } });
    render(<CopyButton text="abc" />);
    fireEvent.click(screen.getByRole('button'));
    await Promise.resolve();
    expect(screen.queryByText('Copié dans le presse-papiers')).toBeNull();
  });
});
