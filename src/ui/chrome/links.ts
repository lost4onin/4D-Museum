export type NavLink = { href: string; label: string };

/** The same five entries on every standalone page. */
export const NAV_LINKS: readonly NavLink[] = [
  { href: '/', label: 'Musée 3D' },
  { href: '/visite', label: 'Visite accessible' },
  { href: '/gardien', label: 'Le Gardien' },
  { href: '/detecteur', label: 'Détecteur' },
  { href: '/mcp', label: 'Pour les IA' },
];

export const REPO_URL = 'https://github.com/lost4onin/4D-Museum';

/** Is this entry the page being shown? « /visite » also covers its cartel pages. */
export function isCurrent(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}
