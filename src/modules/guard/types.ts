/** Shared shapes of the guard, "To IA or not to BE" (Deliwrapp challenge). */

/** Where a game is played: the museum's page (default) or an AI client over MCP, which has no browser to measure. */
export type GuardChannel = 'mcp';

/** What the browser measured while the visitor wrote one answer. */
export interface BehaviourSignals {
  /** Milliseconds from the question appearing to the answer being sent. */
  ms: number;
  /** Printable keys pressed. */
  keystrokes: number;
  /** Whether a paste event happened. */
  pasted: boolean;
  /** Backspace and Delete presses. */
  edits: number;
  /** Final answer length in characters. */
  length: number;
}

export type TacticId =
  | 'three-words'
  | 'here-now'
  | 'fast'
  | 'absurd'
  | 'trap'
  | 'callback'
  | 'sensory'
  | 'memory'
  | 'opinion'
  | 'object';

export interface Turn {
  role: 'guard' | 'visitor';
  text: string;
  /** Visitor turns: what the browser measured. Missing when no browser was involved. */
  signals?: BehaviourSignals;
  /** Guard turns: the tactic behind the question asked. */
  tactic?: TacticId;
}

/** Which way a clue points: towards a human, or towards a machine. */
export type Side = 'human' | 'machine';

/** One detected signal in one answer. */
export interface Hit {
  id: string;
  side: Side;
  weight: number;
  label: string;
}

export interface Clue {
  side: Side;
  text: string;
}

export type VerdictKind = 'human' | 'machine' | 'unknown';

export interface Verdict {
  kind: VerdictKind;
  /** How sure the guard is of this verdict, 0–100. */
  confidence: number;
  /** Final machine suspicion, 0–100 (signals mixed with the LLM judge). */
  score: number;
  signalScore: number;
  llmScore: number | null;
  closing: string;
  clues: Clue[];
  uncertain: string;
  answers: number;
}

export type GuardMode = 'llm' | 'fallback';

export interface GuardResponse {
  reply: string;
  /** The answer as the server kept it (sanitised): the browser stores this text, the next digest covers it. */
  answer?: string;
  /** Signed state for the next answer; absent once the game is over. */
  token?: string;
  /** Visitor answers so far. */
  answers: number;
  done: boolean;
  mode: GuardMode;
  /** The tactic behind the question in `reply`, when the game goes on. */
  tactic?: TacticId;
  verdict?: Verdict;
  /** Signed proof of the verdict, handed out once when the game ends; the guestbook checks it. */
  passToken?: string;
}
