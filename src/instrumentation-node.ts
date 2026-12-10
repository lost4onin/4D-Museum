/** Node-only start-up work, loaded by `instrumentation.ts` so the Edge bundle never sees it. */
export async function registerNode() {
  try {
    const { getRepository } = await import('@/server/db');
    getRepository();
  } catch (error) {
    console.warn('[instrumentation] the repository could not start; it will retry on the first request', error);
  }
}
