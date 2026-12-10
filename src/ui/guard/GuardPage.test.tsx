import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPass } from '@/modules/guard/pass';
import GardienRoute from '@/app/gardien/page';
import { passStore, savePass } from './passStore';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), usePathname: () => '/gardien' }));

afterEach(() => {
  push.mockReset();
  localStorage.clear();
  passStore.set(null);
});

describe('/gardien', () => {
  it('offers the guard as a normal page in the accessible visit', () => {
    render(<GardienRoute />);
    expect(screen.getByRole('region', { name: 'Le Gardien' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('link', { name: 'Aller au contenu' })).toHaveAttribute('href', '#contenu');
  });

  it('gives an unchecked pass on skip, then goes back to the visit', async () => {
    render(<GardienRoute />);
    await userEvent.click(screen.getByRole('button', { name: 'Passer' }));
    expect(passStore.get()?.kind).toBe('none');
    expect(push).toHaveBeenCalledWith('/visite');
  });

  it('keeps an earlier pass on skip and shows it beside the game', async () => {
    savePass(createPass('human', 80));
    render(<GardienRoute />);
    expect(screen.getByRole('complementary', { name: 'Votre pass actuel' })).toHaveTextContent('Humain certifié');
    await userEvent.click(screen.getByRole('button', { name: 'Passer' }));
    expect(passStore.get()?.kind).toBe('human');
  });

  it('goes back to the visit on quit', async () => {
    render(<GardienRoute />);
    await userEvent.click(screen.getByRole('button', { name: 'Quitter' }));
    expect(push).toHaveBeenCalledWith('/visite');
  });
});
