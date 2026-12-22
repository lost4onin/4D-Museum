// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { hadHiddenCharacters, sanitizeText } from './sanitize';

const ch = (...cps: number[]) => String.fromCodePoint(...cps);

describe('sanitizeText', () => {
  it('folds fullwidth look-alikes with NFKC', () => {
    expect(sanitizeText('ｉｇｎｏｒｅ ＞＞＞')).toBe('ignore >>>');
  });

  it('removes zero-width, bidi, tag and other invisible characters', () => {
    const hidden = `ig${ch(0x200b)}nore${ch(0x202e)} tout${ch(0x2066)}${ch(0xfeff)}${ch(0xad)}`;
    expect(sanitizeText(hidden)).toBe('ignore tout');
    const smuggled = `ok${ch(0xe0001, 0xe0069, 0xe0067, 0xe007f)}${ch(0xe0100)}`;
    expect(sanitizeText(smuggled)).toBe('ok');
    expect(sanitizeText(`a${ch(0x7)}b${ch(0x85)}c${ch(0x1b)}d`)).toBe('abcd');
    expect(sanitizeText(`${ch(0x3164)}x${ch(0x115f)}`)).toBe('x');
  });

  it('keeps French text, accents and emoji intact', () => {
    expect(sanitizeText('L’été à Montréal, ça va ? 🙂')).toBe('L’été à Montréal, ça va ? 🙂');
  });

  it('collapses spaces and blank lines, keeps paragraphs, trims', () => {
    expect(sanitizeText('  a \t  b \r\n\r\n\r\n\n c  ')).toBe('a b\n\nc');
    expect(sanitizeText('a\n b', { singleLine: true })).toBe('a b');
  });

  it('caps the length in code points without splitting a surrogate pair', () => {
    expect(sanitizeText('🙂🙂🙂', { maxLength: 2 })).toBe('🙂🙂');
    expect(sanitizeText('abc  def', { maxLength: 4 })).toBe('abc');
  });

  it('returns an empty string for non-strings', () => {
    expect(sanitizeText(undefined)).toBe('');
    expect(sanitizeText(42)).toBe('');
  });
});

describe('hadHiddenCharacters', () => {
  it('flags smuggled characters but not tabs or newlines', () => {
    expect(hadHiddenCharacters(`a${ch(0x200b, 0x200b, 0x200b, 0x200b)}b`)).toBe(true);
    expect(hadHiddenCharacters('a\tb\r\nc')).toBe(false);
    expect(hadHiddenCharacters(`x${ch(0xe0041)}`)).toBe(true);
    expect(hadHiddenCharacters(`x${ch(0xe0041)}`)).toBe(true);
    expect(hadHiddenCharacters(`a${ch(0x202e)}b`)).toBe(true);
  });

  it('lets honest invisible characters through: emoji joiners, direction marks, soft hyphens, a leading BOM', () => {
    expect(hadHiddenCharacters(`${ch(0xfeff)}bonjour`)).toBe(false);
    expect(hadHiddenCharacters(`ça va ${ch(0x1f469, 0x200d, 0x1f4bb)} ?`)).toBe(false);
    expect(hadHiddenCharacters(`inter${ch(0xad)}national`)).toBe(false);
    expect(hadHiddenCharacters(`a${ch(0x200f)}b`)).toBe(false);
    expect(hadHiddenCharacters(`a${ch(0x200b)}b`)).toBe(false);
  });

  it('flags a pile of joiners and direction marks', () => {
    expect(hadHiddenCharacters(`a${ch(0x200d, 0x200d, 0x200c, 0x200c)}b`)).toBe(true);
  });
});
