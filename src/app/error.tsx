'use client';

import Link from 'next/link';
import { BRANDAK } from '@/content/brandak';
import { Illustration } from '@/ui/Illustration';
import { PageShell } from '@/ui/chrome/PageShell';

/** Any error while rendering a page: say so plainly and offer a retry. */
export default function ErrorPage({ reset }: Readonly<{ error: Error & { digest?: string }; reset: () => void }>) {
  return (
    <PageShell tone="dark" mainClassName="error-page">
      <Illustration src={BRANDAK.error500} size={280} eager />
      <h1 className="error-page__title">Une panne dans le musée</h1>
      <p className="error-page__text">Quelque chose s’est mal passé de notre côté. Réessayez dans un instant.</p>
      <div className="error-page__actions">
        <button type="button" className="btn-primary" onClick={reset}>
          Réessayer
        </button>
        <Link href="/">Retour au musée</Link>
      </div>
    </PageShell>
  );
}
