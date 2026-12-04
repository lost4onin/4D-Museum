import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { BRAND } from '@/content/brand';
import { BrandLogo } from './BrandLogo';

afterEach(() => {
  BRAND.logoSrc = '';
});

describe('BrandLogo', () => {
  it('keeps the dashed LOGO slot, hidden from screen readers, until a logo is set', () => {
    render(<BrandLogo className="slot" size={40} />);
    const slot = screen.getByText('LOGO');
    expect(slot).toHaveClass('slot');
    expect(slot).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows the Brandak logo as a decorative image once set', () => {
    BRAND.logoSrc = '/brand/logo.svg';
    const { container } = render(<BrandLogo className="slot" size={40} />);
    const img = container.querySelector('img');
    expect(img).toHaveAttribute('src', '/brand/logo.svg');
    expect(img).toHaveAttribute('alt', '');
    expect(screen.queryByText('LOGO')).toBeNull();
  });
});
