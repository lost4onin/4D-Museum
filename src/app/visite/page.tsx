import type { Metadata } from 'next';
import { fixedPageMetadata } from '@/lib/seo/pages';
import { BRANDAK } from '@/content/brandak';
import { EXHIBITS } from '@/content/exhibits';
import { KIND_LABEL, withCoda } from '@/lib/layout/periods';
import type { Exhibit } from '@/content/types';
import { DiamondDivider, Icon } from '@/ui/icons';
import { Illustration } from '@/ui/Illustration';
import { PageShell } from '@/ui/chrome/PageShell';
import { fr } from '@/lib/fr';
import Link from 'next/link';
import { SignGuestbookButton } from '@/ui/guestbook/SignGuestbookButton';

export const metadata: Metadata = fixedPageMetadata('/visite');

export default function VisitePage() {
  const { periods, coda } = withCoda(EXHIBITS);
  return (
    <PageShell>
        <div className="visite__hero">
        <div className="visite__intro">
          <span className="visite__kicker">Nuit de l’Info 2026 · 2006 → 2046</span>
          <h1 className="visite__title">Visite accessible</h1>
          <DiamondDivider />
          <p className="visite__lead">
            Le même musée, sans 3D. Toutes les œuvres dans l’ordre du temps, de 2006 à 2046, lisibles au clavier et au
            lecteur d’écran.
          </p>
          <p className="visite__note">
            Cette page s’ouvre automatiquement si votre navigateur n’affiche pas la 3D. <Link href="/">Revenir à la visite 3D</Link>
          </p>
          <p className="visite__note">
            Les visiteurs laissent un mot dans le <Link href="/livre-dor">livre d’or</Link>.{' '}
            <SignGuestbookButton className="btn-link" label="Signer le livre d’or" />
          </p>
        </div>
        <Illustration src={BRANDAK.onboarding.explore} size={220} className="visite__art" />
        </div>

        <div className="visite__quick">
          <Link href="/gardien" className="visite__card">
            <span className="visite__card-icon visite__card-icon--human">
              <Icon name="shield" size={26} color="#0B1433" />
            </span>
            <span className="visite__card-body">
              <span className="visite__card-title">Le Gardien</span>{' '}
              <span className="visite__card-text">
                {fr('Le contrôle d’entrée : humain ou IA ? Un jeu de 5 à 8 questions, à quitter quand vous voulez.')}
              </span>{' '}
              <span className="visite__card-cta">Passer le contrôle</span>
            </span>
          </Link>
          <Link href="/detecteur" className="visite__card">
            <span className="visite__card-icon visite__card-icon--truth">
              <Icon name="lens" size={26} color="#0B1433" />
            </span>
            <span className="visite__card-body">
              <span className="visite__card-title">Détecteur de vérité</span>{' '}
              <span className="visite__card-text">
                {fr('La dernière œuvre du musée : collez un texte, obtenez un score expliqué.')}
              </span>{' '}
              <span className="visite__card-cta">Analyser un texte</span>
            </span>
          </Link>
        </div>

        {periods.map(({ period, exhibits }, i) => (
          <section key={period.from} aria-labelledby={`sec${i}`} className="visite__period">
            <div className="visite__period-head">
              <h2 id={`sec${i}`} className="visite__period-title">
                {period.from} → {period.to}
              </h2>
              <span className="visite__period-name">{period.name}</span>
              {period.from === 2026 && <Illustration src={BRANDAK.rocket} size={28} className="visite__rocket" />}
            </div>
            <ul className="visite__grid">
              {exhibits.map((e) => (
                <ExhibitCard key={e.id} exhibit={e} />
              ))}
            </ul>
          </section>
        ))}

        {coda.map((e) => (
          <section key={e.id} aria-labelledby="sec-coda" className="visite__period">
            <div className="visite__period-head">
              <h2 id="sec-coda" className="visite__period-title">
                {e.yearLabel ?? e.year}
              </h2>
              <span className="visite__period-name">{(e.coda ?? '').toUpperCase()}</span>
            </div>
            <ul className="visite__grid">
              <ExhibitCard exhibit={e} />
            </ul>
          </section>
        ))}
    </PageShell>
  );
}

/** One work in the list: year, field, title, teaser and the link to its cartel. */
function ExhibitCard({ exhibit: e }: { exhibit: Exhibit }) {
  return (
    <li>
      <article className="visite__item">
        <div className="visite__item-top">
          <span className="visite__year">{e.yearLabel ?? e.year}</span>
          <span className="visite__kind">{e.domain ?? KIND_LABEL[e.kind]}</span>
        </div>
        <h3 className="visite__item-title">{e.title}</h3>
        <p className="visite__summary">{fr(e.summary)}</p>
        <div className="visite__item-foot">
          {e.future && e.kind !== 'lens' && <span className="visite__future">SOUVENIR DU FUTUR</span>}
          <Link href={`/visite/${e.id}`}>
            Lire le cartel<span className="sr-only"> : {e.title}</span>
          </Link>
        </div>
      </article>
    </li>
  );
}
