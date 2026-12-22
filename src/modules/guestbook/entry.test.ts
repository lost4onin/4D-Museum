import { describe, expect, it } from 'vitest';
import { checkEntry, describeEntry, isGuestbookVerdict, MESSAGE_MAX, NAME_MAX } from './entry';

describe('checkEntry', () => {
  it('accepts a plain name and message and cleans them', () => {
    const r = checkEntry({ name: '  Ada\u200b   Lovelace ', message: 'Merci pour la visite.\n\n\n\nÀ bientôt !' });
    expect(r).toEqual({ ok: true, value: { name: 'Ada Lovelace', message: 'Merci pour la visite.\n\nÀ bientôt !' } });
  });

  it('keeps sentences that merely contain dots', () => {
    expect(checkEntry({ name: 'Zoé', message: 'Belle expo.Merci. J’ai adoré la 2012-crispr, vers 14.30 h.' }).ok).toBe(true);
  });

  it('refuses an empty or too long name, a missing or too long message', () => {
    expect(checkEntry({ name: '   ', message: 'Bonjour' })).toMatchObject({ ok: false, problem: 'name' });
    expect(checkEntry({ name: 'x'.repeat(NAME_MAX + 1), message: 'Bonjour' })).toMatchObject({ ok: false, problem: 'name' });
    expect(checkEntry({ name: 'Ada', message: 'a' })).toMatchObject({ ok: false, problem: 'message' });
    expect(checkEntry({ name: 'Ada', message: 'a'.repeat(MESSAGE_MAX + 1) })).toMatchObject({ ok: false, problem: 'message' });
    expect(checkEntry({ name: 12, message: null })).toMatchObject({ ok: false });
  });

  it('counts code points, not UTF-16 units', () => {
    expect(checkEntry({ name: '😀'.repeat(NAME_MAX), message: 'ok bien' }).ok).toBe(true);
  });

  it.each([
    'Voir https://exemple.fr/x',
    'www.exemple.com',
    'écrivez-moi à ada@exemple.org',
    'mon site : pirate.xyz',
    'ｈｔｔｐ：／／evil.example',
    'javascript:alert(1)',
    'ma page pirate . com',
  ])('refuses a link: %s', (text) => {
    expect(checkEntry({ name: 'Ada', message: text })).toMatchObject({ ok: false, problem: 'link' });
    expect(checkEntry({ name: text, message: 'Bonjour' })).toMatchObject({ ok: false });
  });

  it.each([
    'evil[.]com',
    'evil(.)com',
    'evil [dot] com',
    'evil。com',
    'evil．com',
    'tinyurl dot com',
    'tinyurl point com',
    'goo.gl/xx',
    '192.168.0.1/x',
    ['2001', 'db8', '', '1'].join(':'),
    ['fe80', '1'].join('::'),
    [1, 2, 3, 4, 5, 6, 7, 8].join(':'),
    'ma page pirate. com',
    'evіl.com',
    'еvil.cоm',
    'visitez exemple（.）fr',
    'mon.site[.]ru',
    'abc。zzzz',
  ])('refuses an obfuscated link: %s', (text) => {
    expect(checkEntry({ name: 'Ada', message: text })).toMatchObject({ ok: false, problem: 'link' });
  });

  it.each([
    'Il était 10:30:45 quand nous sommes partis.',
    'Rendez-vous le 12.03.2026, pile à 14.30.',
    'Pi vaut environ 3.14 et la version 2.0 est sortie.',
    'Un point de vue rare. Merci pour ce point de départ !',
    'Je suis venu. De retour demain. Me voilà ravi.',
    'Prix : 4,5 euros, soit 1.5 fois plus.',
    'Merveilleux musée。 Vraiment',
    'Ça me touche, un point c’est tout.',
    'Très bien. Net et précis.',
    'Il est 18 h. Org. générale ensuite.',
    'Au point com mun, on se retrouve.',
  ])('keeps an ordinary sentence: %s', (text) => {
    expect(checkEntry({ name: 'Ada', message: text }).ok).toBe(true);
  });

  it.each(['<script>alert(1)</script>', 'un <b>gras</b>', '&lt;b&gt;', '[clic](x)', '![i](y)'])('refuses markup: %s', (text) => {
    expect(checkEntry({ name: 'Ada', message: text })).toMatchObject({ ok: false, problem: 'markup' });
  });
});

describe('labels', () => {
  it('knows its verdicts', () => {
    expect(isGuestbookVerdict('machine')).toBe(true);
    expect(isGuestbookVerdict('robot')).toBe(false);
  });

  it('describes a signature for screen readers', () => {
    const text = describeEntry({ name: 'Ada', createdAt: Date.UTC(2026, 11, 3, 12), verdict: 'human', origin: 'mcp' });
    expect(text).toBe('Signé par Ada le 3 décembre 2026 : Humain certifié, IA via MCP.');
  });
});
