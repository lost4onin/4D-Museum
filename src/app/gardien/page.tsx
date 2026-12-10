import type { Metadata } from 'next';
import { GuardPage } from '@/ui/guard/GuardPage';
import { PageShell } from '@/ui/chrome/PageShell';

export const metadata: Metadata = {
  title: 'Le Gardien, Musée 2046',
  description: 'To IA or not to BE : le Gardien du Musée 2046 vous interroge pour savoir si vous êtes humain ou IA.',
};

export default function GardienRoute() {
  return (
    <PageShell>
      <GuardPage />
    </PageShell>
  );
}
