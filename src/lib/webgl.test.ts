import { describe, expect, it } from 'vitest';
import { hasWebGL } from './webgl';

const fakeDoc = (getContext: (kind: string) => unknown) =>
  ({ createElement: () => ({ getContext }) }) as unknown as Document;

describe('hasWebGL', () => {
  it('is true when a webgl2 context is available', () => {
    expect(hasWebGL(fakeDoc((kind) => (kind === 'webgl2' ? {} : null)))).toBe(true);
  });

  it('falls back to webgl1', () => {
    expect(hasWebGL(fakeDoc((kind) => (kind === 'webgl' ? {} : null)))).toBe(true);
  });

  it('is false when no context is available', () => {
    expect(hasWebGL(fakeDoc(() => null))).toBe(false);
  });

  it('is false when getContext throws', () => {
    expect(
      hasWebGL(
        fakeDoc(() => {
          throw new Error('blocked');
        }),
      ),
    ).toBe(false);
  });
});
