import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GUARD_SEEN_KEY } from '@/modules/guard/pass';
import { passStore } from './guard/passStore';
import { resetCoach } from './flow/coach';
import { resetDialogs } from './flow/dialogs';
import MuseumPage from './MuseumPage';
import { scrollStore } from './stores';

vi.mock('@/lib/webgl', () => ({ hasWebGL: () => true }));
vi.mock('@/museum/Scene', () => ({ default: () => <div data-testid="scene" /> }));
vi.mock('@/museum/FlightLayer', () => ({ default: () => null }));

const setWindow = (props: Record<string, number>) => {
  for (const [key, value] of Object.entries(props)) {
    Object.defineProperty(window, key, { configurable: true, value });
  }
};

/** Scrolls into the hall; the guard opens 1.5 s after the drop has settled. */
async function enterHall() {
  setWindow({ scrollY: 1300 });
  act(() => {
    window.dispatchEvent(new Event('scroll'));
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1600);
  });
}

/** The guard dialog is a lazy chunk: warm the module cache so it resolves within the fake clock. */
beforeAll(async () => {
  await import('./guard/GuardDialog');
});

const userWithTimers = () => userEvent.setup({ delay: null });

beforeEach(() => {
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 10900 });
  setWindow({ innerHeight: 900, innerWidth: 1440, scrollY: 0 });
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  resetCoach();
  resetDialogs();
  localStorage.clear();
  passStore.set(null);
  scrollStore.set({ p: 0 });
  document.documentElement.style.overflow = '';
});

describe('MuseumPage guard', () => {
  it('opens the guard once on entering the hall and pauses scrolling', async () => {
    render(<MuseumPage />);
    expect(screen.queryByRole('dialog')).toBeNull();
    await enterHall();
    expect(screen.getByRole('dialog', { name: 'Le Gardien' })).toBeInTheDocument();
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(localStorage.getItem(GUARD_SEEN_KEY)).toBe('1');
  });

  it('skipping gives the « Visiteur non contrôlé » pass, which reopens the guard', async () => {
    userWithTimers();
    render(<MuseumPage />);
    await enterHall();
    fireEvent.click(screen.getByRole('button', { name: 'Plus tard' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.documentElement.style.overflow).toBe('');
    const mini = screen.getByRole('button', { name: 'Pass visiteur : Visiteur non contrôlé. Passer le contrôle' });
    fireEvent.click(mini);
    expect(screen.getByRole('button', { name: /Commencer l’interrogatoire/ })).toBeInTheDocument();
  });

  it('does not open by itself a second time', async () => {
    localStorage.setItem(GUARD_SEEN_KEY, '1');
    render(<MuseumPage />);
    await enterHall();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a rematch from a real pass starts on the first question', async () => {
    localStorage.setItem(GUARD_SEEN_KEY, '1');
    localStorage.setItem(
      'musee2046.pass',
      JSON.stringify({ kind: 'machine', confidence: 91, number: '2046-0412', issuedAt: new Date().toISOString() }),
    );
    userWithTimers();
    render(<MuseumPage />);
    await enterHall();
    fireEvent.click(screen.getByRole('button', { name: 'Pass visiteur : Machine suspectée. Rejouer contre le Gardien' }));
    expect(screen.getByLabelText('Votre réponse')).toBeInTheDocument();
  });

  it('puts the focus on the primary action and has a single exit', async () => {
    render(<MuseumPage />);
    await enterHall();
    expect(screen.getByRole('button', { name: /Commencer l’interrogatoire/ })).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Passer' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Quitter' })).toBeNull();
  });

  it('shows the scroll coach mark after the guard has closed, never over it', async () => {
    userWithTimers();
    render(<MuseumPage />);
    await enterHall();
    expect(screen.queryByText('Défilez pour avancer')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Plus tard' }));
    // The hint waits until the painted landing mat has faded, a little past the end of the drop.
    act(() => scrollStore.set({ p: 0.15 }));
    expect(screen.getByText('Défilez pour avancer').closest('[role="status"]')).not.toBeNull();
  });
});
