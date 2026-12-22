import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PrivacyPage from './page';
import { PrivacyControls } from './PrivacyControls';

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('/confidentialite', () => {
  it('says what is stored, how long, who processes it and how to complain', () => {
    render(<PrivacyPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Confidentialité' })).toBeInTheDocument();
    expect(screen.getByText('90 jours, puis effacés automatiquement')).toBeInTheDocument();
    expect(screen.getByText(/aux États-Unis/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /dépôt GitHub/ })).toHaveAttribute('href', 'https://github.com/lost4onin/4D-Museum');
    expect(screen.getByRole('link', { name: /CNIL/ })).toBeInTheDocument();
  });

  it('says exactly what remains after an opt-out', () => {
    render(<PrivacyPage />);
    expect(screen.getByText(/ni votre identifiant de visite/)).toBeInTheDocument();
    expect(screen.getByText(/Aucune empreinte de vos réponses au Gardien/)).toBeInTheDocument();
  });
});

describe('PrivacyControls', () => {
  it('toggles the opt-out', async () => {
    render(<PrivacyControls />);
    const toggle = await screen.findByRole('button', { name: 'Ne pas conserver mes données' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(/Accepté/)).toBeInTheDocument();
    act(() => fireEvent.click(toggle));
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Refusé/)).toBeInTheDocument();
    expect(localStorage.getItem('musee.privacy.optout.v1')).toBe('1');
  });

  it('reports GPC', async () => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    render(<PrivacyControls />);
    expect(await screen.findByText(/Global Privacy Control/)).toBeInTheDocument();
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: undefined, configurable: true });
  });

  it('erases the visitor’s data, and reports failures', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ deleted: 3 }))
      .mockResolvedValueOnce(Response.json({ deleted: 0 }))
      .mockResolvedValueOnce(Response.json({ error: 'La base est indisponible.' }, { status: 503 }));
    vi.stubGlobal('fetch', fetch);
    render(<PrivacyControls />);
    const button = await screen.findByRole('button', { name: 'Supprimer mes données' });
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByText(/3 enregistrements effacés/)).toBeInTheDocument());
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByText(/rien n’était conservé/)).toBeInTheDocument());
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByText('La base est indisponible.')).toBeInTheDocument());
    expect(JSON.parse(fetch.mock.calls[0][1].body).visitorId).toMatch(/^[0-9a-f-]{36}$/);
  });
});
