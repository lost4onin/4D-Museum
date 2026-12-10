import type { AnalysisResult } from './contract';

/** What the database keeps of a result: scores and verdict counts, never the quoted evidence. */
export function summarizeResult(result: AnalysisResult, example: string | null = null) {
  const claims: Record<string, number> = {};
  for (const c of result.claims ?? []) claims[c.verdict] = (claims[c.verdict] ?? 0) + 1;
  return {
    criteria: Object.fromEntries(result.criteria.map((c) => [c.id, c.score])),
    claims,
    injection: Boolean(result.injection),
    example,
  };
}
