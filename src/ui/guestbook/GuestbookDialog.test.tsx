import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { museumEvents } from '@/lib/events';
import { createPass } from '@/modules/guard/pass';
import { passStore, savePassToken } from '../guard/passStore';
import { GuestbookDialog } from './GuestbookDialog';

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  passStore.set(createPass('machine', 77));
  savePassToken('signed.token');
});
afterEach(() => {
  vi.unstubAllGlobals();
  passStore.set(null);
  savePassToken(null);
});

describe('GuestbookDialog', () => {
  it('is a labelled dialog that shows the verdict it will stamp, and closes on Esc', async () => {
    const onClose = vi.fn();
    render(<GuestbookDialog onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Laissez un mot' })).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Machine suspectée')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('says what is wrong before sending anything', async () => {
    const user = userEvent.setup();
    render(<GuestbookDialog onClose={() => {}} />);
    await user.type(screen.getByLabelText('Votre nom ou pseudonyme'), 'Ada');
    await user.type(screen.getByLabelText('Votre message'), 'allez sur pirate.xyz');
    await user.click(screen.getByRole('button', { name: 'Signer' }));
    expect(screen.getByRole('alert')).toHaveTextContent('liens');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('signs with the pass verdict, announces it and thanks the visitor', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: true, message: 'Merci ! Votre signature sera visible après relecture.' }), { status: 201 }));
    const seen: string[] = [];
    const off = museumEvents.on('guestbook.signed', () => seen.push('signed'));
    const user = userEvent.setup();
    render(<GuestbookDialog onClose={() => {}} />);
    await user.type(screen.getByLabelText('Votre nom ou pseudonyme'), 'Ada');
    await user.type(screen.getByLabelText('Votre message'), 'Une belle visite.');
    await user.click(screen.getByRole('button', { name: 'Signer' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Merci'));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ name: 'Ada', message: 'Une belle visite.', verdict: 'machine', passToken: 'signed.token' });
    expect(screen.getByRole('link', { name: 'Lire le livre d’or' })).toHaveAttribute('href', '/livre-dor');
    off();
  });

  it('shows the server’s refusal', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: 'Vous avez déjà beaucoup signé aujourd’hui.' }), { status: 429 }));
    const user = userEvent.setup();
    render(<GuestbookDialog onClose={() => {}} />);
    await user.type(screen.getByLabelText('Votre nom ou pseudonyme'), 'Ada');
    await user.type(screen.getByLabelText('Votre message'), 'Bonjour à tous');
    await user.click(screen.getByRole('button', { name: 'Signer' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('beaucoup signé'));
  });
});

describe('GuestbookDialog without a signed token', () => {
  it('stamps « non contrôlé » when the pass has no proof', () => {
    savePassToken(null);
    passStore.set(createPass('human', 90));
    render(<GuestbookDialog onClose={() => {}} />);
    expect(screen.getByText('Visiteur non contrôlé')).toBeInTheDocument();
    passStore.set(null);
  });
});

describe('GuestbookDialog accessibility', () => {
  it('opens on the name field and focuses the invalid field with a linked error', async () => {
    render(<GuestbookDialog onClose={vi.fn()} />);
    const name = screen.getByLabelText('Votre nom ou pseudonyme');
    expect(name).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Signer' }));
    await waitFor(() => expect(name).toHaveAttribute('aria-invalid', 'true'));
    expect(name).toHaveFocus();
    expect(document.getElementById(name.getAttribute('aria-describedby') ?? '')).toHaveTextContent(/\S/);
  });
});
