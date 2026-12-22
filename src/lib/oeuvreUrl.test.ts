import { describe, expect, it } from 'vitest';
import { oeuvreUrl } from './oeuvreUrl';

describe('oeuvreUrl', () => {
  it('records the open work and drops the scroll position', () => {
    expect(oeuvreUrl('https://x.test/?p=0.3', '2039-fusion')).toBe('/?oeuvre=2039-fusion');
  });
  it('keeps other parameters and replaces a previous work', () => {
    expect(oeuvreUrl('https://x.test/?reve=1&oeuvre=a', 'b')).toBe('/?reve=1&oeuvre=b');
  });
  it('clears the work when the cartel closes', () => {
    expect(oeuvreUrl('https://x.test/?oeuvre=a', null)).toBe('/');
    expect(oeuvreUrl('https://x.test/?reve=1&oeuvre=a#x', null)).toBe('/?reve=1#x');
  });
});
