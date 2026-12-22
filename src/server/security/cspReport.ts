/**
 * Reads a browser's CSP violation report (the legacy `report-uri` body `{ "csp-report": {…} }`, or a `report-to` batch
 * `[{ type: "csp-violation", body: {…} }]`) down to what is safe to keep: the violated directive's name, and nothing
 * else. URLs, samples and source files are dropped on purpose (they can carry a visitor's query string).
 */

export const MAX_REPORT_BYTES = 8 * 1024;

const DIRECTIVE = /^[a-z-]{3,40}$/;

const directiveOf = (body: unknown): string | null => {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const raw = b['effective-directive'] ?? b.effectiveDirective ?? b['violated-directive'] ?? b.violatedDirective;
  const name = typeof raw === 'string' ? raw.trim().split(/\s+/)[0]?.toLowerCase() : undefined;
  return name && DIRECTIVE.test(name) ? name : null;
};

/** The directive names found in a report body (at most 20), or an empty list for anything unreadable. */
export function violatedDirectives(payload: unknown): string[] {
  const items = Array.isArray(payload) ? payload : [payload];
  const names: string[] = [];
  for (const item of items.slice(0, 20)) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const name = directiveOf(o['csp-report']) ?? (o.type === 'csp-violation' ? directiveOf(o.body) : null);
    if (name) names.push(name);
  }
  return names;
}

const counts = new Map<string, number>();

/** Adds the names to this instance's tally and returns it (a bounded map: only well-formed directive names get in). */
export function tally(names: readonly string[]): Record<string, number> {
  for (const name of names) if (counts.has(name) || counts.size < 40) counts.set(name, (counts.get(name) ?? 0) + 1);
  return Object.fromEntries(counts);
}

/** Tests only. */
export function resetTally(): void {
  counts.clear();
}
