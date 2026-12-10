import { LLMUnavailable, type ChatJSON } from '@/lib/llm';
import { combine } from './combine';
import type { AnalysisResult } from './contract';
import { judge, type Judgement } from './judge';
import { runRules } from './rules';

const CACHE_SIZE = 200;
const cache = new Map<string, AnalysisResult>();
/** The site's example texts: once the LLM has judged one, it stays for the life of the instance. */
const pinned = new Map<string, AnalysisResult>();

/** Clears the in-memory caches (tests). */
export function clearCache() {
  cache.clear();
  pinned.clear();
}

export interface AnalyzeOptions {
  /** Keep this result out of the FIFO eviction (the site's examples). */
  pin?: boolean;
}

/**
 * Analyses a text: the six rules always run; the LLM judge refines them when `chat` is given and answers. Without it,
 * the result is rules-only (`llmUsed: false`). Identical texts are served from a small cache to spare the LLM quota;
 * only LLM-backed results are cached, so a passing outage never sticks. Offsets refer to `analysedText`.
 */
export async function analyzeText(text: string, chat: ChatJSON | null, options: AnalyzeOptions = {}): Promise<AnalysisResult> {
  const key = text.trim();
  const hit = pinned.get(key) ?? cache.get(key);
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
  if (judgement && options.pin) {
    pinned.set(key, result);
  } else if (judgement) {
    if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value as string);
    cache.set(key, result);
  }
  return result;
}
