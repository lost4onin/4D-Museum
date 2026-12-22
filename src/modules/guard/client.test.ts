import { describe, expect, it } from 'vitest';
import { shouldAutoOpenGuard } from './gate';
import { finishTracking, pastedTag, startTracking, trackInput, trackPaste } from './keystrokes';
import { barcodeBars, barcodeLayout, createPass, formatPassDate, parsePass, PASS_LABEL, passDetail } from './pass';
import { answersOf, initialSession, requestBody, sessionReducer, type Session } from './session';
import type { GuardResponse, Verdict } from './types';

describe('keystrokes', () => {
  it('counts typing, deletions and pastes from input events', () => {
    let t = startTracking(1000);
    for (const type of ['insertText', 'insertText', 'deleteContentBackward', 'insertCompositionText', '', 'historyUndo']) {
      t = trackInput(t, type);
    }
    t = trackInput(t, 'insertFromPaste');
    expect(t).toEqual({ startedAt: 1000, keystrokes: 4, edits: 1, pasted: true });
    expect(trackPaste(startTracking(0)).pasted).toBe(true);
    expect(trackInput(startTracking(0), 'insertFromDrop').pasted).toBe(true);
  });

  it('finishes with the elapsed time and the trimmed length', () => {
    expect(finishTracking(startTracking(1000), '  café ', 3400)).toEqual({ ms: 2400, keystrokes: 0, pasted: false, edits: 0, length: 4 });
    expect(finishTracking(startTracking(5000), 'x', 1000).ms).toBe(0);
  });

  it('prints the pasted tag', () => {
    expect(pastedTag({ ms: 400, keystrokes: 0, pasted: true, edits: 0, length: 9 })).toBe('COLLÉ / 0 FRAPPE / 0,4 S');
    expect(pastedTag({ ms: 2000, keystrokes: 3, pasted: true, edits: 0, length: 9 })).toBe('COLLÉ / 3 FRAPPES / 2 S');
  });
});

describe('pass', () => {
  const now = new Date(2026, 11, 3, 23, 0);

  it('creates a numbered pass; a skipped visitor has no confidence', () => {
    expect(createPass('human', 78, now, () => 0.0412)).toEqual({ kind: 'human', confidence: 78, number: '2046-0412', issuedAt: now.toISOString() });
    expect(createPass('none', 50, now, () => 0).confidence).toBeNull();
  });

  it('reads back only well-formed passes', () => {
    const pass = createPass('machine', 91, now, () => 0.5);
    expect(parsePass(JSON.stringify(pass))).toEqual(pass);
    expect(parsePass(null)).toBeNull();
    expect(parsePass('{oops')).toBeNull();
    expect(parsePass(JSON.stringify({ ...pass, kind: 'admin' }))).toBeNull();
  });

  it('formats the date and the detail line', () => {
    expect(formatPassDate(now.toISOString())).toBe('03.12.2026');
    expect(formatPassDate('not a date')).toBe('');
    expect(passDetail(createPass('unknown', 52, now))).toBe('Confiance 52 %');
    expect(passDetail(createPass('none', null, now))).toBe('Contrôle non effectué');
    expect(PASS_LABEL.none).toBe('Visiteur non contrôlé');
  });

  it('draws a barcode from the number', () => {
    const bars = barcodeBars('2046-0412');
    expect(bars).toHaveLength(28);
    expect(bars.every((w) => w >= 1 && w <= 3)).toBe(true);
    expect(barcodeBars('2046-0412')).not.toEqual(barcodeBars('2046-9999'));
    const layout = barcodeLayout('2046-0412');
    expect(layout.bars[1].x).toBe(layout.bars[0].w + 2);
    expect(layout.width).toBe(bars.reduce((a, w) => a + w + 2, 0));
  });
});

describe('session', () => {
  const signals = { ms: 1000, keystrokes: 4, pasted: false, edits: 0, length: 4 };
  const reply = (r: Partial<GuardResponse>): GuardResponse => ({ reply: 'Suivante ?', answers: 1, done: false, mode: 'llm', tactic: 'here-now', token: 't2', ...r });
  const pending = sessionReducer(initialSession, { type: 'start' });
  const started = sessionReducer(pending, {
    type: 'reply',
    response: { reply: 'Trois mots ?', answers: 0, done: false, mode: 'llm', tactic: 'three-words', token: 't1' },
  });

  it('asks the server for the opening question, then shows it', () => {
    expect(pending).toMatchObject({ phase: 'chat', pending: true, messages: [] });
    expect(requestBody(pending)).toEqual({ start: true });
    expect(started.messages).toEqual([expect.objectContaining({ role: 'guard', text: 'Trois mots ?', tactic: 'three-words' })]);
    expect(started.token).toBe('t1');
  });

  it('sends one answer at a time and ignores empty ones, or answers without a token', () => {
    const s = sessionReducer(started, { type: 'answer', text: ' café ', signals });
    expect(s.pending).toBe(true);
    expect(s.messages.at(-1)).toMatchObject({ role: 'visitor', text: 'café', signals });
    expect(sessionReducer(s, { type: 'answer', text: 'encore', signals })).toBe(s);
    expect(sessionReducer(started, { type: 'answer', text: '   ', signals })).toBe(started);
    expect(sessionReducer(initialSession, { type: 'answer', text: 'x', signals })).toBe(initialSession);
    const noToken = { ...started, token: null };
    expect(sessionReducer(noToken, { type: 'answer', text: 'x', signals })).toBe(noToken);
  });

  it('adds the guard reply, keeps the server’s copy of the answer and the new token', () => {
    let s = sessionReducer(started, { type: 'answer', text: 'caf​é', signals });
    s = sessionReducer(s, { type: 'reply', response: reply({ mode: 'fallback', answer: 'café' }) });
    expect(s).toMatchObject({ pending: false, mode: 'fallback', fallbackAnnounced: true, phase: 'chat', token: 't2' });
    expect(s.messages.at(-2)).toMatchObject({ role: 'visitor', text: 'café' });
    expect(s.messages.at(-1)).toMatchObject({ role: 'guard', text: 'Suivante ?', tactic: 'here-now' });
    expect(answersOf(s)).toBe(1);
    expect(sessionReducer(s, { type: 'reply', response: reply({}) })).toBe(s);
  });

  it('moves to the verdict when the guard is done', () => {
    let s = sessionReducer(started, { type: 'answer', text: 'café', signals });
    const verdict: Verdict = { kind: 'human', confidence: 80, score: 20, signalScore: 20, llmScore: 20, closing: 'Entrez.', clues: [], uncertain: '', answers: 5 };
    s = sessionReducer(s, { type: 'reply', response: reply({ done: true, verdict, tactic: undefined, token: undefined }) });
    expect(s.phase).toBe('verdict');
    expect(s.verdict).toEqual(verdict);
    expect(s.token).toBeNull();
  });

  it('keeps the answer on failure so it can be retried', () => {
    let s: Session = sessionReducer(started, { type: 'answer', text: 'café', signals });
    s = sessionReducer(s, { type: 'failed', message: 'Oups' });
    expect(s).toMatchObject({ pending: false, error: 'Oups' });
    s = sessionReducer(s, { type: 'retry' });
    expect(s).toMatchObject({ pending: true, error: null });
    expect(sessionReducer(started, { type: 'retry' })).toBe(started);
  });

  it('refuses to retry an error that only a new game can fix', () => {
    let s: Session = sessionReducer(started, { type: 'answer', text: 'café', signals });
    s = sessionReducer(s, { type: 'failed', message: 'Recommencez l’interrogatoire.', restart: true });
    expect(s).toMatchObject({ error: 'Recommencez l’interrogatoire.', restartNeeded: true });
    expect(sessionReducer(s, { type: 'retry' })).toBe(s);
    expect(sessionReducer(s, { type: 'restart' })).toBe(initialSession);
    expect(sessionReducer(sessionReducer(s, { type: 'restart' }), { type: 'start' })).toMatchObject({ phase: 'chat', pending: true, error: null, restartNeeded: false });
  });

  it('restarts from the intro', () => {
    expect(sessionReducer(started, { type: 'restart' })).toBe(initialSession);
  });

  it('sends the token, the transcript it covers and only the new answer', () => {
    const s = sessionReducer(started, { type: 'answer', text: 'café', signals });
    expect(requestBody(s)).toEqual({
      token: 't1',
      history: [{ role: 'guard', text: 'Trois mots ?' }],
      answer: { text: 'café', signals },
    });
  });
});

describe('shouldAutoOpenGuard', () => {
  it('opens once, at the end of the drop, when nothing else is open', () => {
    expect(shouldAutoOpenGuard(0.12, 0.12, false, false)).toBe(true);
    expect(shouldAutoOpenGuard(0.118, 0.12, false, false)).toBe(true);
    expect(shouldAutoOpenGuard(0.05, 0.12, false, false)).toBe(false);
    expect(shouldAutoOpenGuard(0.5, 0.12, true, false)).toBe(false);
    expect(shouldAutoOpenGuard(0.5, 0.12, false, true)).toBe(false);
  });
});
