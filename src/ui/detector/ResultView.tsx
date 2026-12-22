'use client';

import type { Ref } from 'react';
import type { AnalysisResult, Band, ClaimKind, Criterion } from '@/modules/truth-lens/contract';
import { Icon } from '../icons';
import { BAND, bandOfScore } from './bands';
import { explainScore, numberedClaims, segments, VERDICT, ZONES } from './view';

/** A band, always as icon + word (colour only reinforces). */
export function BandTag({ band, size = 16, className = '' }: Readonly<{ band: Band; size?: number; className?: string }>) {
  return (
    <span className={`det-tag det-tag--${band} ${className}`}>
      <Icon name={BAND[band].icon} size={size} />
      {BAND[band].label}
    </span>
  );
}

/**
 * The score on a 0–100 spectrum: three zones (Trompeur, Douteux, Fiable) with their icon and label, a marker at the
 * score, and « Incertain » beside the scale, lit when confidence was too low to place the text on it.
 */
export function Spectrum({ score, band }: Readonly<{ score: number; band: Band }>) {
  const uncertain = band === 'incertain';
  const label = `Échelle de 0 à 100 : Trompeur de 0 à 34, Douteux de 35 à 59, Fiable de 60 à 100. Score ${score}${uncertain ? ', classé Incertain faute de confiance' : ''}.`;
  return (
    <div className="det-spectrum" role="img" aria-label={label}>
      <div className="det-spectrum__scale">
        <div className="det-spectrum__track">
          {ZONES.map((z) => (
            <span
              key={z.band}
              className={`det-spectrum__zone det-spectrum__zone--${z.band}${bandOfScore(score) === z.band && !uncertain ? ' is-current' : ''}`}
              style={{ flexGrow: z.to - z.from }}
            />
          ))}
        </div>
        <span className={`det-spectrum__marker${uncertain ? ' is-uncertain' : ''}`} style={{ left: `${Math.min(100, Math.max(0, score))}%` }} />
        <div className="det-spectrum__labels" aria-hidden="true">
          {ZONES.map((z) => (
            <span key={z.band} className="det-spectrum__label" style={{ flexGrow: z.to - z.from }}>
              <BandTag band={z.band} size={13} />
              <span className="det-spectrum__range">
                {z.from}–{z.to === 100 ? 100 : z.to - 1}
              </span>
            </span>
          ))}
        </div>
      </div>
      <div className={`det-spectrum__aside${uncertain ? ' is-current' : ''}`} aria-hidden="true">
        <BandTag band="incertain" size={13} />
        <span className="det-spectrum__range">confiance trop faible</span>
      </div>
    </div>
  );
}

export function ScoreCard({ result, headingRef }: Readonly<{ result: AnalysisResult; headingRef: Ref<HTMLHeadingElement> }>) {
  return (
    <section className="det-score" aria-labelledby="det-score-title">
      <h2 id="det-score-title" ref={headingRef} tabIndex={-1} className="det-kicker">
        Score de fiabilité
      </h2>
      <div className="det-score__row">
        <p className="det-hero">
          {result.score}
          <span className="det-hero__max"> / 100</span>
        </p>
        <BandTag band={result.band} size={22} className="det-score__band" />
      </div>
      <Spectrum score={result.score} band={result.band} />
      <div className="det-chips">
        <span className="det-chip">Confiance {Math.round(result.confidence * 100)}{' '}%</span>
        <span className="det-chip det-chip--ice">
          <Icon name={result.llmUsed ? 'lens' : 'info'} size={12} />
          {result.llmUsed ? 'Règles et IA' : 'Règles seules'}
        </span>
      </div>
    </section>
  );
}

/** The analysed text with each claim highlighted and numbered; the number jumps to the claim below. */
export function Highlighted({ text, result }: Readonly<{ text: string; result: AnalysisResult }>) {
  return (
    <blockquote className="det-text">
      {segments(text, result).map((s, i) => {
        if (!('band' in s)) return <span key={i}>{s.text}</span>;
        if (s.n === undefined) {
          return (
            <mark key={i} className={`det-mark det-mark--${s.band}`}>
              {s.text}
            </mark>
          );
        }
        return (
          <mark key={i} id={`det-mark-${s.n}`} className={`det-mark det-mark--${s.band}`}>
            {s.text}
            <a href={`#det-claim-${s.n}`} className="det-mark__n" aria-label={`Affirmation ${s.n}`}>
              {s.n}
            </a>
          </mark>
        );
      })}
    </blockquote>
  );
}

const KIND: Record<ClaimKind, string> = { fait: 'Fait', chiffre: 'Chiffre', opinion: 'Opinion', prediction: 'Prédiction' };

/** Each claim, numbered like its highlight, with the verdict as icon + word, its reason and how sure it is. */
export function Claims({ result }: Readonly<{ result: AnalysisResult }>) {
  const claims = numberedClaims(result.claims);
  if (claims.length === 0) return null;
  return (
    <section aria-labelledby="det-claims-title">
      <h3 id="det-claims-title" className="det-h3">
        Affirmations relevées
      </h3>
      <ol className="det-claims">
        {claims.map((c) => {
          const v = VERDICT[c.verdict];
          return (
            <li key={c.n} id={`det-claim-${c.n}`} className="det-claim">
              <a href={`#det-mark-${c.n}`} className={`det-claim__n det-claim__n--${v.band}`} aria-label={`Voir l’affirmation ${c.n} dans le texte`}>
                {c.n}
              </a>
              <div className="det-claim__body">
                <p className="det-claim__head">
                  <span className={`det-tag det-tag--${v.band}`}>
                    <Icon name={BAND[v.band].icon} size={15} />
                    {v.label}
                  </span>
                  <span className="det-chip">{KIND[c.kind]}</span>
                  <span className="det-claim__conf">Confiance {Math.round(c.confidence * 100)}{' '}%</span>
                </p>
                <q className="det-claim__quote">{c.quote}</q>
                <p className="det-claim__reason">{c.reason}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function CriterionRow({ c }: Readonly<{ c: Criterion }>) {
  const band = bandOfScore(c.score);
  return (
    <li className="det-meter">
      <span className="det-meter__name">
        {c.name}
        <span className="det-meter__weight">poids {Math.round(c.weight * 100)}{' '}%</span>
      </span>
      <span className="det-meter__bar" aria-hidden="true">
        <span className={`det-meter__fill det-meter__fill--${band}`} style={{ width: `${Math.max(2, c.score)}%` }} />
      </span>
      <span className="det-meter__value">
        <span className="det-meter__num">{c.score}</span>
        <BandTag band={band} size={13} />
      </span>
      <span className="det-meter__why">{c.explanation}</span>
    </li>
  );
}

export function CriteriaList({ criteria }: Readonly<{ criteria: Criterion[] }>) {
  return (
    <section aria-labelledby="det-criteria-title">
      <h3 id="det-criteria-title" className="det-h3">
        Critères, notés sur 100
      </h3>
      <ul className="det-meters">
        {criteria.map((c) => (
          <CriterionRow key={c.id} c={c} />
        ))}
      </ul>
    </section>
  );
}

export function HowComputed({ result }: Readonly<{ result: AnalysisResult }>) {
  return (
    <section className="det-how" aria-labelledby="det-how-title">
      <h3 id="det-how-title" className="det-h3">
        <Icon name="info" size={16} />
        Comment le score est calculé
      </h3>
      <ol>
        {explainScore(result).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <p className="det-note">
        Fiabilité mesurée sur 13 textes pièges : les règles seules classent juste 6 fois ; avec l’IA, 12 fois lors de la dernière mesure, faite avant les derniers réglages. Un score aide à lire, il ne remplace pas une vérification.
      </p>
    </section>
  );
}

export function Advice({ result }: Readonly<{ result: AnalysisResult }>) {
  return (
    <div className="det-advice">
      <section aria-labelledby="det-unsure-title">
        <h3 id="det-unsure-title" className="det-h3">
          <Icon name="question" size={16} />
          Ce qui reste incertain
        </h3>
        <ul>
          {result.uncertainties.map((u) => (
            <li key={u}>{u}</li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="det-tips-title">
        <h3 id="det-tips-title" className="det-h3">
          <Icon name="lens" size={16} />
          Comment vérifier vous-même
        </h3>
        <ul>
          {result.tips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
