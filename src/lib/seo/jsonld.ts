import type { Exhibit } from '@/content/types';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { orderedWorks, workUrl, yearText } from './catalogue';
import { HOME_DESCRIPTION } from './pages';

type Json = Record<string, unknown>;

const CTX = 'https://schema.org';

export function websiteLd(base: string = SITE_URL): Json {
  return {
    '@context': CTX,
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    name: SITE_NAME,
    url: base,
    description: HOME_DESCRIPTION,
    inLanguage: 'fr-FR',
  };
}

export function museumLd(base: string = SITE_URL): Json {
  return {
    '@context': CTX,
    '@type': 'Museum',
    '@id': `${base}/#museum`,
    name: SITE_NAME,
    alternateName: 'Musée des Réussites de l’Humanité',
    url: base,
    description: HOME_DESCRIPTION,
    inLanguage: 'fr-FR',
    isAccessibleForFree: true,
    image: `${base}/opengraph-image.png`,
    isPartOf: { '@id': `${base}/#website` },
  };
}

export function itemListLd(list: readonly Exhibit[], base: string = SITE_URL): Json {
  const works = orderedWorks(list);
  return {
    '@context': CTX,
    '@type': 'ItemList',
    name: `Les ${works.length} œuvres du ${SITE_NAME}`,
    numberOfItems: works.length,
    itemListOrder: 'https://schema.org/ItemListOrderAscending',
    itemListElement: works.map((e, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: workUrl(e.id, base),
      name: `${e.title} (${yearText(e)})`,
    })),
  };
}

export function breadcrumbLd(e: Pick<Exhibit, 'id' | 'title'>, base: string = SITE_URL): Json {
  return {
    '@context': CTX,
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: SITE_NAME, item: base },
      { '@type': 'ListItem', position: 2, name: 'Visite accessible', item: `${base}/visite` },
      { '@type': 'ListItem', position: 3, name: e.title, item: workUrl(e.id, base) },
    ],
  };
}

/** Serialises JSON-LD for a `<script>`: `<` is escaped so no text can close the tag. */
export function jsonLdString(data: Json): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
