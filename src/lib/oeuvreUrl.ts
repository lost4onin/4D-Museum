/**
 * The address that reproduces where the visitor is: `?oeuvre=<id>` while a cartel is open (the scroll position `p` is
 * dropped, the work's own link takes over), and without it once the cartel closes. Other parameters are kept.
 */
export function oeuvreUrl(href: string, id: string | null): string {
  const url = new URL(href);
  if (id) {
    url.searchParams.set('oeuvre', id);
    url.searchParams.delete('p');
  } else {
    url.searchParams.delete('oeuvre');
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
