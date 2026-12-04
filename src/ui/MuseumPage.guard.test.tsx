import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GUARD_SEEN_KEY } from '@/modules/guard/pass';
import { passStore } from './guard/passStore';
import { ONBOARDED_KEY } from './Onboarding';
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

function enterHall() {
  setWindow({ scrollY: 1300 });
  act(() => {
    window.dispatchEvent(new Event('scroll'));
  });
}

beforeEach(() => {
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 10900 });
  setWindow({ innerHeight: 900, innerWidth: 1440, scrollY: 0 });
  // These tests are about the guard; the « Comment visiter » help has its own test below.
  localStorage.setItem(ONBOARDED_KEY, '1');
});

afterEach(() => {
  localStorage.clear();
  passStore.set(null);
  scrollStore.set({ p: 0 });
  document.documentElement.style.overflow = '';
});

describe('MuseumPage guard', () => {
  it('opens the guard once on entering the hall and pauses scrolling', () => {
    render(<MuseumPage />);
    expect(screen.queryByRole('dialog')).toBeNull();
    enterHall();
    expect(screen.getByRole('dialog', { name: 'Le Gardien' })).toBeInTheDocument();
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(localStorage.getItem(GUARD_SEEN_KEY)).toBe('1');
  });

  it('skipping gives the « Visiteur non contrôlé » pass, which reopens the guard', async () => {
    const user = userEvent.setup();
    render(<MuseumPage />);
    enterHall();
    await user.click(screen.getByRole('button', { name: 'Passer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.documentElement.style.overflow).toBe('');
    const mini = screen.getByRole('button', { name: 'Pass visiteur : Visiteur non contrôlé. Passer le contrôle' });
    await user.click(mini);
    expect(screen.getByRole('button', { name: /Commencer l’interrogatoire/ })).toBeInTheDocument();
  });

  it('does not open by itself a second time', () => {
    localStorage.setItem(GUARD_SEEN_KEY, '1');
    render(<MuseumPage />);
    enterHall();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a rematch from a real pass starts on the first question', async () => {
    localStorage.setItem(GUARD_SEEN_KEY, '1');
    localStorage.setItem(
      'musee2046.pass',
      JSON.stringify({ kind: 'machine', confidence: 91, number: '2046-0412', issuedAt: new Date().toISOString() }),
    );
    const user = userEvent.setup();
    render(<MuseumPage />);
    enterHall();
    await user.click(screen.getByRole('button', { name: 'Pass visiteur : Machine suspectée. Rejouer contre le Gardien' }));
    expect(screen.getByLabelText('Votre réponse')).toBeInTheDocument();
  });

  it('lets the « Comment visiter » help follow the guard, never both at once', async () => {
    localStorage.removeItem(ONBOARDED_KEY);
    const user = userEvent.setup();
    render(<MuseumPage />);
    enterHall();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.queryByRole('dialog', { name: 'Comment visiter' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Passer' }));
    expect(screen.getByRole('dialog', { name: 'Comment visiter' })).toBeInTheDocument();
  });
});
