import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Home from './page';

vi.mock('@/ui/MuseumPage', () => ({ default: () => <main data-testid="museum-page" /> }));

describe('Home', () => {
  it('opens on the museum', () => {
    render(<Home />);
    expect(screen.getByTestId('museum-page')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Le Musée 2046 en quelques lignes', hidden: true })).toBeInTheDocument();
  });
});
