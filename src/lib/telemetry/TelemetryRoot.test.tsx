import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ usePathname: () => '/visite' }));

import { TelemetryRoot } from './TelemetryRoot';

afterEach(() => vi.unstubAllGlobals());

describe('TelemetryRoot', () => {
  it('renders nothing and reports the page view', () => {
    localStorage.clear();
    const fetch = vi.fn(async () => new Response(null));
    vi.stubGlobal('fetch', fetch);
    const { container, unmount } = render(<TelemetryRoot />);
    expect(container).toBeEmptyDOMElement();
    unmount(); // stopping flushes what is queued
    expect(fetch).toHaveBeenCalledOnce();
    const body = JSON.parse(String((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    expect(body.events).toEqual([{ type: 'page.viewed', at: expect.any(Number), path: '/visite' }]);
  });
});
