import { MAX_ANSWERS, pickOpening } from './questions';
import type { BehaviourSignals, GuardMode, GuardResponse, TacticId, Turn, Verdict } from './types';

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
  mode: GuardMode;
  fallbackAnnounced: boolean;
  verdict: Verdict | null;
}

export type SessionEvent =
  | { type: 'start' }
  | { type: 'answer'; text: string; signals: BehaviourSignals }
  | { type: 'reply'; response: GuardResponse }
  | { type: 'failed'; message: string }
  | { type: 'retry' }
  | { type: 'restart' };

export const initialSession: Session = {
  phase: 'intro',
  messages: [],
  pending: false,
  error: null,
  mode: 'llm',
  fallbackAnnounced: false,
  verdict: null,
};

/** A new opening each game: a random wording of the first question. */
const opening = (): Message => {
  const first = pickOpening();
  return { id: 0, role: 'guard', text: first.question, tactic: first.id };
};

export function answersOf(s: Session): number {
  return s.messages.filter((m) => m.role === 'visitor').length;
}

export function sessionReducer(s: Session, e: SessionEvent): Session {
  switch (e.type) {
    case 'start':
      return { ...initialSession, phase: 'chat', messages: [opening()] };
    case 'restart':
      return initialSession;
    case 'answer': {
      if (s.phase !== 'chat' || s.pending || answersOf(s) >= MAX_ANSWERS) return s;
      const text = e.text.trim();
      if (!text) return s;
      const msg: Message = { id: s.messages.length, role: 'visitor', text, signals: e.signals };
      return { ...s, messages: [...s.messages, msg], pending: true, error: null };
    }
    case 'retry':
      return s.phase === 'chat' && s.error ? { ...s, pending: true, error: null } : s;
    case 'reply': {
      if (!s.pending) return s;
      const r = e.response;
      const msg: Message = { id: s.messages.length, role: 'guard', text: r.reply, tactic: r.tactic };
      return {
        ...s,
        messages: [...s.messages, msg],
        pending: false,
        mode: r.mode,
        fallbackAnnounced: s.fallbackAnnounced || r.mode === 'fallback',
        phase: r.done && r.verdict ? 'verdict' : 'chat',
        verdict: r.verdict ?? null,
      };
    }
    case 'failed':
      return { ...s, pending: false, error: e.message };
  }
}

/** The body of POST /api/guard for the current conversation. */
export function requestBody(s: Session): { history: Turn[]; fallbackAnnounced: boolean } {
  return {
    history: s.messages.map(({ role, text, signals, tactic }) => ({ role, text, signals, tactic })),
    fallbackAnnounced: s.fallbackAnnounced,
  };
}
