// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

const getRepository = vi.fn();
vi.mock('@/server/db', () => ({ getRepository }));

afterEach(() => {
  vi.unstubAllEnvs();
  getRepository.mockReset();
});

describe('register', () => {
  it('opens the repository on the Node runtime', async () => {
    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
    const { register } = await import('./instrumentation');
    await register();
    expect(getRepository).toHaveBeenCalledOnce();
  });

  it('does nothing elsewhere, and survives a failing repository', async () => {
    const { register } = await import('./instrumentation');
    vi.stubEnv('NEXT_RUNTIME', 'edge');
    await register();
    expect(getRepository).not.toHaveBeenCalled();
    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
    getRepository.mockImplementation(() => {
      throw new Error('down');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(register()).resolves.toBeUndefined();
  });
});
