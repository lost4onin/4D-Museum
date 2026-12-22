import Link from 'next/link';
import { BRAND } from '@/content/brand';
import { REPO_URL } from './links';

/** Small footer shared by the standalone pages. */
export function SiteFooter({ tone = 'light' }: Readonly<{ tone?: 'light' | 'dark' }>) {
  return (
    <footer className={`site-footer site-footer--${tone}`}>
      <div className="site-footer__inner">
        <p>
          {BRAND.teamName} · Nuit de l’Info 2026
        </p>
        <nav aria-label="Pied de page">
          <Link href="/livre-dor">Livre d’or</Link>
          <Link href="/confidentialite">Confidentialité</Link>
          <a href={REPO_URL} rel="noopener noreferrer" target="_blank">
            Dépôt du code<span className="sr-only"> (nouvel onglet)</span>
          </a>
        </nav>
      </div>
    </footer>
  );
}
