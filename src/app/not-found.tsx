import type { Metadata } from 'next';
import Link from 'next/link';
import { BRANDAK } from '@/content/brandak';
import { Illustration } from '@/ui/Illustration';
import { PageShell } from '@/ui/chrome/PageShell';

export const metadata: Metadata = { title: 'Page introuvable', robots: { index: false, follow: false } };

/** 404: a room that does not exist, in the museum's own style. */
export default function NotFound() {
  return (
    <PageShell tone="dark" mainClassName="error-page">
      <Illustration src={BRANDAK.error404} size={280} eager />
      <h1 className="error-page__title">Cette salle n’existe pas</h1>
      <p className="error-page__text">La page que vous cherchez s’est perdue quelque part entre 2006 et 2046.</p>
      <div className="error-page__actions">
        <Link href="/" className="btn-primary">
          Retour au musée
        </Link>
        <Link href="/visite">Visite accessible</Link>
      </div>
    </PageShell>
  );
}
