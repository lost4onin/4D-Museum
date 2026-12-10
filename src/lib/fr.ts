const NBSP = '\u00a0';

/**
 * French typography: a no-break space before ; : ! ? and » and after «, so a mark never starts a line
 * and a quote never wraps alone. Existing no-break spaces are left as they are.
 */
export function fr(text: string): string {
  return text.replaceAll(/ (?=[;:!?»])/g, NBSP).replaceAll('« ', `«${NBSP}`);
}
