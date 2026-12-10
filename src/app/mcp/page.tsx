import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Suspense } from 'react';
import { originFromHeaders } from '@/lib/seo/origin';
import { fixedPageMetadata } from '@/lib/seo/pages';
import { SITE_URL } from '@/lib/site';
import { McpView } from './McpView';

export const metadata: Metadata = fixedPageMetadata('/mcp');

/** Reads the request's host so the URL shown (and every link built from it) is right on a local demo too. */
async function McpForThisHost() {
  const h = await headers();
  return <McpView origin={originFromHeaders((name) => h.get(name), SITE_URL)} />;
}

export default function McpPage() {
  return (
    <Suspense fallback={<McpView origin={SITE_URL} />}>
      <McpForThisHost />
    </Suspense>
  );
}
