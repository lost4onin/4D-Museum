'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { DEMOS } from '@/content/truthDemos';
import { BRANDAK } from '@/content/brandak';
import { emit } from '@/lib/events';
import { telemetryHeaders } from '@/lib/telemetry/privacy';
import { MAX_TEXT_LENGTH, type AnalysisResult } from '@/modules/truth-lens/contract';
import { Icon } from '../icons';
import { Illustration } from '../Illustration';
import { PrivacyNotice } from './PrivacyNotice';
import { Advice, Claims, CriteriaList, Highlighted, HowComputed, ScoreCard } from './ResultView';
import { announcement, LOADING_STAGES, REQUEST_TIMEOUT_MS, stageAt } from './view';

type Outcome = { result: AnalysisResult } | { error: string } | { cancelled: true };

const FAILED = 'Le détecteur n’a pas pu analyser ce texte. Réessayez dans un instant.';
const TIMED_OUT = 'L’analyse a pris trop de temps. Réessayez dans un instant.';

/** POSTs the trimmed text (and the example id, so the server can serve its cached result). Never throws. */
export async function requestAnalysis(text: string, example: string | null, signal: AbortSignal): Promise<Outcome> {
  try {
    const res = await fetch('/api/truth/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...telemetryHeaders() },
      body: JSON.stringify(example ? { text, example } : { text }),
      signal,
    });
    if (res.ok) return { result: (await res.json()) as AnalysisResult };
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    return { error: body.error ?? FAILED };
  } catch {
    if (signal.aborted) return signal.reason === 'timeout' ? { error: TIMED_OUT } : { cancelled: true };
    return { error: FAILED };
  }
}

type Phase = 'idle' | 'loading' | 'result';

function Loader({ stage, onCancel }: Readonly<{ stage: number; onCancel: () => void }>) {
  return (
    <div className="det-side det-loading" aria-busy="true" aria-labelledby="det-loading-title">
      <h2 id="det-loading-title" className="det-kicker">
        Analyse en cours
      </h2>
      <ol className="det-stages">
        {LOADING_STAGES.map((s, i) => {
          let state = 'todo';
          if (i < stage) state = 'done';
          else if (i === stage) state = 'now';
          return (
            <li key={s.label} className={`det-stage det-stage--${state}`} aria-current={state === 'now' ? 'step' : undefined}>
              <span className="det-stage__dot" aria-hidden="true">
                {state === 'done' && <Icon name="check" size={14} />}
              </span>
              {s.label}
            </li>
          );
        })}
      </ol>
      <div className="det-skeleton" aria-hidden="true">
        <span className="det-skeleton__hero" />
        <span className="det-skeleton__track" />
        <span className="det-skeleton__bar" />
        <span className="det-skeleton__bar" />
        <span className="det-skeleton__bar" />
      </div>
      <button type="button" className="det-cancel" onClick={onCancel}>
        <Icon name="close" size={16} />
        Annuler
      </button>
    </div>
  );
}

function Empty() {
  return (
    <div className="det-side det-empty">
      <Illustration src={BRANDAK.empty.search} size={140} />
      <span className="det-empty__title">Rien à analyser… pour l’instant</span>
      <p>Le score apparaîtra ici, sur une échelle de 0 à 100, avec les affirmations relevées et ce qui l’explique.</p>
    </div>
  );
}

/** « Info ou intox ? »: paste a text or pick an example, get a score explained claim by claim and criterion by criterion. */
export function DetectorPanel() {
  const titleId = useId();
  const fieldId = useId();
  const [text, setText] = useState('');
  const [example, setExample] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState('');
  const [stage, setStage] = useState(0);
  const [live, setLive] = useState('');
  const controller = useRef<AbortController | null>(null);
  const scoreHeading = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const loader = useRef<HTMLDivElement>(null);
  const focusField = useRef(false);

  useEffect(() => {
    if (phase === 'result') scoreHeading.current?.focus();
    if (phase === 'idle' && focusField.current) {
      focusField.current = false;
      field.current?.focus();
    }
    if (phase === 'loading') loader.current?.scrollIntoView?.({ block: 'nearest' });
  }, [phase]);

  useEffect(() => {
    if (phase !== 'loading') return;
    const started = Date.now();
    const timer = window.setInterval(() => setStage(stageAt(Date.now() - started)), 150);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => () => controller.current?.abort('unmount'), []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || phase === 'loading') return;
    const ctrl = new AbortController();
    controller.current = ctrl;
    const timeout = window.setTimeout(() => ctrl.abort('timeout'), REQUEST_TIMEOUT_MS);
    setError('');
    setLive('');
    setStage(0);
    setPhase('loading');
    const outcome = await requestAnalysis(trimmed, example, ctrl.signal);
    window.clearTimeout(timeout);
    if (controller.current !== ctrl) return;
    controller.current = null;
    if ('result' in outcome) {
      setResult(outcome.result);
      setLive(announcement(outcome.result));
      setPhase('result');
      emit({ type: 'detector.analysed', band: outcome.result.band, score: outcome.result.score, ...(example ? { example } : {}) });
      return;
    }
    setPhase('idle');
    focusField.current = true;
    if ('error' in outcome) setError(outcome.error);
  };

  const cancel = () => controller.current?.abort('cancel');

  const reset = () => {
    setResult(null);
    setText('');
    setExample(null);
    setLive('');
    focusField.current = true;
    setPhase('idle');
  };

  const loading = phase === 'loading';
  return (
    <section className="detector glass" aria-labelledby={titleId}>
      <header className="detector__head">
        <div className="detector__orb" aria-hidden="true">
          <Icon name="lens" size={24} />
        </div>
        <div className="detector__titles">
          <h1 id={titleId} className="detector__title">
            Prisme, le détecteur de vérité
          </h1>
          <span className="detector__sub">Info ou intox{' '}?</span>
        </div>
        <Link href="/?p=0.97" className="detector__close" aria-label="Fermer le détecteur">
          <Icon name="close" size={20} />
        </Link>
      </header>

      <p className="sr-only" role="status" aria-live="polite">
        {live}
      </p>

      {phase === 'result' && result ? (
        <div className="det-result">
          <div className="det-result__top">
            <ScoreCard result={result} headingRef={scoreHeading} />
            <div className="det-analysed">
              <div className="det-analysed__head">
                <h3 className="det-h3">Texte analysé</h3>
                <button type="button" className="det-link" onClick={reset}>
                  <Icon name="refresh" size={18} />
                  Analyser un autre texte
                </button>
              </div>
              <Highlighted text={result.analysedText ?? text.trim()} result={result} />
              <p className="det-note">
                {result.claims?.length
                  ? 'Chaque passage surligné est une affirmation ; son numéro renvoie à la liste ci-dessous.'
                  : 'Les passages surlignés sont ceux qui ont pesé sur le score.'}
              </p>
            </div>
          </div>
          <Claims result={result} />
          <CriteriaList criteria={result.criteria} />
          <HowComputed result={result} />
          <Advice result={result} />
        </div>
      ) : (
        <div className="detector__body">
          <form className="det-form" onSubmit={submit}>
            <label htmlFor={fieldId} className="det-label">
              Texte à analyser
            </label>
            <textarea
              id={fieldId}
              ref={field}
              rows={9}
              maxLength={MAX_TEXT_LENGTH}
              placeholder="Collez ici un article, un post, un message transféré…"
              value={text}
              readOnly={loading}
              onChange={(e) => {
                setText(e.target.value);
                setExample(null);
              }}
              className="det-textarea"
            />
            <div className="det-meta">
              <span>
                {text.length} / {MAX_TEXT_LENGTH.toLocaleString('fr-FR')} caractères
              </span>
            </div>
            <div className="det-examples">
              <span id={`${fieldId}-ex`}>Ou essayez un exemple{' '}:</span>
              <div className="det-examples__list" role="group" aria-labelledby={`${fieldId}-ex`}>
                {DEMOS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className="det-example"
                    aria-pressed={example === d.id}
                    disabled={loading}
                    onClick={() => {
                      setText(d.text);
                      setExample(d.id);
                    }}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="det-submit">
              <button type="submit" className={`det-analyse${loading ? ' is-busy' : ''}`} disabled={!text.trim() || loading}>
                {loading ? 'Analyse en cours…' : 'Analyser'}
                <Icon name="arrow-right" size={20} />
              </button>
              <span className="det-note" role={error ? 'alert' : undefined}>
                {error || (text.trim() ? '' : 'Collez un texte ou choisissez un exemple pour activer l’analyse.')}
              </span>
            </div>
            <PrivacyNotice />
          </form>
          <div ref={loader} className="det-side-wrap">
            {loading ? <Loader stage={stage} onCancel={cancel} /> : <Empty />}
          </div>
        </div>
      )}
    </section>
  );
}
