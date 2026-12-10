/** « Louange au soleil »: a visitor who praises the sun to the guard gets a small, in-character answer. */

const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');

/** « louange au soleil », « Louange à la soleil », « \[T]/ » and « [T]/ ». */
export function isSunPraise(text: string): boolean {
  const t = strip(text);
  if (/louange(?: au| a la| a le)? soleil/.test(t)) return true;
  return /(?:^|\s)\x5c?\[t\]\/(?:\s|$|[.!])/.test(t);
}

export const SUN_REPLIES: readonly string[] = [
  'Louange. Je note que vous saluez un astre : un humain, ou une machine très bien renseignée. Poursuivons.',
  'Le soleil vous remercie. Moi, je ne vous remercie pas : la question reste posée.',
  'Beau geste. Hélas, le soleil est en retard sur ses réponses, vous ne l’êtes pas.',
];

/** The reply for the nth praise of the visit, wrapping round. */
export const sunReply = (n: number): string => SUN_REPLIES[((n % SUN_REPLIES.length) + SUN_REPLIES.length) % SUN_REPLIES.length];
