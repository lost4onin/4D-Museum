import type { Metadata } from 'next';
import { DetectorPanel } from '@/ui/detector/DetectorPanel';

export const metadata: Metadata = {
  title: 'Détecteur de vérité, Musée 2046',
  description: 'Info ou intox ? Collez un texte et obtenez un score de fiabilité expliqué, critère par critère.',
};

export default function DetecteurPage() {
  return (
    <main className="detector-page">
      <DetectorPanel />
    </main>
  );
}
