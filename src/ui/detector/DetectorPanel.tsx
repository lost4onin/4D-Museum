'use client';

import Link from 'next/link';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { DEMOS, METHOD } from '@/content/truthDemos';
import { MAX_TEXT_LENGTH, type AnalysisResult, type Band, type Claim, type ClaimKind, type ClaimVerdict, type Criterion } from '@/modules/truth-lens/contract';
import { BRANDAK } from '@/content/brandak';
import { Icon } from '../icons';
import { Illustration } from '../Illustration';
import { BAND, bandOfScore } from './bands';

const GAUGE = { cx: 150, cy: 150, r: 118 };

/** A point on the gauge's half circle: 0 at the left, 100 at the right. */
function gaugePoint(score: number) {
  const a = Math.PI * (1 - score / 100);
  return { x: GAUGE.cx + GAUGE.r * Math.cos(a), y: GAUGE.cy - GAUGE.r * Math.sin(a) };
}

function arc(from: number, to: number) {
  const a = gaugePoint(from);
  const b = gaugePoint(to);
  return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} A ${GAUGE.r} ${GAUGE.r} 0 0 1 ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

/** Half-circle gauge with the three band arcs; the bright arc fills up to the score. */
function Gauge({ score }: Readonly<{ score: number }>) {
  const bands: [number, number, Band][] = [
    [0, 34, 'trompeur'],
    [35, 59, 'douteux'],
    [60, 100, 'fiable'],
  ];
  return (
    <div className="det-gauge">
      <svg viewBox="0 0 300 170" width="300" height="170" aria-hidden="true">
        {bands.map(([from, to, band]) => (
          <path key={band} d={arc(from, to)} stroke={BAND[band].color} strokeOpacity={0.28} strokeWidth={14} fill="none" />
        ))}
        <path d={arc(0, Math.max(0.5, score))} stroke={BAND[bandOfScore(score)].color} strokeWidth={14} fill="none" />
      </svg>
      <div className="det-gauge__value">
        {score}
        <span> /100</span>
      </div>
    </div>
  );
}

function BandBadge({ band }: Readonly<{ band: Band }>) {
  const b = BAND[band];
  return (
    <div className={`det-band det-band--${band}`}>
      <Icon name={b.icon} size={22} />
      <span>{b.label}</span>
    </div>
  );
}

type Mark = { start: number; end: number; n: number; band: Band };

/** The pasted text with every quoted passage highlighted and numbered after its criterion. */
function Highlighted({ text, criteria }: Readonly<{ text: string; criteria: Criterion[] }>) {
  const marks: Mark[] = criteria
    .flatMap((c, i) => c.evidence.map((e) => ({ start: e.start, end: e.end, n: i + 1, band: bandOfScore(c.score) })))
    .filter((m) => m.start >= 0 && m.end <= text.length && m.end > m.start)
    .sort((a, b) => a.start - b.start);
  const parts: ReactNode[] = [];
  let at = 0;
  for (const m of marks) {
    if (m.start < at) continue;
    parts.push(text.slice(at, m.start));
    parts.push(
      <mark key={`${m.start}-${m.n}`} className={`det-mark det-mark--${m.band}`}>
        {text.slice(m.start, m.end)}
        <sup>{m.n}</sup>
      </mark>,
    );
    at = m.end;
  }
  parts.push(text.slice(at));
  return <blockquote className="det-text">{parts}</blockquote>;
}

function CriterionRow({ c, n }: Readonly<{ c: Criterion; n: number }>) {
  const band = bandOfScore(c.score);
  return (
    <li className="det-criterion">
      <div className="det-criterion__name">
        <span className={`det-criterion__n det-criterion__n--${band}`}>{n}</span>
        <span className="det-criterion__title">{c.name}</span>
        <span className="det-chip">POIDS {Math.round(c.weight * 100)} %</span>
      </div>
      <div className="det-criterion__score">
        <div className="det-criterion__line">
          <span className={`det-criterion__band det-criterion__band--${band}`}>
            <Icon name={BAND[band].icon} size={14} />
            {BAND[band].label}
          </span>
          <span className="det-criterion__value">{c.score} / 100</span>
        </div>
        <div className="det-bar" aria-hidden="true">
          <div className={`det-bar__fill det-bar__fill--${band}`} style={{ width: `${c.score}%` }} />
        </div>
      </div>
      <div className="det-criterion__why">
        <p>{c.explanation}</p>
        {c.evidence.length > 0 && (
          <div className="det-quotes">
            {c.evidence.map((e) => (
              <q key={e.start}>« {e.quote} »</q>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

/** The method actually used: a rules-only analysis says the facts were not checked. */
function Method({ text }: Readonly<{ text: string }>) {
  return (
    <p className="det-method">
      <Icon name="info" size={16} />
      <span>
        <strong>Méthode :</strong> {text}
      </span>
    </p>
  );
}

const VERDICT: Record<ClaimVerdict, { label: string; band: Band }> = {
  etabli: { label: 'Établi', band: 'fiable' },
  plausible: { label: 'Plausible', band: 'fiable' },
  inverifiable: { label: 'Invérifiable', band: 'incertain' },
  douteux: { label: 'Douteux', band: 'douteux' },
  faux: { label: 'Faux', band: 'trompeur' },
};

const KIND: Record<ClaimKind, string> = { fait: 'FAIT', chiffre: 'CHIFFRE', opinion: 'OPINION', prediction: 'PRÉDICTION' };

/** Each assertion found in the text, with the fact-checker's verdict: icon and word, never colour alone. */
function Claims({ claims }: Readonly<{ claims: Claim[] }>) {
  if (claims.length === 0) return null;
  return (
    <div>
      <h3 className="det-h3">Affirmations relevées</h3>
      <ul className="det-claims">
        {claims.map((c) => {
          const v = VERDICT[c.verdict];
          return (
            <li key={`${c.start}-${c.end}`} className="det-claim">
              <span className={`det-claim__verdict det-criterion__band--${v.band === 'incertain' ? 'incertain' : v.band}`}>
                <Icon name={BAND[v.band].icon} size={16} />
                {v.label}
              </span>
              <div className="det-claim__body">
                <q className="det-claim__quote">« {c.quote} »</q>
                <p className="det-claim__reason">
                  <span className="det-chip">{KIND[c.kind]}</span> {c.reason}
                  <span className="det-claim__conf"> Confiance {Math.round(c.confidence * 100)} %</span>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Result({ text, result, onReset }: Readonly<{ text: string; result: AnalysisResult; onReset: () => void }>) {
  const sum = Math.round(result.criteria.reduce((t, c) => t + c.weight * c.score, 0));
  return (
    <div className="det-result" aria-live="polite">
      <div className="det-result__top">
        <div className="det-score">
          <span className="det-kicker">SCORE DE FIABILITÉ</span>
          <Gauge score={result.score} />
          <BandBadge band={result.band} />
          <div className="det-chips">
            <span className="det-chip">CONFIANCE {Math.round(result.confidence * 100)} %</span>
            <span className="det-chip det-chip--ice">
              <Icon name={result.llmUsed ? 'lens' : 'info'} size={12} />
              {result.llmUsed ? 'IA UTILISÉE' : 'RÈGLES SEULES'}
            </span>
          </div>
        </div>
        <div className="det-analysed">
          <div className="det-analysed__head">
            <h3 className="det-h3">Texte analysé</h3>
            <button type="button" className="det-link" onClick={onReset}>
              <Icon name="refresh" size={18} />
              Analyser un autre texte
            </button>
          </div>
          <Highlighted text={text} criteria={result.criteria} />
          <p className="det-note">Les passages surlignés ont pesé sur le score ; le chiffre renvoie au critère.</p>
        </div>
      </div>
      <Claims claims={result.claims ?? []} />
      <div>
        <h3 className="det-h3">
          Critères / somme pondérée = {sum}
          {sum !== result.score && `, plafonnée à ${result.score} (règle de décision)`}
        </h3>
        <ol className="det-criteria">
          {result.criteria.map((c, i) => (
            <CriterionRow key={c.id} c={c} n={i + 1} />
          ))}
        </ol>
      </div>
      <div className="det-advice">
        <div>
          <h3 className="det-h3">
            <Icon name="question" size={16} />
            Ce qui reste incertain
          </h3>
          <ul>
            {result.uncertainties.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="det-h3">
            <Icon name="lens" size={16} />
            Comment vérifier vous-même
          </h3>
          <ul>
            {result.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

type Outcome = { result: AnalysisResult } | { error: string };

const FAILED = 'Le détecteur n’a pas pu analyser ce texte. Réessayez dans un instant.';

async function analyse(text: string): Promise<Outcome> {
  const demo = DEMOS.find((d) => d.text === text.trim());
  if (demo) return { result: demo.result };
  try {
    const res = await fetch('/api/truth/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (res.ok) return { result: (await res.json()) as AnalysisResult };
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    return { error: body.error ?? FAILED };
  } catch {
    return { error: FAILED };
  }
}

/** « Info ou intox ? »: paste a text or pick an example, get a score explained criterion by criterion. */
export function DetectorPanel() {
  const titleId = useId();
  const fieldId = useId();
  const [text, setText] = useState('');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError('');
    const outcome = await analyse(text);
    setBusy(false);
    if ('result' in outcome) setResult(outcome.result);
    else setError(outcome.error);
  };

  const reset = () => {
    setResult(null);
    setText('');
  };

  return (
    <section className="detector glass" aria-labelledby={titleId}>
      <header className="detector__head">
        <div className="detector__orb" aria-hidden="true">
          <Icon name="lens" size={24} />
        </div>
        <div className="detector__titles">
          <h1 id={titleId} className="detector__title">
            Détecteur de vérité 2046
          </h1>
          <span className="detector__sub">INFO OU INTOX ?</span>
        </div>
        <Link href="/?p=0.97" className="detector__close" aria-label="Fermer le détecteur">
          <Icon name="close" size={20} />
        </Link>
      </header>

      {result ? (
        <Result text={text} result={result} onReset={reset} />
      ) : (
        <div className="detector__body">
          <form className="det-form" onSubmit={submit}>
            <label htmlFor={fieldId} className="det-label">
              Texte à analyser
            </label>
            <textarea
              id={fieldId}
              rows={9}
              maxLength={MAX_TEXT_LENGTH}
              placeholder="Collez ici un article, un post, un message transféré…"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="det-textarea"
            />
            <div className="det-meta">
              <span>Aucune donnée personnelle n’est conservée.</span>
              <span>
                {text.length} / {MAX_TEXT_LENGTH.toLocaleString('fr-FR')}
              </span>
            </div>
            <div className="det-examples">
              <span>Ou essayez un exemple :</span>
              <div className="det-examples__list">
                {DEMOS.map((d) => (
                  <button key={d.label} type="button" className={`det-example det-example--${d.band}`} onClick={() => setText(d.text)}>
                    <Icon name={BAND[d.band].icon} size={16} />
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="det-submit">
              <button type="submit" className="det-analyse" disabled={!text.trim() || busy}>
                {busy ? 'Analyse…' : 'Analyser'}
                <Icon name="arrow-right" size={20} />
              </button>
              <span className="det-note" role="status">
                {error || (text.trim() ? '' : 'Collez un texte ou choisissez un exemple pour activer l’analyse.')}
              </span>
            </div>
          </form>
          <div className="det-empty">
            <Illustration src={BRANDAK.empty.search} size={160} />
            <span className="det-empty__title">Rien à analyser… pour l’instant</span>
            <p>Le score apparaîtra ici, avec chaque critère, son poids, et les passages du texte qui l’expliquent.</p>
          </div>
        </div>
      )}
      <Method text={result?.method ?? METHOD} />
    </section>
  );
}
