import { MAX_ANSWERS } from './questions';
import type { BehaviourSignals, GuardMode, GuardResponse, TacticId, Verdict } from './types';

/** The guard dialog's state on the client: intro → chat → verdict. */

export interface Message {
  id: number;
  role: 'guard' | 'visitor';
  text: string;
  signals?: BehaviourSignals;
  tactic?: TacticId;
}

export interface Session {
  phase: 'intro' | 'chat' | 'verdict';
  messages: Message[];
  pending: boolean;
  error: string | null;
  /** The error cannot be retried (expired or refused token, transcript mismatch): only a new game helps. */
  restartNeeded: boolean;
  mode: GuardMode;
  fallbackAnnounced: boolean;
  verdict: Verdict | null;
  /** The server's signed state for the next answer. */
  token: string | null;
}

export type SessionEvent =
  | { type: 'start' }
  | { type: 'answer'; text: string; signals: BehaviourSignals }
  | { type: 'reply'; response: GuardResponse }
  | { type: 'failed'; message: string; restart?: boolean }
  | { type: 'retry' }
  | { type: 'restart' };

export const initialSession: Session = {
  phase: 'intro',
  messages: [],
  pending: false,
  error: null,
  restartNeeded: false,
  mode: 'llm',
  fallbackAnnounced: false,
  verdict: null,
  token: null,
};

export function answersOf(s: Session): number {
  return s.messages.filter((m) => m.role === 'visitor').length;
}

export function sessionReducer(s: Session, e: SessionEvent): Session {
  switch (e.type) {
    case 'start':
      // The server draws and signs the first question.
      return { ...initialSession, phase: 'chat', pending: true };
    case 'restart':
      return initialSession;
    case 'answer': {
      if (s.phase !== 'chat' || s.pending || !s.token || answersOf(s) >= MAX_ANSWERS) return s;
      const text = e.text.trim();
      if (!text) return s;
      const msg: Message = { id: s.messages.length, role: 'visitor', text, signals: e.signals };
      return { ...s, messages: [...s.messages, msg], pending: true, error: null, restartNeeded: false };
    }
    case 'retry':
      return s.phase === 'chat' && s.error && !s.restartNeeded ? { ...s, pending: true, error: null } : s;
    case 'reply': {
      if (!s.pending) return s;
      const r = e.response;
      // The visitor's answer as the server kept it: the next request must send back exactly this text.
      const messages = s.messages.map((m, i) =>
        i === s.messages.length - 1 && m.role === 'visitor' && typeof r.answer === 'string' ? { ...m, text: r.answer } : m,
      );
      const msg: Message = { id: messages.length, role: 'guard', text: r.reply, tactic: r.tactic };
      return {
        ...s,
        messages: [...messages, msg],
        pending: false,
        mode: r.mode,
        fallbackAnnounced: s.fallbackAnnounced || r.mode === 'fallback',
        phase: r.done && r.verdict ? 'verdict' : 'chat',
        verdict: r.verdict ?? null,
        token: r.token ?? null,
      };
    }
    case 'failed':
      return { ...s, pending: false, error: e.message, restartNeeded: e.restart === true };
  }
}

export interface WireTurn {
  role: 'guard' | 'visitor';
  text: string;
  signals?: BehaviourSignals;
}

export type RequestBody =
  | { start: true }
  | { token: string; history: WireTurn[]; answer: { text: string; signals?: BehaviourSignals } };

const wire = ({ role, text, signals }: Message): WireTurn => (signals ? { role, text, signals } : { role, text });

/**
 * The body of POST /api/guard: `{start:true}` before the first question; then the last token, the transcript it
 * covers (as the server sent it) and the new answer with its measurements.
 */
export function requestBody(s: Session): RequestBody {
  const last = s.messages.at(-1);
  if (!s.token || !last || last.role !== 'visitor') return { start: true };
  return {
    token: s.token,
    history: s.messages.slice(0, -1).map(wire),
    answer: last.signals ? { text: last.text, signals: last.signals } : { text: last.text },
  };
}
