import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPass, GUARD_SEEN_KEY, PASS_KEY } from '@/modules/guard/pass';
import { guardSeen, loadPass, markGuardSeen, passStore, savePass } from './passStore';
import { MiniPass, PassCard } from './VisitorPass';

const pass = createPass('human', 78, new Date(2026, 11, 3), () => 0.0412);

afterEach(() => {
  localStorage.clear();
  passStore.set(null);
  vi.restoreAllMocks();
});

describe('PassCard', () => {
  it('shows the verdict with its icon, label, confidence, number and date', () => {
    render(<PassCard pass={pass} />);
    const card = screen.getByRole('figure', { name: 'Pass visiteur : Humain certifié' });
    expect(card).toHaveTextContent('JE VISITE LE MUSÉE 2046');
    expect(card).toHaveTextContent('Confiance 78 %');
    expect(card).toHaveTextContent('N° 2046-0412');
    expect(card).toHaveTextContent('Nuit de l’Info / 03.12.2026');
    expect(card.querySelector('.lozenge--human')).not.toBeNull();
  });
});

describe('MiniPass', () => {
  it('is a button that reopens the guard', async () => {
    const onOpen = vi.fn();
    render(<MiniPass pass={pass} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole('button', { name: 'Pass visiteur : Humain certifié. Rejouer contre le Gardien' }));
    expect(onOpen).toHaveBeenCalled();
  });

  it('invites an unchecked visitor to take the test', () => {
    render(<MiniPass pass={null} onOpen={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Pass visiteur : Visiteur non contrôlé. Passer le contrôle' })).toBeInTheDocument();
  });
});

describe('passStore', () => {
  it('saves the pass and reads it back', () => {
    savePass(pass);
    expect(JSON.parse(localStorage.getItem(PASS_KEY) ?? '')).toEqual(pass);
    passStore.set(null);
    loadPass();
    expect(passStore.get()).toEqual(pass);
  });

  it('ignores a tampered pass', () => {
    localStorage.setItem(PASS_KEY, '{"kind":"admin"}');
    loadPass();
    expect(passStore.get()).toBeNull();
  });

  it('remembers that the guard already opened by itself', () => {
    expect(guardSeen()).toBe(false);
    markGuardSeen();
    expect(localStorage.getItem(GUARD_SEEN_KEY)).toBe('1');
    expect(guardSeen()).toBe(true);
  });

  it('keeps working when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => savePass(pass)).not.toThrow();
    expect(passStore.get()).toEqual(pass);
    expect(() => markGuardSeen()).not.toThrow();
  });
});
