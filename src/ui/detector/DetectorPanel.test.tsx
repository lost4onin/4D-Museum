import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DetecteurPage from '@/app/detecteur/page';
import { DEMOS } from '@/content/truthDemos';
import { museumEvents } from '@/lib/events';
import { OPT_OUT_KEY } from '@/lib/telemetry/privacy';
import type { AnalysisResult } from '@/modules/truth-lens/contract';
import { DetectorPanel, requestAnalysis } from './DetectorPanel';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
});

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
  analysedText: 'La Lune est en fromage.',
};

const ok = (body: AnalysisResult = analysed) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));

describe('DetectorPanel', () => {
  it('starts empty, with neutral examples, the privacy notice and a disabled Analyser button', () => {
    render(<DetecteurPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Prisme, le détecteur de vérité' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Analyser/ })).toBeDisabled();
    expect(screen.getByText('Rien à analyser… pour l’instant')).toBeInTheDocument();
    for (const d of DEMOS) expect(screen.getByRole('button', { name: d.label })).toBeInTheDocument();
    expect(screen.getByText(/Ce que nous gardons/)).toBeInTheDocument();
    expect(screen.queryByText(/Aucune donnée personnelle/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Fermer le détecteur' })).toHaveAttribute('href', '/?p=1');
  });

  it('sends an example to the real API with its id, then moves focus to the score and announces only it', async () => {
    const fetchMock = ok();
    vi.stubGlobal('fetch', fetchMock);
    const events: unknown[] = [];
    const off = museumEvents.onAny((e) => events.push(e));
    const user = userEvent.setup();
    render(<DetectorPanel />);
    await user.click(screen.getByRole('button', { name: DEMOS[1].label }));
    expect(screen.getByLabelText('Texte à analyser')).toHaveValue(DEMOS[1].text);
    await user.click(screen.getByRole('button', { name: /Analyser/ }));
    const heading = await screen.findByRole('heading', { name: 'Score de fiabilité' });
    expect(heading).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent(/^Score 25 sur 100, Trompeur$/);
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body).toEqual({ text: DEMOS[1].text, example: DEMOS[1].id });
    expect(events).toContainEqual({ type: 'detector.analysed', band: 'trompeur', score: 25, example: DEMOS[1].id });
    off();
  });

  it('shows the spectrum, numbered claims linked to their highlights, criteria and the plain-words method', async () => {
    vi.stubGlobal('fetch', ok());
    const user = userEvent.setup();
    render(<DetectorPanel />);
    await user.type(screen.getByLabelText('Texte à analyser'), '\n\n  La Lune est en fromage.');
    await user.click(screen.getByRole('button', { name: /Analyser/ }));
    await screen.findByRole('heading', { name: 'Score de fiabilité' });
    expect(screen.getByRole('img', { name: /Échelle de 0 à 100.*Score 25/ })).toBeInTheDocument();
    const mark = document.querySelector('mark#det-mark-1');
    expect(mark?.textContent).toBe('La Lune1');
    expect(screen.getByRole('link', { name: 'Affirmation 1' })).toHaveAttribute('href', '#det-claim-1');
    const claims = screen.getByRole('heading', { name: 'Affirmations relevées' }).parentElement as HTMLElement;
    expect(within(claims).getByText('Faux')).toBeInTheDocument();
    expect(within(claims).getByRole('link', { name: 'Voir l’affirmation 1 dans le texte' })).toHaveAttribute('href', '#det-mark-1');
    expect(screen.getByRole('heading', { name: 'Comment le score est calculé' })).toBeInTheDocument();
    expect(screen.getByText(/ramène le score à 25/)).toBeInTheDocument();
    expect(screen.getByText('Plausibilité des faits')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Analyser un autre texte/ }));
    expect(screen.getByLabelText('Texte à analyser')).toHaveValue('');
    expect(screen.getByLabelText('Texte à analyser')).toHaveFocus();
  });

  it('lists the analysis steps honestly and can be cancelled', async () => {
    let seen: AbortSignal | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            seen = init.signal ?? undefined;
            seen?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
          }),
      ),
    );
    const user = userEvent.setup();
    render(<DetectorPanel />);
    await user.type(screen.getByLabelText('Texte à analyser'), 'Un texte');
    await user.click(screen.getByRole('button', { name: /Analyser/ }));
    expect(screen.getByRole('heading', { name: 'Analyse en cours' })).toBeInTheDocument();
    expect(screen.getByText('Lecture du texte')).toBeInTheDocument();
    expect(screen.getByText('Relevé des affirmations')).toBeInTheDocument();
    expect(screen.getByText('Calcul du score')).toBeInTheDocument();
    expect(screen.getByText(/ne signale pas son avancement/)).toBeInTheDocument();
    expect(document.querySelector('[aria-current="step"]')).toBeNull();
    expect(screen.getByRole('button', { name: /Analyse en cours/ })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(seen?.aborted).toBe(true);
    expect(await screen.findByText('Rien à analyser… pour l’instant')).toBeInTheDocument();
    expect(screen.getByLabelText('Texte à analyser')).toHaveValue('Un texte');
  });

  it('sends the privacy headers and lets the visitor opt out', async () => {
    const fetchMock = ok();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<DetectorPanel />);
    const toggle = await screen.findByRole('button', { name: 'Ne pas conserver mes textes' });
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem(OPT_OUT_KEY)).toBe('1');
    await user.type(screen.getByLabelText('Texte à analyser'), 'Un texte');
    await user.click(screen.getByRole('button', { name: /Analyser/ }));
    await screen.findByRole('heading', { name: 'Score de fiabilité' });
    const headers = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>;
    expect(headers['x-musee-optout']).toBe('1');
    expect(headers['x-visitor']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('says what went wrong when the analysis fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'Trop d’analyses d’un coup.' }), { status: 429 })));
    const user = userEvent.setup();
    render(<DetectorPanel />);
    await user.type(screen.getByLabelText('Texte à analyser'), 'Un texte');
    await user.click(screen.getByRole('button', { name: /Analyser/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Trop d’analyses d’un coup.');
  });

  it('falls back to a generic message when the network fails, and says so on a timeout', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    expect(await requestAnalysis('x', null, new AbortController().signal)).toEqual({ error: expect.stringMatching(/n’a pas pu analyser/) });
    const timedOut = new AbortController();
    timedOut.abort('timeout');
    expect(await requestAnalysis('x', null, timedOut.signal)).toEqual({ error: expect.stringMatching(/trop de temps/) });
    const cancelled = new AbortController();
    cancelled.abort('cancel');
    expect(await requestAnalysis('x', null, cancelled.signal)).toEqual({ cancelled: true });
    await act(async () => {});
  });
});
