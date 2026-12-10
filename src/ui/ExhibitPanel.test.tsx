import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import type { Exhibit } from '@/content/types';
import { ExhibitPanel } from './ExhibitPanel';

/** A full cartel, as a fixture: the panel must show every field it is given. */
const accord: Exhibit = {
  id: 'accord-de-paris',
  year: 2015,
  kind: 'painting',
  canvas: 'A',
  title: 'Accord de Paris',
  summary: '196 parties s’accordent pour contenir le réchauffement nettement sous 2 °C.',
  where: 'Paris, COP21',
  who: 'Les 196 parties à la convention climat',
  story:
    'Le 12 décembre 2015, à Paris, 196 parties adoptent un accord commun : contenir le réchauffement nettement sous 2 °C.',
  whyItMatters: 'Pour la première fois, presque tous les pays partagent un même objectif chiffré.',
  future: false,
  sources: ['https://unfccc.int/process-and-meetings/the-paris-agreement'],
  domain: 'Climat',
};

function exhibitById(id: string): Exhibit {
  const found = EXHIBITS.find((e) => e.id === id);
  if (!found) throw new Error(`missing exhibit ${id}`);
  return found;
}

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
    expect(terms).toEqual(['Où', 'Qui']);
    const values = screen.getAllByRole('definition').map((d) => d.textContent);
    expect(values).toEqual(['Paris, COP21', 'Les 196 parties à la convention climat']);
    expect(screen.getByText('2015')).toBeInTheDocument();
    expect(screen.getByText(/Climat · Cartel/)).toBeInTheDocument();
  });

  it('tells the story and why it matters for 2046', () => {
    renderPanel();
    expect(screen.getByRole('heading', { level: 3, name: 'L’histoire' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Pourquoi ça compte pour 2046' })).toBeInTheDocument();
    expect(screen.getByText(/Le 12 décembre 2015, à Paris/)).toBeInTheDocument();
  });

  it('cites its sources and says how to close it', () => {
    renderPanel();
    const link = screen.getByRole('link', { name: /ONU Climat/ });
    expect(link).toHaveAttribute('href', 'https://unfccc.int/process-and-meetings/the-paris-agreement');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText('Échap pour fermer')).toBeInTheDocument();
  });

  it('gives the flight a labelled vitrine to land in', () => {
    const { vitrineRef } = renderPanel();
    expect(screen.getAllByText('Glissez pour la tourner').length).toBeGreaterThan(0);
    expect(vitrineRef.current).toBe(screen.getByRole('slider', { name: /dans sa vitrine/ }));
  });

  it('starts with the focus on the title', () => {
    renderPanel();
    expect(screen.getByRole('heading', { level: 2 })).toHaveFocus();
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
    const dialog = screen.getByRole('dialog');
    for (let i = 0; i < 12; i++) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
  });

  it('turns the item with the arrow keys on the vitrine', async () => {
    const { onTurn, user } = renderPanel();
    screen.getByRole('slider', { name: /dans sa vitrine/ }).focus();
    await user.keyboard('{ArrowRight}{ArrowLeft}');
    expect(onTurn.mock.calls.map(([delta]) => Math.sign(delta))).toEqual([1, -1]);
  });

  it('has no provisional path and no lone year cell', () => {
    renderPanel({ ...exhibitById('2007-smartphone'), where: '', who: '' });
    expect(screen.queryByText('Contenu provisoire')).not.toBeInTheDocument();
    expect(screen.queryByRole('term')).not.toBeInTheDocument();
  });

  it('offers the previous and next works when it can go there', async () => {
    const onGo = vi.fn();
    const user = userEvent.setup();
    render(<ExhibitPanel exhibit={exhibitById('2012-crispr')} onClose={vi.fn()} vitrineRef={createRef<HTMLDivElement>()} onGo={onGo} />);
    const nav = screen.getByRole('navigation', { name: 'Autres œuvres' });
    await user.click(within(nav).getByRole('button', { name: /Suivante/ }));
    expect(onGo).toHaveBeenCalledOnce();
    expect(within(nav).getByRole('button', { name: /Précédente/ })).toBeInTheDocument();
  });

  it('shows the finale as a coda with its own year label', () => {
    const final = EXHIBITS.find((e) => e.final);
    if (!final) throw new Error('no final');
    renderPanel(final);
    if (final.yearLabel) expect(screen.getByText(final.yearLabel)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ouvrir le détecteur/ })).toBeInTheDocument();
  });

  it('opens the detector from the team’s challenge and from the final lens only', () => {
    renderPanel(EXHIBITS.find((e) => e.final) as Exhibit);
    expect(screen.getByRole('link', { name: /Ouvrir le détecteur/ })).toHaveAttribute('href', '/detecteur');
  });

  it('has no detector link on an ordinary milestone', () => {
    renderPanel(exhibitById('2045-textile'));
    expect(screen.queryByRole('link', { name: /Ouvrir le détecteur/ })).not.toBeInTheDocument();
  });
});
