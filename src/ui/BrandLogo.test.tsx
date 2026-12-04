import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BRAND } from '@/content/brand';
import { BrandLogo } from './BrandLogo';

const delivered = BRAND.logoSrc;

beforeEach(() => {
  BRAND.logoSrc = '';
});

afterEach(() => {
  BRAND.logoSrc = delivered;
});

describe('BrandLogo', () => {
  it('keeps the dashed LOGO slot, hidden from screen readers, until a logo is set', () => {
    render(<BrandLogo className="slot" size={40} />);
    const slot = screen.getByText('LOGO');
    expect(slot).toHaveClass('slot');
    expect(slot).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows the Brandak logo as a decorative image once set', () => {
    BRAND.logoSrc = delivered;
    const { container } = render(<BrandLogo className="slot" size={40} />);
    const img = container.querySelector('img');
    expect(img).toHaveAttribute('src', '/brandak/logo-symbol.svg');
    expect(img).toHaveAttribute('alt', '');
    expect(screen.queryByText('LOGO')).toBeNull();
  });
});
