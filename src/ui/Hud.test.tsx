import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Hud } from './Hud';
import { scrollStore } from './stores';

afterEach(() => scrollStore.set({ p: 0 }));

describe('Hud', () => {
  it('stays hidden on the landing and shows once the page has dropped', () => {
    render(<Hud onOpenMap={() => {}} />);
    expect(screen.getByTestId('hud')).not.toHaveClass('hud--shown');
    act(() => scrollStore.set({ p: 0.3 }));
    expect(screen.getByTestId('hud')).toHaveClass('hud--shown');
  });

  it('shows the team, the accessible visit and the map', () => {
    render(<Hud onOpenMap={() => {}} />);
    expect(screen.getByText('lablabi lab')).toBeInTheDocument();
    expect(screen.getByText('MUSÉE 2046')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Visite accessible' })).toHaveAttribute('href', '/visite');
    expect(screen.getByRole('button', { name: 'Plan du musée' })).toHaveAttribute('aria-haspopup', 'dialog');
  });

  it('follows the walk on the 2006 → 2046 timeline', () => {
    render(<Hud onOpenMap={() => {}} />);
    const bar = screen.getByRole('progressbar', { name: 'Avancée dans le temps' });
    expect(bar).toHaveAttribute('aria-valuenow', '2006');
    act(() => scrollStore.set({ p: 1 }));
    expect(bar).toHaveAttribute('aria-valuenow', '2046');
    expect(bar).toHaveAttribute('aria-valuetext', 'Année 2046');
    expect(bar.querySelector<HTMLElement>('.hud__fill')?.style.width).toBe('100%');
  });

  it('opens the map', async () => {
    const onOpenMap = vi.fn();
    render(<Hud onOpenMap={onOpenMap} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Plan du musée' }));
    expect(onOpenMap).toHaveBeenCalledOnce();
  });
});
