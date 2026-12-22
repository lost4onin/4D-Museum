// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { resetTally, tally, violatedDirectives } from './cspReport';

beforeEach(resetTally);

describe('violatedDirectives', () => {
  it('reads the legacy report-uri body and the report-to batch, keeping only directive names', () => {
    expect(violatedDirectives({ 'csp-report': { 'violated-directive': 'script-src-elem', 'blocked-uri': 'https://x.test/?q=secret' } })).toEqual(['script-src-elem']);
    expect(violatedDirectives({ 'csp-report': { 'effective-directive': 'img-src', 'violated-directive': 'default-src' } })).toEqual(['img-src']);
    expect(violatedDirectives([{ type: 'csp-violation', body: { effectiveDirective: 'style-src', blockedURL: 'inline' } }, { type: 'network-error', body: {} }])).toEqual(['style-src']);
  });

  it('ignores anything else, and caps a batch', () => {
    expect(violatedDirectives(null)).toEqual([]);
    expect(violatedDirectives('x')).toEqual([]);
    expect(violatedDirectives({ 'csp-report': { 'violated-directive': '<script>alert(1)</script>' } })).toEqual([]);
    expect(violatedDirectives(Array.from({ length: 50 }, () => ({ type: 'csp-violation', body: { effectiveDirective: 'img-src' } })))).toHaveLength(20);
  });
});

describe('tally', () => {
  it('counts per directive, in a bounded map', () => {
    expect(tally(['img-src', 'img-src', 'style-src'])).toEqual({ 'img-src': 2, 'style-src': 1 });
    for (let i = 0; i < 100; i++) tally([`dir-${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`]);
    expect(Object.keys(tally([])).length).toBeLessThanOrEqual(40);
  });
});
