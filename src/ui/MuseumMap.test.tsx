import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import { MuseumMap } from './MuseumMap';
import { clearVisited, markVisited } from './visited';

function renderMap() {
  const onClose = vi.fn();
  const onPick = vi.fn();
  render(<MuseumMap onClose={onClose} onPick={onPick} />);
  return { onClose, onPick, user: userEvent.setup() };
}

describe('MuseumMap', () => {
  it('is a modal dialog with every exhibit grouped by period', () => {
    renderMap();
    const dialog = screen.getByRole('dialog', { name: 'Plan du musée' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(within(dialog).getAllByRole('heading', { level: 3 }).length).toBeGreaterThanOrEqual(4);
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(EXHIBITS.length);
  });

  it('marks souvenirs du futur in words', () => {
    renderMap();
    const futur = EXHIBITS.filter((e) => e.future);
    expect(screen.getAllByText('Futur')).toHaveLength(futur.length);
  });

  it('starts on the close button, and closes with Escape, the button or the backdrop', async () => {
    const { onClose, user } = renderMap();
    expect(screen.getByRole('button', { name: 'Fermer' })).toHaveFocus();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Fermer' }));
    await user.click(screen.getByRole('button', { name: 'Fermer le plan' }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('walks to the exhibit picked', async () => {
    const { onPick, user } = renderMap();
    await user.click(screen.getByRole('button', { name: /2015.*climat/i }));
    expect(onPick).toHaveBeenCalledWith('2015-odd-climat');
  });

  it('ticks the works already seen, in words, and puts the coda last', () => {
    clearVisited();
    markVisited('2015-odd-climat');
    renderMap();
    expect(screen.getAllByText('Vue')).toHaveLength(1);
    expect(document.querySelector(".museum-map__intro")?.textContent).toContain("œuvres vues");
    const sections = screen.getAllByRole('region');
    expect(sections.at(-1)).toHaveAccessibleName('Pour finir');
    clearVisited();
  });

  it('offers « Comment visiter » when asked to', async () => {
    const onHelp = vi.fn();
    render(<MuseumMap onClose={vi.fn()} onPick={vi.fn()} onHelp={onHelp} />);
    await userEvent.click(screen.getByRole('button', { name: 'Comment visiter' }));
    expect(onHelp).toHaveBeenCalledOnce();
  });

  it('links to the accessible visit', () => {
    renderMap();
    expect(screen.getByRole('link', { name: 'Visite accessible, sans 3D' })).toHaveAttribute('href', '/visite');
  });
});
