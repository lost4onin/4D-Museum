/**
 * Runs once when a server instance starts. Opening the repository (in `instrumentation-node.ts`) plugs the database's
 * counters into the rate limits and the LLM budget before the first request, so they are shared across instances from
 * the start. The runtime check stays inline so the Edge bundle drops the Node-only import.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { registerNode } = await import('./instrumentation-node');
    await registerNode();
  }
}
