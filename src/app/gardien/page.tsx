import type { Metadata } from 'next';
import { fixedPageMetadata } from '@/lib/seo/pages';
import { GuardPage } from '@/ui/guard/GuardPage';
import { PageShell } from '@/ui/chrome/PageShell';

export const metadata: Metadata = fixedPageMetadata('/gardien');

export default function GardienRoute() {
  return (
    <PageShell>
      <GuardPage />
    </PageShell>
  );
}
