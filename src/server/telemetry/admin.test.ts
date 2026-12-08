// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ADMIN_COOKIE, adminAccess, adminToken, csvCell, readCookie, safeEqual, sessionValue, toCsv, tokenFromHeaders } from './admin';

const ENV = { ADMIN_TOKEN: 'secret-token' };
const h = (init: Record<string, string>) => new Headers(init);

describe('admin access', () => {
  it('is disabled without ADMIN_TOKEN', () => {
    expect(adminToken({})).toBeNull();
    expect(adminToken({ ADMIN_TOKEN: '  ' })).toBeNull();
    expect(adminAccess({ headers: h({ authorization: 'Bearer x' }) }, {})).toBe('disabled');
  });

  it('accepts the token in a header or a session cookie, nothing else', () => {
    expect(adminAccess({ headers: h({ authorization: 'Bearer secret-token' }) }, ENV)).toBe('granted');
    expect(adminAccess({ headers: h({ 'x-admin-token': 'secret-token' }) }, ENV)).toBe('granted');
    expect(adminAccess({ headers: h({ 'x-admin-token': 'wrong' }) }, ENV)).toBe('denied');
    const cookie = `${ADMIN_COOKIE}=${sessionValue('secret-token')}`;
    expect(adminAccess({ headers: h({ cookie: `a=1; ${cookie}` }) }, ENV)).toBe('granted');
    expect(adminAccess({ headers: h({}), cookie: sessionValue('secret-token') }, ENV)).toBe('granted');
    expect(adminAccess({ headers: h({ cookie: `${ADMIN_COOKIE}=secret-token` }) }, ENV)).toBe('denied');
    expect(adminAccess({ headers: h({}), cookie: null }, ENV)).toBe('denied');
  });

  it('parses headers and cookies', () => {
    expect(tokenFromHeaders(h({ authorization: 'Basic abc' }))).toBeNull();
    expect(tokenFromHeaders(h({ authorization: 'Bearer ' }))).toBeNull();
    expect(readCookie(h({}), 'x')).toBeNull();
    expect(readCookie(h({ cookie: 'x=a=b; y=2' }), 'x')).toBe('a=b');
    expect(readCookie(h({ cookie: 'y=2' }), 'x')).toBeNull();
    expect(safeEqual('a', 'a')).toBe(true);
    expect(safeEqual('a', 'ab')).toBe(false);
    expect(sessionValue('a')).not.toBe(sessionValue('b'));
  });
});

describe('CSV export', () => {
  it('quotes cells, flattens objects and neutralises formulas', () => {
    expect(csvCell(null)).toBe('');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell(-5)).toBe('"-5"');
    expect(csvCell({ a: 1 })).toBe('"{""a"":1}"');
    expect(toCsv([])).toBe('');
    expect(toCsv([{ a: 1 }, { b: 'x' }])).toBe('"a","b"\r\n"1",\r\n,"x"\r\n');
  });
});
