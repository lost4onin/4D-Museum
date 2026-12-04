import { BRAND } from '@/content/brand';
import { BrandLogo } from '../BrandLogo';
import Link from 'next/link';

/** Header of the accessible pages: team, then the guard, the detector and the MCP page. */
export function VisiteHeader() {
  return (
    <>
      <a href="#contenu" className="visite__skip">
        Aller au contenu
      </a>
      <header className="visite__header">
        <div className="visite__bar">
          <Link href="/visite" className="visite__brand">
            <BrandLogo className="visite__logo" size={40} />
            <span className="visite__team">{BRAND.teamName} / Musée 2046</span>
          </Link>
          <nav aria-label="Principale">
            <ul className="visite__nav">
              <li>
                <Link href="/gardien">Le Gardien</Link>
              </li>
              <li>
                <Link href="/detecteur">Détecteur de vérité</Link>
              </li>
              <li>
                <Link href="/mcp">Pour les IA : MCP</Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
    </>
  );
}
