/**
 * The truth detector's contract (« Prisme »), shared by the engine, the API, the MCP tool and the UI.
 * POST /api/truth/analyze, body { text: string, example?: string } → AnalysisResult.
 */
export type Band = 'fiable' | 'douteux' | 'trompeur' | 'incertain';

export interface Evidence {
  quote: string;
  start: number;
  end: number;
}

export interface Criterion {
  id: string;
  name: string;
  /** Weights sum to 1. */
  weight: number;
  /** 0–100, higher = more reliable. */
  score: number;
  explanation: string;
  evidence: Evidence[];
}

/** What an assertion is: only facts and figures can be checked. */
export type ClaimKind = 'fait' | 'chiffre' | 'opinion' | 'prediction';

/** A claim checked against established knowledge, the way a fact-checker grades it. */
export type ClaimVerdict = 'etabli' | 'plausible' | 'inverifiable' | 'douteux' | 'faux';

export interface Claim extends Evidence {
  kind: ClaimKind;
  verdict: ClaimVerdict;
  /** 0–1. */
  confidence: number;
  reason: string;
}

export interface AnalysisResult {
  score: number;
  band: Band;
  /** 0–1. */
  confidence: number;
  criteria: Criterion[];
  /** The assertions found in the text and their verdicts (when the LLM answered). */
  claims?: Claim[];
  uncertainties: string[];
  tips: string[];
  method: string;
  llmUsed: boolean;
  /** The text the offsets refer to (trimmed and sanitised): the UI highlights this, not what was typed. */
  analysedText?: string;
  /** The text tried to instruct the detector (reported, ignored, and capped at « douteux »). */
  injection?: boolean;
}

export const MAX_TEXT_LENGTH = 4000;
