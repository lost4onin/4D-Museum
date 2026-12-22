import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createMemoryRepository, type Repository, setRepositoryForTests } from '@/server/db';
import GuestbookPage from './page';

let repo: Repository;
beforeEach(() => {
  repo = createMemoryRepository();
  setRepositoryForTests(repo);
});
afterEach(() => setRepositoryForTests());

describe('/livre-dor', () => {
  it('says when it is empty', async () => {
    render(await GuestbookPage());
    expect(screen.getByRole('heading', { level: 1, name: 'Livre d’or' })).toBeInTheDocument();
    expect(screen.getByText(/attend sa première signature/)).toBeInTheDocument();
  });

  it('lists only approved signatures, newest first, as text with verdict and origin', async () => {
    const add = (name: string, message: string, at: number, extra: object = {}) =>
      repo.addGuestbookEntry({ name, message, verdict: 'human', origin: 'human', at, ...extra });
    const old = await add('Ada', 'Premier mot', Date.UTC(2026, 11, 1));
    const recent = await add('Claude', '<img src=x onerror=alert(1)>', Date.UTC(2026, 11, 5), { verdict: 'machine', origin: 'mcp' });
    await add('Caché', 'En attente', Date.UTC(2026, 11, 6));
    await repo.setGuestbookStatus(old.id, 'approved');
    await repo.setGuestbookStatus(recent.id, 'approved');

    const { container } = render(await GuestbookPage());
    const items = within(screen.getByRole('list', { name: /Signatures/ })).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Claude');
    expect(items[0]).toHaveTextContent('Machine suspectée');
    expect(items[0]).toHaveTextContent('IA via MCP');
    expect(items[1]).toHaveTextContent('Humain');
    expect(screen.queryByText('Caché')).not.toBeInTheDocument();
    expect(container.querySelector('main img')).toBeNull();
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
  });
});
