import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import type { Exhibit } from '@/content/types';
import { ExhibitPanel } from './ExhibitPanel';

function exhibitById(id: string): Exhibit {
  const found = EXHIBITS.find((e) => e.id === id);
  if (!found) throw new Error(`missing exhibit ${id}`);
  return found;
}

const accord = exhibitById('accord-de-paris');

function renderPanel(exhibit: Exhibit = accord) {
  const onClose = vi.fn();
  const onTurn = vi.fn();
  const vitrineRef = createRef<HTMLDivElement>();
  render(<ExhibitPanel exhibit={exhibit} onClose={onClose} onTurn={onTurn} vitrineRef={vitrineRef} />);
  return { onClose, onTurn, vitrineRef, user: userEvent.setup() };
}

describe('ExhibitPanel', () => {
  it('is a modal dialog named after the exhibit', () => {
    renderPanel();
    const dialog = screen.getByRole('dialog', { name: 'Accord de Paris' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent('Accord de Paris');
  });

  it('shows the year, the place and the people', () => {
    renderPanel();
    const terms = screen.getAllByRole('term').map((t) => t.textContent);
    expect(terms).toEqual(['Année', 'Où', 'Qui']);
    const values = screen.getAllByRole('definition').map((d) => d.textContent);
    expect(values).toEqual(['2015', 'Paris, COP21', 'Les 196 parties à la convention climat']);
  });

  it('tells the story and why it matters for 2046', () => {
    renderPanel();
    expect(screen.getByRole('heading', { level: 3, name: 'L’histoire' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Pourquoi ça compte pour 2046' })).toBeInTheDocument();
    expect(screen.getByText(/Le 12 décembre 2015, à Paris/)).toBeInTheDocument();
  });

  it('cites its sources and says how to close it', () => {
    renderPanel();
    expect(screen.getByText('Sources : unfccc.int, Accord de Paris (2015)')).toBeInTheDocument();
    expect(screen.getByText('Échap ou clic à l’extérieur pour fermer')).toBeInTheDocument();
  });

  it('gives the flight a labelled vitrine to land in', () => {
    const { vitrineRef } = renderPanel();
    expect(screen.getByText('VITRINE / GLISSEZ POUR TOURNER')).toBeInTheDocument();
    expect(vitrineRef.current).toBe(screen.getByRole('slider', { name: /dans sa vitrine/ }));
  });

  it('starts with the focus on the close button', () => {
    renderPanel();
    expect(screen.getByRole('button', { name: 'Fermer' })).toHaveFocus();
  });

  it('closes with Escape and with the close button', async () => {
    const { onClose, user } = renderPanel();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('closes on a click outside the dialog, not inside it', async () => {
    const { onClose, user } = renderPanel();
    await user.click(screen.getByRole('heading', { level: 2 }));
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Fermer le cartel' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('keeps Tab inside the dialog', async () => {
    const { user } = renderPanel();
    const close = screen.getByRole('button', { name: 'Fermer' });
    const vitrine = screen.getByRole('slider', { name: /dans sa vitrine/ });
    await user.tab();
    expect(vitrine).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus();
    await user.tab({ shift: true });
    expect(vitrine).toHaveFocus();
  });

  it('turns the item with the arrow keys on the vitrine', async () => {
    const { onTurn, user } = renderPanel();
    screen.getByRole('slider', { name: /dans sa vitrine/ }).focus();
    await user.keyboard('{ArrowRight}{ArrowLeft}');
    expect(onTurn.mock.calls.map(([delta]) => Math.sign(delta))).toEqual([1, -1]);
  });

  it('flags provisional content when the story is missing', () => {
    renderPanel({ ...accord, story: '', whyItMatters: '' });
    expect(screen.getByText('Contenu provisoire')).toBeInTheDocument();
    expect(screen.getByText(accord.summary)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3, name: 'Pourquoi ça compte pour 2046' })).not.toBeInTheDocument();
  });
});
