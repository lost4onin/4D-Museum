import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { config, proxy } from './proxy';

const call = (path: string) => proxy(new NextRequest(`http://localhost${path}`));

describe('proxy', () => {
  it('lets a known cartel through', () => {
    expect(call('/visite/2015-odd-climat').status).toBe(200);
  });

  it('answers 404 for an unknown id', () => {
    expect(call('/visite/nope').status).toBe(404);
  });

  it('only watches the cartel pages', () => {
    expect(config.matcher).toBe('/visite/:id');
  });
});
