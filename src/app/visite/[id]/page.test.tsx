import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import CartelPage, { generateMetadata, generateStaticParams } from './page';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

const params = (id: string) => ({ params: Promise.resolve({ id }) });

describe('cartel page', () => {
  it('prerenders one page per exhibit', () => {
    expect(generateStaticParams()).toContainEqual({ id: '2015-odd-climat' });
    expect(generateStaticParams()).toHaveLength(17);
  });

  it('names the page after the exhibit', async () => {
    expect(await generateMetadata(params('2015-odd-climat'))).toMatchObject({ title: "L'Accord de Paris et les 17 ODD (2015), Musée 2046" });
    expect(await generateMetadata(params('inconnue'))).toEqual({});
  });

  it('shows the full cartel with a way back and into 3D', async () => {
    render(await CartelPage(params('detecteur-de-verite')));
    expect(screen.getByRole('heading', { level: 1, name: 'Détecteur de vérité' })).toBeInTheDocument();
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['Année', 'Où', 'Qui']);
    expect(screen.getByRole('heading', { level: 2, name: 'Pourquoi ça compte pour 2046' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Toutes les œuvres' })).toHaveAttribute('href', '/visite');
    expect(screen.getByRole('link', { name: 'Voir cette œuvre en 3D' })).toHaveAttribute('href', '/?oeuvre=detecteur-de-verite');
  });

  it('shows a milestone and leaves out what it lacks', async () => {
    render(await CartelPage(params('2042-bio-impression')));
    expect(screen.queryByText('Contenu provisoire')).toBeNull();
    expect(screen.getByText('SOUVENIR DU FUTUR')).toBeInTheDocument();
    expect(screen.getByText(/imprimantes 3D biologiques/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ouvrir le détecteur' })).toBeNull();
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['Année']);
    expect(screen.queryByRole('heading', { level: 2, name: 'Pourquoi ça compte pour 2046' })).toBeNull();
  });

  it('opens the detector from the team’s challenge', async () => {
    render(await CartelPage(params('2026-prisme-ia')));
    expect(screen.getByRole('link', { name: 'Ouvrir le détecteur' })).toHaveAttribute('href', '/detecteur');
  });

  it('opens the detector from the final object', async () => {
    render(await CartelPage(params('detecteur-de-verite')));
    expect(screen.getByRole('link', { name: 'Ouvrir le détecteur' })).toHaveAttribute('href', '/detecteur');
  });

  it('answers 404 for an unknown exhibit', async () => {
    await expect(CartelPage(params('inconnue'))).rejects.toThrow('NEXT_NOT_FOUND');
  });
});
