import type { Metadata } from 'next';
import { EXHIBITS } from '@/content/exhibits';
import type { Exhibit } from '@/content/types';
import { SITE_NAME } from '@/lib/site';
import { yearText } from './catalogue';

/** The museum's range, as the site announces it (« 2006 → 2046 »), whatever the first and last works' own years. */
const FIRST = 2006;
const LAST = 2046;

/** The line every page title ends with (set once as the layout's title template). */
export const TITLE_TEMPLATE = `%s | ${SITE_NAME}`;

export const HOME_TITLE = `${SITE_NAME} : musée virtuel 3D, la frise des grandes découvertes ${FIRST}–${LAST}`;
export const HOME_DESCRIPTION = `Visitez gratuitement un musée virtuel en 3D : ${EXHIBITS.length} œuvres, des grandes découvertes de ${FIRST} aux souvenirs du futur de ${LAST}. Un détecteur de fake news, un test humain ou IA et un serveur MCP en démonstration. Projet de la Nuit de l’Info 2026.`;

export type PagePath = '/visite' | '/gardien' | '/detecteur' | '/mcp' | '/livre-dor' | '/confidentialite';

/** Title (without the site name: the layout's template adds it) and description of each fixed page, aimed at what people search. */
export const PAGES: Record<PagePath, { title: string; description: string }> = {
  '/visite': {
    title: `Visite accessible : la frise des grandes découvertes ${FIRST}–${LAST}`,
    description: `Le musée virtuel sans 3D : les ${EXHIBITS.length} œuvres de la frise des grandes découvertes de ${FIRST} à ${LAST}, dans l’ordre du temps, lisibles au clavier et au lecteur d’écran.`,
  },
  '/gardien': {
    title: 'Test humain ou IA : le Gardien du musée',
    description: 'Êtes-vous humain ou IA ? Le Gardien du musée vous pose 5 à 8 questions et rend un verdict expliqué. Un jeu, sans compte, pour la Nuit de l’Info 2026.',
  },
  '/detecteur': {
    title: 'Détecteur de fake news : vérifier une information',
    description: 'Info ou intox ? Collez un texte et obtenez un score de fiabilité de 0 à 100, critère par critère, avec les passages cités et des conseils pour vérifier une information.',
  },
  '/mcp': {
    title: 'Serveur MCP d’exemple : brancher une IA au musée',
    description: 'Un exemple de serveur MCP (Model Context Protocol) en ligne, sans compte : une URL, une commande ou un clic pour Claude, ChatGPT, Cursor, VS Code, Codex et Gemini CLI.',
  },
  '/livre-dor': {
    title: 'Livre d’or : les signatures des visiteurs du musée',
    description: 'Le livre d’or du Musée 2046 : les mots laissés par les visiteurs, humains ou IA, chacun avec le verdict de son pass. Signez-le depuis la page ou à la fin de la visite.',
  },
  '/confidentialite': {
    title: 'Confidentialité : ce que le musée conserve',
    description: 'Ce que le Musée 2046 conserve de votre visite, pourquoi, combien de temps, qui le traite, et comment refuser ou tout effacer.',
  },
};

/** The site's default share card (the file behind `src/app/opengraph-image.png`); a page's own `openGraph` would otherwise drop it. */
export const SHARE_IMAGE = { url: '/opengraph-image.png', width: 1200, height: 630, alt: 'Le musée des réussites de l’Humanité, de 2006 à 2046 : Musée 2046, Nuit de l’Info 2026' };

/** Metadata shared by every indexable page: canonical, language alternates and social cards. */
export function pageMetadata(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path, languages: { 'fr-FR': path, 'x-default': path }, types: { 'text/markdown': '/llms.txt' } },
    openGraph: { type: 'website', siteName: SITE_NAME, locale: 'fr_FR', url: path, title, description, images: [SHARE_IMAGE] },
    twitter: { card: 'summary_large_image', title, description, images: [SHARE_IMAGE.url] },
  };
}

export function fixedPageMetadata(path: PagePath): Metadata {
  const { title, description } = PAGES[path];
  return pageMetadata(path, title, description);
}

/** `Le smartphone tactile (2007)`: the title of one work's page. */
export function workTitle(e: Pick<Exhibit, 'title' | 'year' | 'yearLabel'>): string {
  return `${e.title} (${yearText(e)})`;
}

export function workMetadata(e: Exhibit): Metadata {
  const description = e.future
    ? `${e.summary} Un souvenir du futur imaginé pour ${e.year} : le cartel complet, le lieu, les personnes et les sources.`
    : `${e.summary} Le cartel complet : l’histoire, le lieu, les personnes, pourquoi ça compte pour ${LAST} et les sources.`;
  return pageMetadata(`/visite/${e.id}`, workTitle(e), description);
}

export const NOINDEX: Metadata = { robots: { index: false, follow: false } };
