import type { NextConfig } from "next";
import { headerRules } from "./src/server/security/headers";

/**
 * Set `MUSEE_TURBOPACK_ROOT` (an absolute path) only for a git worktree whose `node_modules` is a junction to another
 * checkout: Turbopack then resolves Next through it. Unset, Next detects the root itself (the normal case, and Vercel's).
 * https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopack#root-directory
 */
const turbopackRoot = process.env.MUSEE_TURBOPACK_ROOT?.trim();

const nextConfig: NextConfig = {
  /** No `X-Powered-By: Next.js`: nothing to gain from announcing the framework. */
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  ...(turbopackRoot ? { turbopack: { root: turbopackRoot } } : {}),
  /**
   * Security headers on every response (CSP report-only until CSP_ENFORCE=1); see src/server/security/headers.ts.
   * Scripts keep 'unsafe-inline' there on purpose: Next 16's nonces need every page rendered per request, which
   * `cacheComponents` (Partial Prerendering) does not allow (docs: guides/content-security-policy).
   */
  async headers() {
    return headerRules();
  },
};

export default nextConfig;
