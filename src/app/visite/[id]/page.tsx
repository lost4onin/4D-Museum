import type { Metadata } from 'next';
import { workMetadata } from '@/lib/seo/pages';
import { JsonLd } from '@/lib/seo/JsonLdScript';
import { breadcrumbLd } from '@/lib/seo/jsonld';
import { notFound } from 'next/navigation';
import { sourceLabel } from '@/content/cartels';
import { EXHIBITS } from '@/content/exhibits';
import { KIND_LABEL } from '@/lib/layout/periods';
import { DiamondDivider } from '@/ui/icons';
import { PageShell } from '@/ui/chrome/PageShell';
import { fr } from '@/lib/fr';
import { splitStory } from '@/lib/story';
import Link from 'next/link';

type Params = { params: Promise<{ id: string }> };

/** Every cartel is known at build time, so each page is prerendered. */
export function generateStaticParams() {
  return EXHIBITS.map((e) => ({ id: e.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const exhibit = EXHIBITS.find((e) => e.id === id);
  return exhibit ? workMetadata(exhibit) : { robots: { index: false, follow: false } };
}

/** One exhibit's cartel as a plain page: the accessible twin of the 3D panel. */
export default async function CartelPage({ params }: Params) {
  const { id } = await params;
  const exhibit = EXHIBITS.find((e) => e.id === id);
  if (!exhibit) notFound();
  const at = EXHIBITS.indexOf(exhibit);
  const prev = at > 0 ? EXHIBITS[at - 1] : undefined;
  const next = at < EXHIBITS.length - 1 ? EXHIBITS[at + 1] : undefined;
  const story = splitStory(exhibit.story || exhibit.summary);
  return (
    <PageShell mainClassName="visite__main visite__main--cartel">
      <JsonLd data={breadcrumbLd(exhibit)} />
        <Link href="/visite" className="visite__back">
          ← Toutes les œuvres
        </Link>
        <article className="cartel">
          <div className="cartel__kicker">
            <span>
              Cartel · {exhibit.yearLabel ?? exhibit.year} · {exhibit.domain ?? KIND_LABEL[exhibit.kind]}
            </span>
            {exhibit.future && <span className="visite__future">SOUVENIR DU FUTUR</span>}
          </div>
          <h1 className="cartel__title">{exhibit.title}</h1>
          {exhibit.tagline && <p className="cartel__tagline">{fr(exhibit.tagline)}</p>}
          <DiamondDivider />
          {exhibit.coda && <p className="cartel__coda">{exhibit.coda}</p>}
          <dl className="cartel__meta">
            <div>
              <dt>Année</dt>
              <dd>{exhibit.yearLabel ?? exhibit.year}</dd>
            </div>
            <div>
              <dt>Domaine</dt>
              <dd>{exhibit.domain ?? KIND_LABEL[exhibit.kind]}</dd>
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
            {story.map((para) => (
              <p key={para}>{fr(para)}</p>
            ))}
          </section>
          {exhibit.whyItMatters && (
            <section className="cartel__section">
              <h2>Pourquoi ça compte pour 2046</h2>
              <p className="cartel__why">{fr(exhibit.whyItMatters)}</p>
            </section>
          )}
          {exhibit.sources && exhibit.sources.length > 0 && (
            <p className="cartel__sources">
              Sources :{' '}
              {exhibit.sources.map((url, i) => (
                <span key={url}>
                  {i > 0 && ', '}
                  <a href={url} rel="noopener noreferrer" target="_blank">
                    {sourceLabel(url)}
                    <span className="sr-only"> (nouvel onglet)</span>
                  </a>
                </span>
              ))}
            </p>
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
        <nav aria-label="Autres œuvres" className="cartel__pager">
          {prev ? (
            <Link href={`/visite/${prev.id}`} rel="prev" className="cartel__pager-link">
              <span className="cartel__pager-dir">← Précédente · {prev.yearLabel ?? prev.year}</span>
              <span className="cartel__pager-title">{prev.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={`/visite/${next.id}`} rel="next" className="cartel__pager-link cartel__pager-link--next">
              <span className="cartel__pager-dir">Suivante · {next.yearLabel ?? next.year} →</span>
              <span className="cartel__pager-title">{next.title}</span>
            </Link>
          )}
        </nav>
    </PageShell>
  );
}
