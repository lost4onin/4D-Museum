import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import MuseumPage from './MuseumPage';

vi.mock('@/lib/webgl', () => ({ hasWebGL: () => true }));
vi.mock('@/museum/Scene', () => ({ default: () => <div data-testid="scene" /> }));

describe('MuseumPage with WebGL', () => {
  it('loads the 3D museum behind the landing, hidden from assistive tech', async () => {
    const { container } = render(<MuseumPage />);
    const scene = await screen.findByTestId('scene');
    expect(scene.parentElement).toHaveClass('museum-canvas');
    expect(scene.parentElement).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('status')).toBeNull();
    expect(container.querySelector('.museum-canvas + .landing')).not.toBeNull();
  });
});
