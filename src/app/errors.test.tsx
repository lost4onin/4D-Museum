import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ErrorPage from './error';
import NotFound from './not-found';

describe('error pages', () => {
  it('turns a missing page into a missing room, with ways back', () => {
    render(<NotFound />);
    expect(screen.getByRole('heading', { level: 1, name: 'Cette salle n’existe pas' })).toBeInTheDocument();
    expect(document.querySelector('main img')).toHaveAttribute('src', '/brandak/error-404.svg');
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('link', { name: 'Retour au musée' })).toHaveAttribute('href', '/');
    expect(main.getByRole('link', { name: 'Visite accessible' })).toHaveAttribute('href', '/visite');
  });

  it('offers a retry after an error', async () => {
    const reset = vi.fn();
    render(<ErrorPage error={new Error('boom')} reset={reset} />);
    expect(document.querySelector('main img')).toHaveAttribute('src', '/brandak/error-500.svg');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(reset).toHaveBeenCalledOnce();
  });
});
