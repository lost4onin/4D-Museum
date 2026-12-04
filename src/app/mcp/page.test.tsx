import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MCP_URL } from '@/lib/site';
import McpPage from './page';

describe('MCP page', () => {
  it('gives the endpoint and a config for each client, all pointing at it', () => {
    render(<McpPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Le musée, côté machines' })).toBeInTheDocument();
    expect(screen.getAllByText(MCP_URL)[0]).toBeInTheDocument();
    for (const client of ['Claude Desktop', 'Cursor', 'VS Code']) {
      expect(screen.getByRole('heading', { level: 3, name: client })).toBeInTheDocument();
    }
    const configs = Array.from(document.querySelectorAll('pre')).map((p) => JSON.parse(p.textContent ?? ''));
    expect(configs).toHaveLength(3);
    expect(JSON.stringify(configs)).toContain(MCP_URL);
  });

  it('lists the tools and example prompts', () => {
    render(<McpPage />);
    expect(screen.getByRole('heading', { level: 3, name: 'list_exhibits' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'get_exhibit' })).toBeInTheDocument();
    expect(screen.getByText(/Lis le cartel de l’Accord de Paris/)).toBeInTheDocument();
  });
});
