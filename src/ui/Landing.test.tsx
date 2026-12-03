import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Landing } from './Landing';

describe('Landing', () => {
  it('shows the museum title and the story line', () => {
    render(<Landing onEnter={() => {}} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Musée des Réussites de l’Humanité');
    expect(screen.getByText('« Nous revenons de 2046. Nos souvenirs s’effacent : visitez vite. »')).toBeInTheDocument();
    expect(screen.getByText(/NUIT DE L’INFO 2026/)).toBeInTheDocument();
    expect(screen.getByLabelText('de 2006 à 2046')).toBeInTheDocument();
  });

  it('links to the accessible visit and the MCP page', () => {
    render(<Landing onEnter={() => {}} />);
    expect(screen.getByRole('link', { name: 'Visite accessible' })).toHaveAttribute('href', '/visite');
    expect(screen.getByRole('link', { name: 'Pour les IA : MCP' })).toHaveAttribute('href', '/mcp');
  });

  it('enters the museum from the gold button', async () => {
    const onEnter = vi.fn();
    render(<Landing onEnter={onEnter} />);
    await userEvent.click(screen.getByRole('button', { name: /Entrer au musée/ }));
    expect(onEnter).toHaveBeenCalledOnce();
  });

  it('invites to scroll and to open the museum on a phone', () => {
    render(<Landing onEnter={() => {}} />);
    expect(screen.getByText('Faites défiler pour avancer')).toBeInTheDocument();
    expect(screen.getByText('Sur votre téléphone')).toBeInTheDocument();
    expect(screen.getByText('Scannez pour visiter en mobile')).toBeInTheDocument();
  });
});
