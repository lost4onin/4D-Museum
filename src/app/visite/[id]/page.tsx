import type { Metadata } from 'next';
import { workMetadata } from '@/lib/seo/pages';
import { Suspense } from 'react';
import { EXHIBITS } from '@/content/exhibits';
import { PageShell } from '@/ui/chrome/PageShell';
import { CartelBody, type CartelParams } from './CartelBody';

type Params = CartelParams;

/** Every cartel is known at build time, so each page is prerendered. */
export function generateStaticParams() {
  return EXHIBITS.map((e) => ({ id: e.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const exhibit = EXHIBITS.find((e) => e.id === id);
  return exhibit ? workMetadata(exhibit) : { robots: { index: false, follow: false } };
}

/**
 * The page reads no URL data itself: `params` goes to a child inside a Suspense boundary, so the route's app shell is shared
 * by every link to it (Next 16 instant navigation; the works themselves are still prerendered by generateStaticParams).
 */
export default function CartelPage({ params }: Params) {
  return (
    <Suspense
      fallback={
        <PageShell mainClassName="visite__main visite__main--cartel">
          <p role="status">Chargement du cartel…</p>
        </PageShell>
      }
    >
      <CartelBody params={params} />
    </Suspense>
  );
}
