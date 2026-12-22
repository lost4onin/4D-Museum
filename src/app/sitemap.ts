import type { MetadataRoute } from 'next';
import { orderedWorks } from '@/lib/seo/catalogue';
import { SITE_URL } from '@/lib/site';

const PAGES = ['/', '/visite', '/gardien', '/detecteur', '/mcp', '/livre-dor', '/confidentialite'] as const;

const PRIORITY: Record<string, number> = { '/': 1, '/confidentialite': 0.2 };

/** Every public page and each of the works' cartels. The `/admin` pages are left out on purpose. */
/** Last content change of the site, for `lastmod` (bump it when a page or a cartel changes). */
export const LAST_MODIFIED = '2026-12-22';

export function sitemapEntries(base: string = SITE_URL): MetadataRoute.Sitemap {
  return [
    ...PAGES.map((path) => ({
      url: path === '/' ? base : `${base}${path}`,
      lastModified: LAST_MODIFIED,
      changeFrequency: 'monthly' as const,
      priority: PRIORITY[path] ?? 0.8,
    })),
    ...orderedWorks().map((e) => ({ url: `${base}/visite/${e.id}`, lastModified: LAST_MODIFIED, changeFrequency: 'yearly' as const, priority: 0.6 })),
  ];
}

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries();
}
