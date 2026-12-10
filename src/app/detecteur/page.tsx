import type { Metadata } from 'next';
import { BackLink } from '@/ui/chrome/BackLink';
import { PageShell } from '@/ui/chrome/PageShell';
import { fixedPageMetadata } from '@/lib/seo/pages';
import { DetectorPanel } from '@/ui/detector/DetectorPanel';

export const metadata: Metadata = fixedPageMetadata('/detecteur');

export default function DetecteurPage() {
  return (
    <PageShell tone="dark" mainClassName="detector-page">
      <div className="detector-wrap">
        <p className="page-back">
          <BackLink />
        </p>
        <DetectorPanel />
      </div>
    </PageShell>
  );
}
