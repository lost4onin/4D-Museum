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

  it('lists every exhibit in four periods and the coda, each with a link to its cartel', () => {
    render(<VisitePage />);
    const periods = screen.getAllByRole('region');
    expect(periods.map((r) => within(r).getByRole('heading', { level: 2 }).textContent)).toEqual([
      '2006 → 2015',
      '2016 → 2025',
      '2026 → 2035',
      '2036 → 2046',
      '2026 → 2046',
    ]);
    expect(screen.getAllByRole('article')).toHaveLength(EXHIBITS.length);
    expect(screen.getByRole('link', { name: /^Lire le cartel\s?: L’accord de Paris sur le climat$/ })).toHaveAttribute(
      'href',
      '/visite/2015-odd-climat',
    );
  });

  it('tags souvenirs du futur in words, but not the final object', () => {
    render(<VisitePage />);
    const fusion = screen.getByRole('heading', { level: 3, name: 'La première centrale à fusion' }).closest('article') as HTMLElement;
    expect(within(fusion).getByText('SOUVENIR DU FUTUR')).toBeInTheDocument();
    const prisme = screen.getByRole('heading', { level: 3, name: 'Prisme, le détecteur de vérité' }).closest('article') as HTMLElement;
    expect(within(prisme).queryByText('SOUVENIR DU FUTUR')).toBeNull();
  });

  it('shows each work’s field instead of a generic kind, and no provisional note', () => {
    render(<VisitePage />);
    expect(screen.queryByText(/Contenus provisoires/)).toBeNull();
    expect(screen.queryByText('Illustration 3D')).toBeNull();
    expect(screen.getAllByText('Espace').length).toBeGreaterThan(0);
  });

  it('closes the list with Prisme as the coda, after 2045', () => {
    render(<VisitePage />);
    const articles = screen.getAllByRole('article');
    expect(within(articles[articles.length - 1]).getByRole('heading', { level: 3 })).toHaveTextContent('Prisme, le détecteur de vérité');
    expect(screen.getByText('INVENTÉ EN 2026, TOUJOURS DEBOUT EN 2046')).toBeInTheDocument();
  });
});
