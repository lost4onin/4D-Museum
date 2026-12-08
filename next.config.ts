import type { NextConfig } from "next";
import { headerRules } from "./src/server/security/headers";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  /** Security headers on every response (CSP report-only until CSP_ENFORCE=1); see src/server/security/headers.ts. */
  async headers() {
    return headerRules();
  },
};

export default nextConfig;
