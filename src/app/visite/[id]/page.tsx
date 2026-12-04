import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EXHIBITS } from '@/content/exhibits';
import { KIND_LABEL } from '@/lib/layout/periods';
import { DiamondDivider } from '@/ui/icons';
import { VisiteHeader } from '@/ui/visite/VisiteHeader';
import Link from 'next/link';

type Params = { params: Promise<{ id: string }> };

/** Every cartel is known at build time, so each page is prerendered. */
export function generateStaticParams() {
  return EXHIBITS.map((e) => ({ id: e.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const exhibit = EXHIBITS.find((e) => e.id === id);
  return exhibit ? { title: `${exhibit.title} (${exhibit.year}), Musée 2046`, description: exhibit.summary } : {};
}

/** One exhibit's cartel as a plain page: the accessible twin of the 3D panel. */
export default async function CartelPage({ params }: Params) {
  const { id } = await params;
  const exhibit = EXHIBITS.find((e) => e.id === id);
  if (!exhibit) notFound();
  const provisional = !exhibit.story;
  return (
    <div className="visite">
      <VisiteHeader />
      <main id="contenu" className="visite__main visite__main--cartel">
        <Link href="/visite" className="visite__back">
          ← Toutes les œuvres
        </Link>
        <article className="cartel">
          <div className="cartel__kicker">
            <span>
              CARTEL / {exhibit.year} / {KIND_LABEL[exhibit.kind].toUpperCase()}
            </span>
            {exhibit.future && <span className="visite__future">SOUVENIR DU FUTUR</span>}
            {provisional && <span className="visite__future">Contenu provisoire</span>}
          </div>
          <h1 className="cartel__title">{exhibit.title}</h1>
          <DiamondDivider />
          <dl className="cartel__meta">
            <div>
              <dt>Année</dt>
              <dd>{exhibit.year}</dd>
            </div>
            {exhibit.where && (
              <div>
                <dt>Où</dt>
                <dd>{exhibit.where}</dd>
              </div>
            )}
            {exhibit.who && (
              <div>
                <dt>Qui</dt>
                <dd>{exhibit.who}</dd>
              </div>
            )}
          </dl>
          <section className="cartel__section">
            <h2>L’histoire</h2>
            <p>{exhibit.story || exhibit.summary}</p>
          </section>
          {exhibit.whyItMatters && (
            <section className="cartel__section">
              <h2>Pourquoi ça compte pour 2046</h2>
              <p>{exhibit.whyItMatters}</p>
            </section>
          )}
          {exhibit.sources && exhibit.sources.length > 0 && (
            <p className="cartel__sources">Sources : {exhibit.sources.join(', ')}</p>
          )}
          <div className="cartel__actions">
            {(exhibit.kind === 'lens' || exhibit.challenge) && (
              <Link href="/detecteur" className="btn-primary btn-primary--truth">
                Ouvrir le détecteur
              </Link>
            )}
            <Link href={`/?oeuvre=${exhibit.id}`}>Voir cette œuvre en 3D</Link>
          </div>
        </article>
      </main>
    </div>
  );
}
