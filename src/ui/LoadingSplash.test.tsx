import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LoadingSplash } from './LoadingSplash';

describe('LoadingSplash', () => {
  it('says the museum is opening, as a polite status with a decorative bar', () => {
    const { container } = render(<LoadingSplash />);
    expect(screen.getByRole('status')).toHaveTextContent('Le musée ouvre ses portes');
    expect(container.querySelector('.museum-splash__bar')).toHaveAttribute('aria-hidden', 'true');
  });
});
