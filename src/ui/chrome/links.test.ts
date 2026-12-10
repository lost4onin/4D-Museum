import { describe, expect, it } from 'vitest';
import { isCurrent, NAV_LINKS } from './links';

describe('isCurrent', () => {
  it('matches a page and its children', () => {
    expect(isCurrent('/visite', '/visite')).toBe(true);
    expect(isCurrent('/visite/2019-trou-noir', '/visite')).toBe(true);
    expect(isCurrent('/visite-x', '/visite')).toBe(false);
  });

  it('only matches the 3D museum on the root', () => {
    expect(isCurrent('/', '/')).toBe(true);
    expect(isCurrent('/gardien', '/')).toBe(false);
  });

  it('has no current page without a path', () => {
    expect(isCurrent(null, '/')).toBe(false);
  });

  it('lists five entries', () => {
    expect(NAV_LINKS.map((l) => l.label)).toEqual(['Musée 3D', 'Visite accessible', 'Le Gardien', 'Détecteur', 'Pour les IA']);
  });
});
