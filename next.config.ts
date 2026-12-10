import type { NextConfig } from "next";
import { headerRules } from "./src/server/security/headers";

/**
 * Set `MUSEE_TURBOPACK_ROOT` (an absolute path) only for a git worktree whose `node_modules` is a junction to another
 * checkout: Turbopack then resolves Next through it. Unset, Next detects the root itself (the normal case, and Vercel's).
 * https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopack#root-directory
 */
const turbopackRoot = process.env.MUSEE_TURBOPACK_ROOT?.trim();

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  ...(turbopackRoot ? { turbopack: { root: turbopackRoot } } : {}),
  /** Security headers on every response (CSP report-only until CSP_ENFORCE=1); see src/server/security/headers.ts. */
  async headers() {
    return headerRules();
  },
};

export default nextConfig;
