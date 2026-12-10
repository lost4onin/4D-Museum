import type { Metadata } from 'next';
import { BackLink } from '@/ui/chrome/BackLink';
import { PageShell } from '@/ui/chrome/PageShell';
import { DetectorPanel } from '@/ui/detector/DetectorPanel';

export const metadata: Metadata = {
  title: 'Détecteur de vérité, Musée 2046',
  description: 'Info ou intox ? Collez un texte et obtenez un score de fiabilité expliqué, critère par critère.',
};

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
