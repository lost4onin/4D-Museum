import type { Metadata } from 'next';
import { GuardPage } from '@/ui/guard/GuardPage';
import { VisiteHeader } from '@/ui/visite/VisiteHeader';

export const metadata: Metadata = {
  title: 'Le Gardien, Musée 2046',
  description: 'To IA or not to BE : le Gardien du Musée 2046 vous interroge pour savoir si vous êtes humain ou IA.',
};

export default function GardienRoute() {
  return (
    <div className="visite">
      <VisiteHeader />
      <main id="contenu" className="visite__main">
        <GuardPage />
      </main>
    </div>
  );
}
