import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MuseumPage from './MuseumPage';
import { scrollStore, viewportStore } from './stores';

vi.mock('@/lib/webgl', () => ({ hasWebGL: () => false }));

const setWindow = (props: Record<string, number>) => {
  for (const [key, value] of Object.entries(props)) {
    Object.defineProperty(window, key, { configurable: true, value });
  }
};

afterEach(() => {
  scrollStore.set({ p: 0 });
});

describe('MuseumPage', () => {
  it('offers the accessible visit when WebGL is unavailable', () => {
    render(<MuseumPage />);
    expect(screen.getByRole('status')).toHaveTextContent('Votre navigateur n’affiche pas la 3D.');
    expect(screen.getByRole('link', { name: 'Ouvrir la visite accessible' })).toHaveAttribute('href', '/visite');
  });

  it('writes scroll progress to the store', () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 10000 });
    setWindow({ innerHeight: 900, innerWidth: 1440, scrollY: 0 });
    render(<MuseumPage />);
    setWindow({ scrollY: 4550 });
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(scrollStore.get().p).toBeCloseTo(0.5);
  });

  it('recomputes the viewport on resize', () => {
    setWindow({ innerHeight: 900, innerWidth: 1440 });
    render(<MuseumPage />);
    setWindow({ innerHeight: 844, innerWidth: 390 });
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(viewportStore.get().vfov).toBeCloseTo(109.15, 1);
    expect(viewportStore.get().roadHW).toBeCloseTo(2.4);
  });
});

describe('MuseumPage drop', () => {
  it('tilts the landing back as the visitor scrolls', () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 10900 });
    setWindow({ innerHeight: 900, innerWidth: 1440, scrollY: 0 });
    render(<MuseumPage />);
    const landing = screen.getByTestId('landing');
    expect(landing.style.transform).toBe('rotateX(0deg)');
    setWindow({ scrollY: 600 });
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(landing.style.transform).toBe('rotateX(54deg)');
    expect(landing.style.opacity).toBe('1');
  });

  it('matches the CSS perspective to the camera focal length', () => {
    setWindow({ innerHeight: 900, innerWidth: 1440 });
    render(<MuseumPage />);
    expect(screen.getByTestId('landing-stage').style.perspective).toBe('779.42px');
  });

  it('hides the landing from focus once it has fallen', () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 10900 });
    setWindow({ innerHeight: 900, innerWidth: 1440, scrollY: 5000 });
    render(<MuseumPage />);
    expect(screen.getByTestId('landing-stage').style.visibility).toBe('hidden');
  });
});
