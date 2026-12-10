import { describe, expect, it } from 'vitest';
import { fr } from './fr';

describe('fr', () => {
  it('binds ; : ! ? to the word before them', () => {
    expect(fr('Vraiment ? Oui ! Bien ; voici : tout')).toBe('Vraiment\u00a0? Oui\u00a0! Bien\u00a0; voici\u00a0: tout');
  });

  it('keeps the inside of « » together with its quotes', () => {
    expect(fr('Il dit « bonjour » puis part')).toBe('Il dit «\u00a0bonjour\u00a0» puis part');
  });

  it('leaves other text and times alone', () => {
    expect(fr('Rien à changer, ici.')).toBe('Rien à changer, ici.');
    expect(fr('12:30')).toBe('12:30');
  });
});
