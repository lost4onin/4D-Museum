import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import VisitePage from './page';

describe('Visite accessible', () => {
  it('opens with a skip link, the title and the way back to 3D', () => {
    render(<VisitePage />);
    expect(screen.getByRole('link', { name: 'Aller au contenu' })).toHaveAttribute('href', '#contenu');
    expect(screen.getByRole('heading', { level: 1, name: 'Visite accessible' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Revenir à la visite 3D' })).toHaveAttribute('href', '/');
  });

  it('offers the guard and the detector first', () => {
    render(<VisitePage />);
    expect(screen.getByRole('link', { name: /^Le Gardien Le contrôle.* Passer le contrôle$/ })).toHaveAttribute('href', '/gardien');
    expect(screen.getByRole('link', { name: /^Détecteur de vérité La dernière.* Analyser un texte$/ })).toHaveAttribute('href', '/detecteur');
  });

  it('lists every exhibit in four periods, each with a link to its cartel', () => {
    render(<VisitePage />);
    const periods = screen.getAllByRole('region');
    expect(periods.map((r) => within(r).getByRole('heading', { level: 2 }).textContent)).toEqual([
      '2006 → 2015',
      '2016 → 2025',
      '2026 → 2035',
      '2036 → 2046',
    ]);
    expect(screen.getAllByRole('article')).toHaveLength(EXHIBITS.length);
    expect(screen.getByRole('link', { name: /^Lire le cartel ?: L'Accord de Paris et les 17 ODD$/ })).toHaveAttribute(
      'href',
      '/visite/2015-odd-climat',
    );
  });

  it('tags souvenirs du futur in words, but not the final object', () => {
    render(<VisitePage />);
    const lens = screen.getByRole('heading', { level: 3, name: 'Détecteur de vérité' }).closest('article') as HTMLElement;
    expect(within(lens).queryByText('SOUVENIR DU FUTUR')).toBeNull();
    const fusion = screen.getByRole('heading', { level: 3, name: 'Le premier réacteur à fusion nucléaire commercial' }).closest('article') as HTMLElement;
    expect(within(fusion).getByText('SOUVENIR DU FUTUR')).toBeInTheDocument();
    const prisme = screen.getByRole('heading', { level: 3, name: /Prisme-26/ }).closest('article') as HTMLElement;
    expect(within(prisme).queryByText('SOUVENIR DU FUTUR')).toBeNull();
  });
});
