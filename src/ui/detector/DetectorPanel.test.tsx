import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DetecteurPage from '@/app/detecteur/page';
import type { AnalysisResult } from '@/modules/truth-lens/contract';
import { DetectorPanel } from './DetectorPanel';

afterEach(() => vi.unstubAllGlobals());

const analysed: AnalysisResult = {
  score: 25,
  band: 'trompeur',
  confidence: 0.74,
  criteria: [
    { id: 'faits', name: 'Plausibilité des faits', weight: 0.35, score: 11, explanation: 'Contredit par les faits.', evidence: [{ quote: 'La Lune', start: 0, end: 7 }] },
    { id: 'sources', name: 'Sources citées', weight: 0.65, score: 40, explanation: 'Aucune source.', evidence: [] },
  ],
  claims: [{ quote: 'La Lune', start: 0, end: 7, kind: 'fait', verdict: 'faux', confidence: 0.99, reason: 'Les missions sont documentées.' }],
  uncertainties: ['Une incertitude'],
  tips: ['Un conseil'],
  method: 'méthode testée',
  llmUsed: true,
};

describe('DetectorPanel', () => {
  it('starts empty, with the three examples and a disabled Analyse button', () => {
    render(<DetecteurPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Détecteur de vérité 2046' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Analyser/ })).toBeDisabled();
    expect(screen.getByText('Rien à analyser… pour l’instant')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Fermer le détecteur' })).toHaveAttribute('href', '/?p=0.97');
  });

  it('analyses an example straight away, with its gauge, band, criteria and highlighted quotes', async () => {
    const user = userEvent.setup();
    render(<DetectorPanel />);
    await user.click(screen.getByRole('button', { name: 'Trompeur' }));
    expect((screen.getByLabelText('Texte à analyser') as HTMLTextAreaElement).value).toContain('URGENT');
    await user.click(screen.getByRole('button', { name: /Analyser/ }));
    expect(await screen.findByText('Critères / somme pondérée = 25')).toBeInTheDocument();
    expect(screen.getByText('CONFIANCE 72 %')).toBeInTheDocument();
    expect(document.querySelectorAll('mark').length).toBeGreaterThan(3);
    await user.click(screen.getByRole('button', { name: /Analyser un autre texte/ }));
    expect(screen.getByLabelText('Texte à analyser')).toHaveValue('');
  });

  it('sends any other text to the API and shows each claim, and when the score was capped', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(analysed), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<DetectorPanel />);
    await user.type(screen.getByLabelText('Texte à analyser'), 'La Lune est en fromage.');
    await user.click(screen.getByRole('button', { name: /Analyser/ }));
    const claims = await screen.findByText('Affirmations relevées');
    expect(within(claims.parentElement as HTMLElement).getByText('Faux')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Critères / somme pondérée = 30, plafonnée à 25 (règle de décision)' })).toBeInTheDocument();
    expect(screen.getByText('méthode testée')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/truth/analyze', expect.objectContaining({ method: 'POST' }));
  });

  it('says what went wrong when the analysis fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'Trop d’analyses d’un coup.' }), { status: 429 })));
    const user = userEvent.setup();
    render(<DetectorPanel />);
    await user.type(screen.getByLabelText('Texte à analyser'), 'Un texte');
    await user.click(screen.getByRole('button', { name: /Analyser/ }));
    expect(await screen.findByText('Trop d’analyses d’un coup.')).toBeInTheDocument();
  });

  it('falls back to a generic message when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('offline');
    }));
    const user = userEvent.setup();
    render(<DetectorPanel />);
    await user.type(screen.getByLabelText('Texte à analyser'), 'Un texte');
    await user.click(screen.getByRole('button', { name: /Analyser/ }));
    expect(await screen.findByText(/n’a pas pu analyser ce texte/)).toBeInTheDocument();
  });
});
