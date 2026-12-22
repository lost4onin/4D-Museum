import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import { generateMetadata, generateStaticParams } from './page';
import { CartelBody } from './CartelBody';

vi.mock('next/navigation', () => ({
  usePathname: () => '/visite/2026-prisme-ia',
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

const params = (id: string) => ({ params: Promise.resolve({ id }) });

describe('cartel page', () => {
  it('prerenders one page per exhibit', () => {
    expect(generateStaticParams()).toContainEqual({ id: '2015-odd-climat' });
    expect(generateStaticParams()).toHaveLength(16);
  });

  it('names the page after the exhibit', async () => {
    expect(await generateMetadata(params('2015-odd-climat'))).toMatchObject({ title: 'L’accord de Paris sur le climat (2015)', alternates: { canonical: '/visite/2015-odd-climat' } });
    expect(await generateMetadata(params('inconnue'))).toEqual({ robots: { index: false, follow: false } });
  });

  it('shows the full cartel with a way back and into 3D', async () => {
    render(await CartelBody(params('2026-prisme-ia')));
    expect(screen.getByRole('heading', { level: 1, name: 'Prisme, le détecteur de vérité' })).toBeInTheDocument();
    expect(screen.getByText(/^Info ou intox\s\?$/)).toBeInTheDocument();
    expect(screen.getByText('Inventé en 2026, toujours debout en 2046')).toBeInTheDocument();
    expect(screen.getByText(/Cartel · 2026 → 2046 · Information/)).toBeInTheDocument();
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['Année', 'Domaine', 'Où', 'Qui']);
    expect(screen.getByText('L’équipe lablabi lab')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Pourquoi ça compte pour 2046' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Toutes les œuvres' })).toHaveAttribute('href', '/visite');
    expect(screen.getByRole('link', { name: 'Voir cette œuvre en 3D' })).toHaveAttribute('href', '/?oeuvre=2026-prisme-ia');
  });

  it('shows an imagined milestone with its field, story and linked sources', async () => {
    render(await CartelBody(params('2042-bio-impression')));
    expect(screen.queryByText('Contenu provisoire')).toBeNull();
    expect(screen.getByText('SOUVENIR DU FUTUR')).toBeInTheDocument();
    expect(screen.getByText(/Cartel · 2042 · Santé/)).toBeInTheDocument();
    expect(screen.getByText(/ARPA-H a lancé PRINT/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ouvrir le détecteur' })).toBeNull();
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['Année', 'Domaine', 'Où', 'Qui']);
    expect(screen.getByRole('heading', { level: 2, name: 'Pourquoi ça compte pour 2046' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^ARPA-H\s?\(nouvel onglet\)$/ })).toHaveAttribute(
      'href',
      'https://arpa-h.gov/research-and-funding/programs/print',
    );
  });

  it('opens the detector from the final work, Prisme', async () => {
    render(await CartelBody(params('2026-prisme-ia')));
    expect(screen.getByRole('link', { name: 'Ouvrir le détecteur' })).toHaveAttribute('href', '/detecteur');
  });

  it('links to the previous and the next work, and marks the visit as current', async () => {
    render(await CartelBody(params('2015-odd-climat')));
    expect(screen.getByRole('link', { name: /^← Précédente/ })).toHaveAttribute('rel', 'prev');
    expect(screen.getByRole('link', { name: /^Suivante/ })).toHaveAttribute('rel', 'next');
    expect(screen.getByRole('link', { name: 'Visite accessible' })).toHaveAttribute('aria-current', 'page');
  });

  it('has no next work after the last one', async () => {
    render(await CartelBody(params(EXHIBITS[EXHIBITS.length - 1].id)));
    expect(screen.queryByRole('link', { name: /^Suivante/ })).toBeNull();
  });

  it('answers 404 for an unknown exhibit', async () => {
    await expect(CartelBody(params('inconnue'))).rejects.toThrow('NEXT_NOT_FOUND');
  });
});
