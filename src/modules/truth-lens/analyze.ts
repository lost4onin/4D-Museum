import { LLMUnavailable, type ChatJSON } from '@/lib/llm';
import { combine } from './combine';
import type { AnalysisResult } from './contract';
import { judge, type Judgement } from './judge';
import { runRules } from './rules';

const CACHE_SIZE = 200;
const cache = new Map<string, AnalysisResult>();

/** Clears the in-memory cache (tests). */
export function clearCache() {
  cache.clear();
}

/**
 * Analyses a text: the six rules always run; the LLM judge refines them when `chat` is given and answers. Without it,
 * the result is rules-only (`llmUsed: false`). Identical texts are served from a small cache to spare the LLM quota.
 */
export async function analyzeText(text: string, chat: ChatJSON | null): Promise<AnalysisResult> {
  const key = text.trim();
  const hit = cache.get(key);
  if (hit) return hit;

  const rules = runRules(key);
  let judgement: Judgement | null = null;
  if (chat) {
    try {
      judgement = await judge(key, chat);
    } catch (err) {
      if (!(err instanceof LLMUnavailable)) throw err;
    }
  }
  const result = combine(key, rules, judgement);
  if (judgement) {
    if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value as string);
    cache.set(key, result);
  }
  return result;
}
