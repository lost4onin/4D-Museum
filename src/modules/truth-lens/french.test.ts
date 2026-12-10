import { describe, expect, it } from 'vitest';
import { claimsLookup, frenchTypography, looksEnglish, NBSP, NNBSP } from './french';

describe('frenchTypography', () => {
  it('puts a narrow no-break space before ; : ! ? and %', () => {
    expect(frenchTypography('une telle cure; le reste')).toBe(`une telle cure${NNBSP}; le reste`);
    expect(frenchTypography('Méthode : simple')).toBe(`Méthode${NNBSP}: simple`);
    expect(frenchTypography('Vraiment? Oui!')).toBe(`Vraiment${NNBSP}? Oui${NNBSP}!`);
    expect(frenchTypography('hausse de 40 % et 30%')).toBe(`hausse de 40${NNBSP}% et 30${NNBSP}%`);
  });

  it('keeps a single space before a run of marks', () => {
    expect(frenchTypography('Partagez !!!')).toBe(`Partagez${NNBSP}!!!`);
    expect(frenchTypography('Quoi ?!')).toBe(`Quoi${NNBSP}?!`);
  });

  it('uses no-break spaces inside guillemets and curly apostrophes', () => {
    expect(frenchTypography('« tous »')).toBe(`«${NBSP}tous${NBSP}»`);
    expect(frenchTypography('«prouvé»')).toBe(`«${NBSP}prouvé${NBSP}»`);
    expect(frenchTypography("l'étude d'un expert")).toBe('l’étude d’un expert');
  });

  it('leaves URLs, times and already typeset text alone', () => {
    expect(frenchTypography('https://example.org/a?b=1')).toBe('https://example.org/a?b=1');
    expect(frenchTypography('à 10:30')).toBe('à 10:30');
    const done = `Déjà${NNBSP}: fait`;
    expect(frenchTypography(done)).toBe(done);
  });
});

describe('looksEnglish', () => {
  it('spots an English reason and lets French through', () => {
    expect(looksEnglish('There is no evidence that this claim is true.')).toBe(true);
    expect(looksEnglish('Aucune source citée ne permet de le vérifier.')).toBe(false);
    expect(looksEnglish('Selon la NASA, the telescope')).toBe(false);
    expect(looksEnglish('')).toBe(false);
  });
});

describe('claimsLookup', () => {
  it('catches phrasings that pretend to a search', () => {
    expect(claimsLookup('Aucune trace officielle de radiation de ce médecin.')).toBe(true);
    expect(claimsLookup('Absent des bases de données professionnelles.')).toBe(true);
    expect(claimsLookup('J’ai vérifié : rien.')).toBe(true);
    expect(claimsLookup('Aucune déclaration de refus n’est enregistrée.')).toBe(true);
    expect(claimsLookup('Ce refus n’a été enregistré nulle part')).toBe(true);
    expect(claimsLookup('No record of this event.')).toBe(true);
  });

  it('lets honest reasoning through', () => {
    expect(claimsLookup('Contredit par le consensus scientifique.')).toBe(false);
    expect(claimsLookup('Aucune source citée ne permet de le vérifier.')).toBe(false);
  });
});
