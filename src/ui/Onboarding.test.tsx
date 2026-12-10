import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Onboarding } from './Onboarding';

describe('Onboarding', () => {
  it('lists the three gestures in three lines, without illustrations', () => {
    render(<Onboarding onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Comment visiter' })).toHaveAttribute('aria-modal', 'true');
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Défilez pour avancer',
      'Cliquez une œuvre pour l’examiner',
      'Glissez pour la tourner',
    ]);
    expect(document.querySelectorAll('img')).toHaveLength(0);
  });

  it('closes with the main button, the × and Escape', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<Onboarding onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: 'Compris' }));
    await user.click(screen.getByRole('button', { name: 'Fermer' }));
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
