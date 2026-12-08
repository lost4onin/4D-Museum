import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryRepository, type Repository, setRepositoryForTests } from '@/server/db';

const request = vi.hoisted(() => ({ headers: new Headers(), cookie: undefined as string | undefined }));
vi.mock('next/headers', () => ({
  headers: async () => request.headers,
  cookies: async () => ({ get: () => (request.cookie ? { value: request.cookie } : undefined) }),
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

import { sessionValue } from '@/server/telemetry/admin';
import AdminPage from './page';

const TOKEN = 'admin-secret';
let repo: Repository;

async function renderPage(params: Record<string, string> = {}) {
  render(await AdminPage({ searchParams: Promise.resolve(params) }));
}

beforeEach(() => {
  repo = createMemoryRepository();
  setRepositoryForTests(repo);
  request.headers = new Headers();
  request.cookie = undefined;
  vi.stubEnv('ADMIN_TOKEN', TOKEN);
});
afterEach(() => {
  setRepositoryForTests();
  vi.unstubAllEnvs();
});

describe('/admin', () => {
  it('is a 404 without ADMIN_TOKEN', async () => {
    vi.stubEnv('ADMIN_TOKEN', '');
    await expect(AdminPage({ searchParams: Promise.resolve({}) })).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('asks for the token, and says when it was refused', async () => {
    await renderPage({ erreur: '1' });
    expect(screen.getByLabelText('Jeton d’administration')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('alert')).toHaveTextContent('Jeton refusé.');
  });

  it('says when there were too many tries', async () => {
    await renderPage({ erreur: ['trop'] as unknown as string });
    expect(screen.getByRole('alert')).toHaveTextContent('Trop d’essais');
  });

  it('shows counts, distributions and stored text as text, never HTML', async () => {
    request.cookie = sessionValue(TOKEN);
    await repo.recordGuardTurn({ visitorId: null, gameId: 'g', n: 1, answer: '<img src=x onerror=alert(1)>', answerSha256: 'h', verdict: 'machine', optedOut: false });
    await repo.recordDetectorRun({ visitorId: '11111111-1111-4111-8111-111111111111', source: 'web', text: 'texte', textSha256: 't', textLength: 5, score: 80, band: 'fiable', confidence: 1, llmUsed: false, optedOut: false });
    await renderPage({ purge: '1-2-3' });
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
    expect(screen.getByText('Machine suspectée')).toBeInTheDocument();
    expect(screen.getByText('Fiable')).toBeInTheDocument();
    expect(screen.getByText(/1 textes, 2 empreintes IP, 3 lignes/)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'CSV' })).toHaveLength(6);
  });

  it('accepts the header token and handles an empty or broken store', async () => {
    request.headers = new Headers({ authorization: `Bearer ${TOKEN}` });
    await renderPage();
    expect(screen.getByText('Aucun texte conservé.')).toBeInTheDocument();
    vi.spyOn(repo, 'summary').mockRejectedValue(new Error('down'));
    await renderPage();
    expect(screen.getByRole('alert')).toHaveTextContent('ne répond pas');
  });
});
