import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { BackLink } from './BackLink';

vi.mock('next/navigation', () => ({ usePathname: () => '/gardien' }));

describe('SiteHeader', () => {
  it('links the brand to the 3D museum and lists the five pages', () => {
    render(<SiteHeader />);
    expect(screen.getByRole('link', { name: /lablabi lab/ })).toHaveAttribute('href', '/');
    expect(screen.getAllByRole('link').filter((l) => l.closest('nav'))).toHaveLength(5);
    expect(screen.getByRole('link', { name: 'Musée 3D' })).toHaveAttribute('href', '/');
  });

  it('marks only the current page', () => {
    render(<SiteHeader />);
    expect(screen.getByRole('link', { name: 'Le Gardien' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Détecteur' })).not.toHaveAttribute('aria-current');
  });

  it('opens the compact menu, closes it with Escape and gives focus back', async () => {
    const user = userEvent.setup();
    render(<SiteHeader tone="dark" />);
    const button = screen.getByRole('button', { name: 'Menu' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('closes the menu when a link is chosen', async () => {
    const user = userEvent.setup();
    render(<SiteHeader />);
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(screen.getByRole('link', { name: 'Pour les IA' }));
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('SiteFooter', () => {
  it('carries the privacy link, the team credit and the repository', () => {
    render(<SiteFooter />);
    expect(screen.getByRole('link', { name: 'Confidentialité' })).toHaveAttribute('href', '/confidentialite');
    expect(screen.getByText(/lablabi lab · Nuit de l’Info 2026/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Dépôt du code/ })).toHaveAttribute('target', '_blank');
  });
});

describe('BackLink', () => {
  it('falls back to its href without a same-site referrer', async () => {
    const back = vi.spyOn(globalThis.history, 'back');
    render(<BackLink />);
    await userEvent.setup().click(screen.getByRole('link', { name: /Retour/ }));
    expect(screen.getByRole('link', { name: /Retour/ })).toHaveAttribute('href', '/visite');
    expect(back).not.toHaveBeenCalled();
  });
});
