/**
 * The lie detector's contract, shared by the A2TS session (which owns everything else in this folder) and the museum
 * UI. POST /api/truth/analyze, body { text: string } → AnalysisResult.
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

export interface AnalysisResult {
  score: number;
  band: Band;
  /** 0–1. */
  confidence: number;
  criteria: Criterion[];
  uncertainties: string[];
  tips: string[];
  method: string;
  llmUsed: boolean;
}

export const MAX_TEXT_LENGTH = 4000;
