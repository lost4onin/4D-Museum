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
    expect(generateStaticParams()).toContainEqual({ id: 'accord-de-paris' });
  });

  it('names the page after the exhibit', async () => {
    expect(await generateMetadata(params('accord-de-paris'))).toMatchObject({ title: 'Accord de Paris (2015), Musée 2046' });
    expect(await generateMetadata(params('inconnue'))).toEqual({});
  });

  it('shows the full cartel with a way back and into 3D', async () => {
    render(await CartelPage(params('accord-de-paris')));
    expect(screen.getByRole('heading', { level: 1, name: 'Accord de Paris' })).toBeInTheDocument();
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['Année', 'Où', 'Qui']);
    expect(screen.getByRole('heading', { level: 2, name: 'Pourquoi ça compte pour 2046' })).toBeInTheDocument();
    expect(screen.getByText('Sources : unfccc.int, Accord de Paris (2015)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Toutes les œuvres' })).toHaveAttribute('href', '/visite');
    expect(screen.getByRole('link', { name: 'Voir cette œuvre en 3D' })).toHaveAttribute('href', '/?oeuvre=accord-de-paris');
    expect(screen.queryByRole('link', { name: 'Ouvrir le détecteur' })).toBeNull();
  });

  it('flags a placeholder and leaves out what it lacks', async () => {
    render(await CartelPage(params('internet-pour-toute-l-humanite')));
    expect(screen.getByText('Contenu provisoire')).toBeInTheDocument();
    expect(screen.getByText('SOUVENIR DU FUTUR')).toBeInTheDocument();
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['Année']);
    expect(screen.queryByRole('heading', { level: 2, name: 'Pourquoi ça compte pour 2046' })).toBeNull();
  });

  it('opens the detector from the final object', async () => {
    render(await CartelPage(params('detecteur-de-verite')));
    expect(screen.getByRole('link', { name: 'Ouvrir le détecteur' })).toHaveAttribute('href', '/detecteur');
  });

  it('answers 404 for an unknown exhibit', async () => {
    await expect(CartelPage(params('inconnue'))).rejects.toThrow('NEXT_NOT_FOUND');
  });
});
