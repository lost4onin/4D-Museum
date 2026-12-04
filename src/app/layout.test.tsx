import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import RootLayout, { metadata } from './layout';

vi.mock('next/font/google', () => {
  const font = (name: string) => (options: { variable: string }) => ({
    variable: `${name}-${options.variable.slice(2)}`,
    className: name,
    style: { fontFamily: name },
  });
  return { Grenze_Gotisch: font('grenze'), Inter: font('inter') };
});

const renderLayout = () =>
  new DOMParser().parseFromString(renderToStaticMarkup(<RootLayout><main>Musée</main></RootLayout>), 'text/html');

describe('RootLayout', () => {
  it('serves the page in French', () => {
    expect(renderLayout().documentElement.lang).toBe('fr');
  });

  it('loads Grenze Gotisch and Inter as CSS variables on the root', () => {
    expect(renderLayout().documentElement.className).toBe('grenze-font-grenze inter-font-inter');
  });

  it('maps the display font to Highcrest, then Grenze Gotisch, and the body to Inter', () => {
    const { style } = renderLayout().documentElement;
    expect(style.getPropertyValue('--font-display')).toBe("'Highcrest', var(--font-grenze), serif");
    expect(style.getPropertyValue('--font-body')).toBe('var(--font-inter), system-ui, sans-serif');
    expect(style.getPropertyValue('--font-mono')).toBe('var(--font-inter), system-ui, sans-serif');
  });

  it('renders the page inside the body', () => {
    expect(renderLayout().body.innerHTML).toBe('<main>Musée</main>');
  });
});

describe('metadata', () => {
  it('names the museum and the event', () => {
    expect(metadata.title).toBe("Musée 2046, Nuit de l'Info 2026");
    expect(metadata.description).toBe("Le musée des réussites de l'Humanité, de 2006 à 2046.");
  });
});
