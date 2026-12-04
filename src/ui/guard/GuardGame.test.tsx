import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GuardResponse, Verdict } from '@/modules/guard/types';
import { GuardDialog } from './GuardDialog';
import { GuardGame } from './GuardGame';

const verdict: Verdict = {
  kind: 'machine',
  confidence: 91,
  score: 88,
  signalScore: 100,
  llmScore: 80,
  closing: 'Bip bip. Entrez quand même.',
  clues: [
    { side: 'human', text: 'Tour 2 : argot « lol ».' },
    { side: 'machine', text: 'Tours 1 à 5 : réponses collées, sans frappe.' },
  ],
  uncertain: '5 réponses, c’est peu.',
  answers: 5,
};

const reply = (n: number, extra: Partial<GuardResponse> = {}): GuardResponse => ({
  reply: `Question ${n + 1} ?`,
  answers: n,
  done: false,
  mode: 'llm',
  tactic: 'here-now',
  ...extra,
});

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

function renderGame(props: Partial<Parameters<typeof GuardGame>[0]> = {}) {
  const handlers = { onQuit: vi.fn(), onSkip: vi.fn(), onPass: vi.fn(), onEnter: vi.fn() };
  const view = render(<GuardGame titleId="guard-title" {...handlers} {...props} />);
  return { ...handlers, user: userEvent.setup(), unmount: view.unmount };
}

async function answer(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(screen.getByLabelText('Votre réponse'), text);
  await user.keyboard('{Enter}');
}

describe('GuardGame', () => {
  it('opens on the intro, with the start and skip buttons', async () => {
    const { onSkip, user } = renderGame({ introNote: 'Le défilement est en pause.' });
    expect(screen.getByRole('heading', { name: 'Le Gardien' })).toBeInTheDocument();
    expect(screen.getByText(/la moitié des visiteurs sont des machines/)).toBeInTheDocument();
    expect(screen.getByText('Le défilement est en pause.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Passer' }));
    expect(onSkip).toHaveBeenCalled();
  });

  it('can be quit at any turn', async () => {
    const { onQuit, user } = renderGame();
    await user.click(screen.getByRole('button', { name: 'Quitter' }));
    await user.click(screen.getByRole('button', { name: /Commencer l’interrogatoire/ }));
    await user.click(screen.getByRole('button', { name: 'Quitter' }));
    expect(onQuit).toHaveBeenCalledTimes(2);
  });

  it('asks the opening question, sends the answer with its measurements, and shows the reply', async () => {
    fetchMock.mockResolvedValueOnce(ok(reply(1)));
    const { user } = renderGame();
    await user.click(screen.getByRole('button', { name: /Commencer l’interrogatoire/ }));
    const log = screen.getByRole('log', { name: 'Conversation avec le Gardien' });
    expect(log).toHaveTextContent('exactement trois mots');
    expect(screen.getByText('TOUR')).toHaveTextContent('TOUR 1 / 8');

    await answer(user, 'café froid chargeur');
    expect(await within(log).findByText('Question 2 ?')).toBeInTheDocument();
    expect(screen.getByText('TOUR')).toHaveTextContent('TOUR 2 / 8');

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/guard');
    const body = JSON.parse(init.body as string);
    expect(body.history).toHaveLength(2);
    expect(body.history[1]).toMatchObject({ role: 'visitor', text: 'café froid chargeur', signals: { pasted: false, length: 19 } });
    expect(body.history[1].signals.keystrokes).toBeGreaterThan(0);
    expect(screen.getByLabelText('Votre réponse')).toHaveValue('');
  });

  it('tags a pasted answer', async () => {
    fetchMock.mockResolvedValueOnce(ok(reply(1)));
    const { user } = renderGame({ autoStart: true });
    const box = screen.getByLabelText('Votre réponse');
    fireEvent.paste(box);
    fireEvent.change(box, { target: { value: 'Il est important de noter que…' } });
    await user.click(screen.getByRole('button', { name: 'Envoyer la réponse' }));
    expect(await screen.findByText(/COLLÉ \/ 0 FRAPPE/)).toBeInTheDocument();
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(body.history[1].signals.pasted).toBe(true);
  });

  it('keeps Shift + Enter for a new line and does not send empty answers', async () => {
    const { user } = renderGame({ autoStart: true });
    const box = screen.getByLabelText('Votre réponse');
    await user.type(box, 'ligne 1{Shift>}{Enter}{/Shift}ligne 2');
    expect(box).toHaveValue('ligne 1\nligne 2');
    await user.clear(box);
    await user.keyboard('{Enter}');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Envoyer la réponse' })).toBeDisabled();
  });

  it('says when it runs without the LLM', async () => {
    fetchMock.mockResolvedValueOnce(ok(reply(1, { mode: 'fallback' })));
    const { user } = renderGame({ autoStart: true });
    await answer(user, 'café');
    expect(await screen.findByRole('status')).toHaveTextContent('Mode sans IA');
  });

  it('shows an error with a retry that resends the same conversation', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Trop de questions d’un coup.' }), { status: 429 }))
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(ok(reply(1)));
    const { user } = renderGame({ autoStart: true });
    await answer(user, 'café');
    expect(await screen.findByRole('alert')).toHaveTextContent('Trop de questions d’un coup.');
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('offline');
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Question 2 ?')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('ends on an argued verdict that becomes the pass', async () => {
    fetchMock.mockResolvedValueOnce(ok(reply(5, { done: true, reply: verdict.closing, verdict, tactic: undefined })));
    const { onPass, onEnter, user } = renderGame({ autoStart: true });
    await answer(user, 'Je suis humain.');

    expect(await screen.findByText('VERDICT DU GARDIEN')).toBeInTheDocument();
    expect(screen.getByText('TERMINÉ /')).toHaveTextContent('TERMINÉ / 1 RÉPONSE');
    expect(screen.getByRole('meter', { name: 'Confiance' })).toHaveAttribute('aria-valuenow', '91');
    expect(screen.getByText(verdict.closing)).toBeInTheDocument();
    const clues = within(screen.getByRole('region', { name: 'Indices retenus' })).getAllByRole('listitem');
    expect(clues.map((li) => li.textContent)).toEqual(['＋ POURTour 2 : argot « lol ».', '− CONTRETours 1 à 5 : réponses collées, sans frappe.']);
    expect(screen.getByRole('region', { name: 'Ce qui reste incertain' })).toHaveTextContent('5 réponses, c’est peu.');

    expect(onPass).toHaveBeenCalledTimes(1);
    expect(onPass.mock.calls[0][0]).toMatchObject({ kind: 'machine', confidence: 91 });
    expect(screen.getByRole('figure', { name: 'Pass visiteur : Machine suspectée' })).toHaveTextContent('Confiance 91 %');

    await user.click(screen.getByRole('button', { name: /Entrer avec mon pass/ }));
    expect(onEnter).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Rejouer' }));
    expect(screen.getByText('TOUR')).toHaveTextContent('TOUR 1 / 8');
  });

  it('aborts the request in flight when it unmounts', async () => {
    let signal: AbortSignal | undefined;
    fetchMock.mockImplementationOnce((_url: string, init: RequestInit) => {
      signal = init.signal ?? undefined;
      return new Promise(() => {});
    });
    const { user, unmount } = renderGame({ autoStart: true });
    await answer(user, 'café');
    expect(screen.getByText('Le Gardien écrit…')).toBeInTheDocument();
    unmount();
    expect(signal?.aborted).toBe(true);
  });
});

describe('GuardDialog', () => {
  it('is a modal dialog that closes on Esc', async () => {
    const onClose = vi.fn();
    render(<GuardDialog onClose={onClose} onSkip={vi.fn()} onPass={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: 'Le Gardien' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveTextContent('Le défilement est en pause pendant le contrôle.');
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});
