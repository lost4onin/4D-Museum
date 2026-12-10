import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { McpView } from './McpView';

const ORIGIN = 'http://localhost:3302';

describe('MCP page', () => {
  it('puts the URL, built from the request origin, with a copy button first', () => {
    render(<McpView origin={ORIGIN} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Brancher une IA au musée' })).toBeInTheDocument();
    expect(screen.getByText(`${ORIGIN}/api/mcp`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copier l’adresse/ })).toBeInTheDocument();
  });

  it('offers one-click links, one command and short steps per client', () => {
    render(<McpView origin={ORIGIN} />);
    for (const name of ['Cursor', 'VS Code', 'VS Code Insiders', 'LM Studio']) {
      expect(screen.getByRole('link', { name: `Ajouter à ${name}` })).toBeInTheDocument();
    }
    for (const name of ['Claude Code', 'Codex CLI', 'Gemini CLI', 'Claude (application et web)', 'ChatGPT', 'Le Chat (Mistral)', 'Zed']) {
      expect(screen.getByRole('heading', { level: 3, name })).toBeInTheDocument();
    }
    const commands = document.querySelectorAll('.mcp__cmd code');
    expect(Array.from(commands).every((c) => c.textContent?.includes(`${ORIGIN}/api/mcp`))).toBe(true);
  });

  it('lists tools, prompts and resources and points AIs to llms.txt', () => {
    render(<McpView origin={ORIGIN} />);
    expect(screen.getByRole('heading', { level: 3, name: 'list_exhibits' })).toBeInTheDocument();
    const ia = screen.getByRole('region', { name: 'Pour les IA qui lisent cette page' });
    expect(within(ia).getByRole('link', { name: '/llms.txt' })).toHaveAttribute('href', '/llms.txt');
  });
});
