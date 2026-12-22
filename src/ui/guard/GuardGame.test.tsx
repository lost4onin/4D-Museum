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
    { side: 'human', text: 'Réponse 2 : argot « lol ».' },
    { side: 'machine', text: 'Réponses 1 à 5 : réponses collées, sans frappe.' },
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
  token: `token-${n}`,
  ...extra,
});

const turnLabel = () => document.querySelector('.guard__turn-label');
const OPENING = 'Trois mots exactement : qu’y a-t-il sur votre bureau ?';
const fetchMock = vi.fn();
/** Answers to the answer requests, in order; the opening request is always served. */
let queue: (() => Promise<Response>)[] = [];

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const next = (r: Response | Error | Promise<never>) => () => (r instanceof Error ? Promise.reject(r) : Promise.resolve(r));

beforeEach(() => {
  queue = [];
  fetchMock.mockReset();
  fetchMock.mockImplementation((_url: string, init: RequestInit) => {
    if (JSON.parse(init.body as string).start) return Promise.resolve(ok(reply(0, { reply: OPENING, tactic: 'three-words', token: 'token-0' })));
    const step = queue.shift();
    return step ? step() : new Promise(() => {});
  });
  vi.stubGlobal('fetch', fetchMock);
});

/** The answer requests sent so far (the opening request left out). */
const answerCalls = () => fetchMock.mock.calls.filter(([, init]) => !JSON.parse((init as RequestInit).body as string).start) as [string, RequestInit][];

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderGame(props: Partial<Parameters<typeof GuardGame>[0]> = {}) {
  const handlers = { onQuit: vi.fn(), onSkip: vi.fn(), onPass: vi.fn(), onEnter: vi.fn() };
  const view = render(<GuardGame titleId="guard-title" {...handlers} {...props} />);
  return { ...handlers, user: userEvent.setup(), unmount: view.unmount };
}

async function answer(user: ReturnType<typeof userEvent.setup>, text: string) {
  await screen.findByText(OPENING);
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

  it('asks the server for the opening question, sends the token and the answer with its measurements, and shows the reply', async () => {
    queue.push(next(ok(reply(1))));
    const { user } = renderGame();
    await user.click(screen.getByRole('button', { name: /Commencer l’interrogatoire/ }));
    const log = screen.getByRole('log', { name: 'Conversation avec le Gardien' });
    expect(await within(log).findByText(OPENING)).toBeInTheDocument();
    expect(turnLabel()).toHaveTextContent('Question 1');

    await answer(user, 'café froid chargeur');
    expect(await within(log).findByText('Question 2 ?')).toBeInTheDocument();
    expect(turnLabel()).toHaveTextContent('Question 2');

    const [[url, init]] = answerCalls();
    expect(url).toBe('/api/guard');
    expect(new Headers(init.headers).get('x-visitor')).toMatch(/^[0-9a-f-]{36}$/);
    const body = JSON.parse(init.body as string);
    expect(body.token).toBe('token-0');
    expect(body.history).toEqual([{ role: 'guard', text: OPENING }]);
    expect(body.answer).toMatchObject({ text: 'café froid chargeur', signals: { pasted: false, length: 19 } });
    expect(body.answer.signals.keystrokes).toBeGreaterThan(0);
    expect(screen.getByLabelText('Votre réponse')).toHaveValue('');
    expect(screen.getByLabelText('Votre réponse')).toHaveFocus();
  });

  it('shows « Ce que nous gardons » with the opt-out', async () => {
    const { user } = renderGame({ autoStart: true });
    expect(screen.getByText('Ce que nous gardons :').parentElement).toHaveTextContent('90 jours');
    await user.click(screen.getByRole('button', { name: 'Ne pas conserver' }));
    expect(localStorage.getItem('musee.privacy.optout.v1')).toBe('1');
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(localStorage.getItem('musee.privacy.optout.v1')).toBeNull();
    expect(screen.getByRole('link', { name: 'En savoir plus' })).toHaveAttribute('href', '/confidentialite');
  });

  it('tags a pasted answer', async () => {
    queue.push(next(ok(reply(1))));
    const { user } = renderGame({ autoStart: true });
    await screen.findByText(OPENING);
    const box = screen.getByLabelText('Votre réponse');
    fireEvent.paste(box);
    fireEvent.change(box, { target: { value: 'Il est important de noter que…' } });
    await user.click(screen.getByRole('button', { name: 'Envoyer la réponse' }));
    expect(await screen.findByText(/COLLÉ \/ 0 FRAPPE/)).toBeInTheDocument();
    const body = JSON.parse(answerCalls()[0][1].body as string);
    expect(body.answer.signals.pasted).toBe(true);
  });

  it('keeps Shift + Enter for a new line and does not send empty answers', async () => {
    const { user } = renderGame({ autoStart: true });
    const box = screen.getByLabelText('Votre réponse');
    await screen.findByText(OPENING);
    await user.type(box, 'ligne 1{Shift>}{Enter}{/Shift}ligne 2');
    expect(box).toHaveValue('ligne 1\nligne 2');
    await user.clear(box);
    await user.keyboard('{Enter}');
    expect(answerCalls()).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Envoyer la réponse' })).toBeDisabled();
  });

  it('says when it runs without the LLM', async () => {
    queue.push(next(ok(reply(1, { mode: 'fallback' }))));
    const { user } = renderGame({ autoStart: true });
    await answer(user, 'café');
    expect(await screen.findByText(/Mode sans IA/)).toBeInTheDocument();
  });

  it('shows an error with a retry that resends the same conversation', async () => {
    queue.push(
      next(new Response(JSON.stringify({ error: 'Trop de questions d’un coup.' }), { status: 429 })),
      next(new TypeError('offline')),
      next(ok(reply(1))),
    );
    const { user } = renderGame({ autoStart: true });
    await answer(user, 'café');
    expect(await screen.findByRole('alert')).toHaveTextContent('Trop de questions d’un coup.');
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('offline');
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Question 2 ?')).toBeInTheDocument();
    expect(answerCalls()).toHaveLength(3);
    expect(new Set(answerCalls().map(([, init]) => init.body)).size).toBe(1);
  });

  it('offers « Recommencer » instead of « Réessayer » when the server says the game cannot go on', async () => {
    queue.push(next(new Response(JSON.stringify({ error: 'Votre question a pris la poussière. Recommencez l’interrogatoire.', restart: true }), { status: 400 })));
    const { user } = renderGame({ autoStart: true });
    await answer(user, 'café');
    expect(await screen.findByRole('alert')).toHaveTextContent('Recommencez l’interrogatoire');
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Recommencer' }));
    expect(await screen.findByText(OPENING)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([, init]) => JSON.parse((init as RequestInit).body as string).start)).toHaveLength(2);
  });

  it('ends on an argued verdict that becomes the pass', async () => {
    queue.push(next(ok(reply(5, { done: true, reply: verdict.closing, verdict, tactic: undefined, token: undefined }))));
    const { onPass, onEnter, user } = renderGame({ autoStart: true });
    await answer(user, 'Je suis humain.');

    expect(await screen.findByText('VERDICT DU GARDIEN')).toBeInTheDocument();
    expect(screen.getByText(/^Terminé/)).toHaveTextContent('Terminé, 1 réponse');
    expect(screen.getByRole('meter', { name: 'Confiance' })).toHaveAttribute('aria-valuenow', '91');
    expect(screen.getByText(verdict.closing)).toBeInTheDocument();
    const clues = within(screen.getByRole('region', { name: 'Indices retenus' })).getAllByRole('listitem');
    expect(clues.map((li) => li.textContent)).toEqual(['Signe humainRéponse 2 : argot « lol ».', 'Signe machineRéponses 1 à 5 : réponses collées, sans frappe.']);
    expect(screen.getByRole('region', { name: 'Ce qui reste incertain' })).toHaveTextContent('5 réponses, c’est peu.');

    expect(onPass).toHaveBeenCalledTimes(1);
    expect(onPass.mock.calls[0][0]).toMatchObject({ kind: 'machine', confidence: 91 });
    expect(screen.getByRole('figure', { name: 'Pass visiteur : Machine suspectée' })).toHaveTextContent('Confiance 91 %');

    await user.click(screen.getByRole('button', { name: /Entrer avec mon pass/ }));
    expect(onEnter).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Rejouer' }));
    expect((await screen.findByText(OPENING), turnLabel())).toHaveTextContent('Question 1');
  });

  it('aborts the request in flight when it unmounts', async () => {
    let signal: AbortSignal | undefined;
    queue.push(() => {
      signal = answerCalls()[0][1].signal ?? undefined;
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
    render(<GuardDialog onClose={onClose} onPass={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: 'Le Gardien' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveTextContent('Le défilement est en pause pendant le contrôle.');
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});

describe('progressDots', () => {
  it('shows 5 dots, growing to 8 as the game goes past the fifth question', async () => {
    const { progressDots } = await import('./GuardGame');
    expect(progressDots(0, 'chat')).toBe(5);
    expect(progressDots(5, 'chat')).toBe(6);
    expect(progressDots(7, 'chat')).toBe(8);
    expect(progressDots(5, 'verdict')).toBe(5);
    expect(progressDots(8, 'verdict')).toBe(8);
  });
});
