import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import RootLayout, { metadata } from './layout';

vi.mock('@/lib/telemetry/TelemetryRoot', () => ({ TelemetryRoot: () => null }));

vi.mock('next/font/google', () => {
  const font = (name: string) => (options: { variable?: string }) => ({
    variable: `${name}-${(options.variable ?? "--none").slice(2)}`,
    className: name,
    style: { fontFamily: name },
  });
  return { Grenze_Gotisch: font('grenze'), Inter: font('inter'), Cormorant_Garamond: font('cormorant') };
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
    expect(renderLayout().body.firstElementChild?.outerHTML).toBe('<main>Musée</main>');
  });
});

describe('hidden briefing and data', () => {
  it('adds one hidden French and English briefing with the MCP URL', () => {
    const doc = renderLayout();
    const blocks = doc.querySelectorAll('div[hidden]#pour-les-ia');
    expect(blocks).toHaveLength(1);
    expect(blocks[0].textContent).toContain('/api/mcp');
    expect(blocks[0].querySelector('[lang="en"]')).not.toBeNull();
  });

  it('adds the WebSite JSON-LD', () => {
    const ld = renderLayout().querySelector('script[type="application/ld+json"]');
    expect(JSON.parse(ld?.textContent ?? '{}')['@type']).toBe('WebSite');
  });
});

describe('metadata', () => {
  it('has a search-oriented title with a template, a description and the llms.txt alternate', () => {
    expect(metadata.title).toMatchObject({ template: '%s | Musée 2046' });
    expect(String((metadata.title as { default: string }).default)).toMatch(/musée virtuel 3D/i);
    expect(metadata.description).toMatch(/fake news/);
    expect(metadata.alternates?.types).toEqual({ 'text/markdown': '/llms.txt' });
  });
});
