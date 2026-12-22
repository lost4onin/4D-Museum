import Link from 'next/link';
import { EXHIBITS } from '@/content/exhibits';
import { orderedWorks, yearText } from './catalogue';
import { JsonLd } from './JsonLdScript';
import { itemListLd, museumLd } from './jsonld';
import { SITE_URL } from '@/lib/site';

/**
 * Server-rendered text under the 3D canvas: what the museum is and a link to every work, so the home page is readable
 * without running the scene (crawlers, reading modes, no-WebGL). Visually hidden and out of the tab order (links keep
 * tabIndex -1: no invisible tab stop, nothing pops up on focus); screen readers still reach it in browse mode.
 */
export function HomeCrawlText() {
  return (
    <>
      <JsonLd data={museumLd(SITE_URL)} />
      <JsonLd data={itemListLd(EXHIBITS, SITE_URL)} />
      <section className="seo-crawl" aria-labelledby="seo-crawl-title">
        <h2 id="seo-crawl-title">Le Musée 2046 en quelques lignes</h2>
        <p>
          Un musée virtuel en 3D, gratuit et sans compte : la frise des grandes découvertes de 2006 à 2046, {EXHIBITS.length} œuvres à parcourir, d’abord des
          faits sourcés, puis des souvenirs du futur imaginés. Un projet de la Nuit de l’Info 2026.
        </p>
        <ul>
          {orderedWorks().map((e) => (
            <li key={e.id}>
              <Link href={`/visite/${e.id}`} tabIndex={-1}>
                {e.title} ({yearText(e)})
              </Link>
              {' : '}
              {e.summary}
            </li>
          ))}
        </ul>
        <p>
          <Link href="/visite" tabIndex={-1}>Visite accessible sans 3D</Link>, <Link href="/gardien" tabIndex={-1}>test humain ou IA</Link>, <Link href="/detecteur" tabIndex={-1}>détecteur de fake news</Link>,{' '}
          <Link href="/mcp" tabIndex={-1}>serveur MCP pour les IA</Link>, <a href="/llms.txt" tabIndex={-1}>llms.txt</a>.
        </p>
      </section>
    </>
  );
}
