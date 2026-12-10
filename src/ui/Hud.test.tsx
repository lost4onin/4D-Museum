import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import { Hud } from './Hud';
import { scrollStore } from './stores';
import { ANCHORS, cameraStore, hudYearStore, resetTravel } from './travel/travelStore';
import { visitedStore } from './visited';

afterEach(() => {
  scrollStore.set({ p: 0 });
  resetTravel();
  visitedStore.set([]);
});

const bar = () => screen.getByRole('progressbar', { name: 'Avancée dans le temps' });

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
    expect(screen.getByRole('link', { name: 'Visite accessible' })).toHaveAttribute('href', '/visite');
    expect(screen.getByRole('button', { name: 'Plan du musée' })).toHaveAttribute('aria-haspopup', 'dialog');
  });

  it('reads the year from the works around the camera', () => {
    render(<Hud onOpenMap={() => {}} />);
    const third = ANCHORS[3];
    act(() => cameraStore.set({ d: third.d - 8 }));
    expect(bar()).toHaveAttribute('aria-valuenow', String(third.year));
    expect(bar()).toHaveAttribute('aria-valuetext', `Année ${third.year}`);
  });

  it('counts the years during a voyage', () => {
    render(<Hud onOpenMap={() => {}} />);
    act(() => hudYearStore.set(2031));
    expect(bar()).toHaveAttribute('aria-valuenow', '2031');
    expect(screen.getByText('2031')).toHaveClass('hud__now');
  });

  it('says « Fin de la visite » at the arrival', () => {
    render(<Hud onOpenMap={() => {}} />);
    act(() => scrollStore.set({ p: 1 }));
    expect(bar()).toHaveAttribute('aria-valuetext', 'Fin de la visite');
    expect(screen.getByText('Fin de la visite')).toBeInTheDocument();
    expect(bar().querySelector<HTMLElement>('.hud__fill')?.style.width).toBe('100%');
  });

  it('has a marker per work that travels to it, filled once visited', async () => {
    const onTravel = vi.fn();
    const first = EXHIBITS.find((e) => e.year === Math.min(...EXHIBITS.map((x) => x.year)));
    if (!first) throw new Error('no works');
    act(() => visitedStore.set([first.id]));
    render(<Hud onOpenMap={() => {}} onTravel={onTravel} />);
    const marks = screen.getByRole('list', { name: 'Œuvres sur la frise' });
    expect(marks.querySelectorAll('button')).toHaveLength(EXHIBITS.length);
    const seen = screen.getByRole('button', { name: `${first.title}, déjà vue` });
    expect(seen).toHaveClass('hud__mark--seen');
    await userEvent.setup().click(seen);
    expect(onTravel).toHaveBeenCalledWith(first.id);
  });

  it('opens the map', async () => {
    const onOpenMap = vi.fn();
    render(<Hud onOpenMap={onOpenMap} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Plan du musée' }));
    expect(onOpenMap).toHaveBeenCalledOnce();
  });
});
