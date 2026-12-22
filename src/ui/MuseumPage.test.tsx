import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('MuseumPage scrolling', () => {
  const scrollTo = vi.fn();

  beforeEach(() => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 10900 });
    setWindow({ innerHeight: 900, innerWidth: 1440, scrollY: 0 });
    scrollTo.mockClear();
    vi.spyOn(window, 'scrollTo').mockImplementation(scrollTo);
  });

  afterEach(() => {
    window.history.replaceState(null, '', '/');
    delete (window as { matchMedia?: unknown }).matchMedia;
    vi.restoreAllMocks();
  });

  it('opens at the progress asked for in ?p', () => {
    window.history.replaceState(null, '', '/?p=0.3');
    render(<MuseumPage />);
    expect(scrollTo).toHaveBeenCalledWith({ top: expect.closeTo(3000), behavior: 'auto' });
  });

  it('opens at the far end for a progress past 1', () => {
    window.history.replaceState(null, '', '/?p=4');
    render(<MuseumPage />);
    expect(scrollTo).toHaveBeenCalledWith({ top: 10000, behavior: 'auto' });
  });

  it.each(['/?p=abc', '/?p=0', '/?p=-1', '/'])('stays at the top for %s', (url) => {
    window.history.replaceState(null, '', url);
    render(<MuseumPage />);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('glides down to the end of the drop from the gold button', async () => {
    render(<MuseumPage />);
    await userEvent.click(screen.getByRole('button', { name: /Entrer au musée/ }));
    expect(scrollTo).toHaveBeenCalledWith({ top: expect.closeTo(1200), behavior: 'smooth' });
  });

  it('jumps instead of gliding with reduced motion', async () => {
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: true }) });
    render(<MuseumPage />);
    await userEvent.click(screen.getByRole('button', { name: /Entrer au musée/ }));
    expect(scrollTo).toHaveBeenCalledWith({ top: expect.closeTo(1200), behavior: 'auto' });
  });

  it('keeps the landing upright with reduced motion, fading it instead', () => {
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: true }) });
    render(<MuseumPage />);
    setWindow({ scrollY: 250 });
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(screen.getByTestId('landing').style.transform).toBe('rotateX(0deg)');
    expect(Number(screen.getByTestId('landing').style.opacity)).toBeCloseTo(0.5);
    setWindow({ scrollY: 600 });
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(Number(screen.getByTestId('landing').style.opacity)).toBe(0);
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
