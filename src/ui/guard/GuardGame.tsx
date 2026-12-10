'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { finishTracking, pastedTag, startTracking, trackInput, trackPaste, type KeyTracker } from '@/modules/guard/keystrokes';
import { createPass, type VisitorPass } from '@/modules/guard/pass';
import { MAX_ANSWERS } from '@/modules/guard/questions';
import { answersOf, initialSession, requestBody, sessionReducer, type Message, type Session } from '@/modules/guard/session';
import type { GuardResponse, Verdict } from '@/modules/guard/types';
import { VERDICT_LABEL } from '@/modules/guard/verdict';
import { Icon } from '../icons';
import { PassCard, VerdictLozenge } from './VisitorPass';

export type GuardGameProps = Readonly<{
  titleId: string;
  /** "Quitter" at any time, or Esc. */
  onQuit: () => void;
  /** "Passer" on the intro screen. Omit it for a single exit (the hall dialog: « Plus tard »). */
  onSkip?: () => void;
  /** Label of the exit button in the header. */
  quitLabel?: string;
  /** Called once, as soon as the verdict is known. */
  onPass: (pass: VisitorPass) => void;
  /** "Entrer avec mon pass". */
  onEnter: () => void;
  /** Start straight on the first question (rematch from the pass). */
  autoStart?: boolean;
  /** Line under the intro buttons. */
  introNote?: string;
}>;

/** POST /api/guard; any failure becomes a short, in-character error. */
async function askGuard(session: Session, signal: AbortSignal): Promise<GuardResponse> {
  const res = await fetch('/api/guard', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody(session)),
    signal,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? 'Le Gardien n’a pas entendu.');
  }
  return (await res.json()) as GuardResponse;
}

function GuardHeader({ titleId, session, onQuit, quitLabel }: Readonly<{ titleId: string; session: Session; onQuit: () => void; quitLabel: string }>) {
  const answers = answersOf(session);
  const turn = Math.min(MAX_ANSWERS, answers + (session.phase === 'chat' ? 1 : 0));
  return (
    <header className="guard__header">
      <span className="guard__niche" aria-hidden="true">
        <Icon name="shield" size={24} />
      </span>
      <div className="guard__heading">
        <h2 id={titleId} className="guard__title">
          Le Gardien
        </h2>
        <span className="guard__subtitle">CONTRÔLE D’ENTRÉE 2046</span>
      </div>
      {session.phase !== 'intro' && (
        <div className="guard__turns">
          <span className="guard__turn-label">
            {session.phase === 'verdict' ? (
              <>
                TERMINÉ / <strong>{answers} RÉPONSE{answers > 1 ? 'S' : ''}</strong>
              </>
            ) : (
              <>
                TOUR <strong>{turn} / {MAX_ANSWERS}</strong>
              </>
            )}
          </span>
          <span className="guard__segments" aria-hidden="true">
            {Array.from({ length: MAX_ANSWERS }, (_, i) => (
              <span key={i} className={i < answers ? 'guard__segment guard__segment--on' : 'guard__segment'} />
            ))}
          </span>
        </div>
      )}
      <button type="button" className="guard__quit" onClick={onQuit}>
        <Icon name="exit" size={18} />
        {quitLabel}
      </button>
    </header>
  );
}

function Intro({ onStart, onSkip, note }: Readonly<{ onStart: () => void; onSkip?: () => void; note?: string }>) {
  return (
    <div className="guard__intro">
      <div className="guard__bubble guard__bubble--guard">
        Halte. En 2046, la moitié des visiteurs sont des machines qui se prennent pour des humains.
      </div>
      <div className="guard__bubble guard__bubble--guard">Prouvez-moi que vous n’en êtes pas une.</div>
      <div className="guard__bubble guard__bubble--guard">Ou avouez tout de suite : je déteste perdre mon temps.</div>
      <ul className="guard__rules">
        <li>5 à 8 questions, parfois étranges. Répondez comme vous êtes.</li>
        <li>Vous pouvez quitter à tout moment. Le musée reste ouvert à tous.</li>
        <li>Le verdict devient votre pass visiteur, rejouable à tout moment.</li>
      </ul>
      <div className="guard__actions">
        <button type="button" className="btn-primary" onClick={onStart}>
          Commencer l’interrogatoire
          <Icon name="arrow-right" size={20} />
        </button>
        {onSkip && (
          <button type="button" className="btn-secondary" onClick={onSkip}>
            Passer
          </button>
        )}
      </div>
      {note && <p className="guard__note">{note}</p>}
    </div>
  );
}

function Bubble({ message }: Readonly<{ message: Message }>) {
  if (message.role === 'guard') {
    return <div className="guard__bubble guard__bubble--guard">{message.text}</div>;
  }
  const pasted = message.signals?.pasted;
  return (
    <div className="guard__visitor">
      <div className="guard__bubble guard__bubble--visitor">{message.text}</div>
      {pasted && message.signals && (
        <span className="guard__tag">
          <Icon name="paste" size={14} />
          {pastedTag(message.signals)}
        </span>
      )}
    </div>
  );
}

function Chat({ session, onAnswer, onRetry }: Readonly<{ session: Session; onAnswer: (text: string, t: KeyTracker) => void; onRetry: () => void }>) {
  const [text, setText] = useState('');
  const tracker = useRef<KeyTracker>(startTracking(0));
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const guardTurns = session.messages.filter((m) => m.role === 'guard').length;

  // Each new question restarts the clock and the counters, and gives the focus back to the answer box.
  useEffect(() => {
    tracker.current = startTracking(Date.now());
    // After the dialog's own focus handling, which runs after this child effect.
    const id = window.setTimeout(() => input.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [guardTurns]);

  useEffect(() => {
    const el = log.current;
    if (el && typeof el.scrollTo === 'function') el.scrollTo({ top: el.scrollHeight });
  }, [session.messages.length, session.pending]);

  const submit = () => {
    if (!text.trim() || session.pending) return;
    onAnswer(text, tracker.current);
    setText('');
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <>
      <div ref={log} className="guard__log" role="log" aria-live="polite" aria-label="Conversation avec le Gardien">
        {session.messages.map((m) => (
          <Bubble key={m.id} message={m} />
        ))}
        {session.pending && (
          <div className="guard__bubble guard__bubble--guard guard__typing">
            <span className="sr-only">Le Gardien écrit…</span>
            <span className="guard__dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </div>
        )}
        {session.error && (
          <div className="guard__error" role="alert">
            {session.error}
            <button type="button" className="btn-secondary guard__retry" onClick={onRetry}>
              Réessayer
            </button>
          </div>
        )}
      </div>
      {session.mode === 'fallback' && (
        <p className="guard__mode" role="status">
          Mode sans IA : questions préparées, verdict sur les seules mesures.
        </p>
      )}
      <form className="guard__form" onSubmit={onSubmit}>
        <label htmlFor="guard-answer" className="guard__label">
          Votre réponse
        </label>
        <div className="guard__row">
          <textarea
            ref={input}
            id="guard-answer"
            className="guard__input"
            rows={2}
            maxLength={1500}
            placeholder="Répondez comme vous êtes…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onInput={(e) => {
              tracker.current = trackInput(tracker.current, (e.nativeEvent as InputEvent).inputType ?? '');
            }}
            onPaste={() => {
              tracker.current = trackPaste(tracker.current);
            }}
            onKeyDown={onKeyDown}
            aria-describedby="guard-hint"
          />
          <button type="submit" className="guard__send" aria-label="Envoyer la réponse" disabled={session.pending || !text.trim()}>
            <Icon name="send" size={22} />
          </button>
        </div>
        <span id="guard-hint" className="guard__hint">
          Entrée pour envoyer / Maj + Entrée pour aller à la ligne
        </span>
      </form>
    </>
  );
}

function VerdictView({ verdict, pass, onEnter, onReplay }: Readonly<{ verdict: Verdict; pass: VisitorPass; onEnter: () => void; onReplay: () => void }>) {
  return (
    <div className="guard__verdict">
      <div className="guard__verdict-main">
        <div className="guard__verdict-head">
          <VerdictLozenge kind={verdict.kind} />
          <div className="guard__verdict-name">
            <span className="label">VERDICT DU GARDIEN</span>
            <span className={`guard__verdict-label guard__verdict-label--${verdict.kind}`}>{VERDICT_LABEL[verdict.kind]}</span>
          </div>
        </div>
        <div className="guard__meter-row">
          <span className="guard__meter-text">
            <span>Confiance</span>
            <strong>{verdict.confidence} %</strong>
          </span>
          <div
            className="guard__meter"
            role="meter"
            aria-label="Confiance"
            aria-valuenow={verdict.confidence}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className={`guard__meter-fill guard__meter-fill--${verdict.kind}`} style={{ width: `${verdict.confidence}%` }} />
          </div>
        </div>
        <div className="guard__bubble guard__bubble--guard">{verdict.closing}</div>
        <section className="guard__clues" aria-labelledby="guard-clues">
          <h3 id="guard-clues" className="guard__section-title">
            Indices retenus
          </h3>
          <ul>
            {verdict.clues.map((c) => (
              <li key={c.text}>
                <span className={`guard__clue-tag guard__clue-tag--${c.side}`}>{c.side === 'human' ? '＋ POUR' : '− CONTRE'}</span>
                <span>{c.text}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="guard__uncertain" aria-labelledby="guard-uncertain">
          <h3 id="guard-uncertain" className="guard__section-title guard__section-title--uncertain">
            <Icon name="question" size={16} />
            Ce qui reste incertain
          </h3>
          <p>{verdict.uncertain}</p>
        </section>
      </div>
      <div className="guard__verdict-side">
        <PassCard pass={pass} />
        <div className="guard__verdict-actions">
          <button type="button" className="btn-primary" onClick={onEnter}>
            Entrer avec mon pass
            <Icon name="arrow-right" size={20} />
          </button>
          <button type="button" className="btn-secondary" onClick={onReplay}>
            Rejouer
          </button>
        </div>
      </div>
    </div>
  );
}

/** "To IA or not to BE": the guard's whole game, used in the hall dialog and on the /gardien page. */
export function GuardGame({ titleId, onQuit, onSkip, quitLabel = 'Quitter', onPass, onEnter, autoStart = false, introNote }: GuardGameProps) {
  const [session, dispatch] = useReducer(sessionReducer, autoStart ? sessionReducer(initialSession, { type: 'start' }) : initialSession);
  const latest = useRef(session);
  useEffect(() => {
    latest.current = session;
  }, [session]);

  // One request per answer (or retry): fired when the session becomes pending.
  useEffect(() => {
    if (!session.pending) return;
    const ctrl = new AbortController();
    askGuard(latest.current, ctrl.signal)
      .then((response) => dispatch({ type: 'reply', response }))
      .catch((err: Error) => {
        if (!ctrl.signal.aborted) dispatch({ type: 'failed', message: err.message || 'Le Gardien n’a pas entendu.' });
      });
    return () => ctrl.abort();
  }, [session.pending]);

  const verdict = session.verdict;
  const pass = useMemo(() => (verdict ? createPass(verdict.kind, verdict.confidence) : null), [verdict]);
  useEffect(() => {
    if (pass) onPass(pass);
  }, [pass, onPass]);

  const onAnswer = useCallback((text: string, t: KeyTracker) => {
    dispatch({ type: 'answer', text, signals: finishTracking(t, text, Date.now()) });
  }, []);

  return (
    <div className="guard">
      <GuardHeader titleId={titleId} session={session} onQuit={onQuit} quitLabel={quitLabel} />
      {session.phase === 'intro' && <Intro onStart={() => dispatch({ type: 'start' })} onSkip={onSkip} note={introNote} />}
      {session.phase === 'chat' && <Chat session={session} onAnswer={onAnswer} onRetry={() => dispatch({ type: 'retry' })} />}
      {session.phase === 'verdict' && verdict && pass && (
        <VerdictView verdict={verdict} pass={pass} onEnter={onEnter} onReplay={() => dispatch({ type: 'start' })} />
      )}
    </div>
  );
}
