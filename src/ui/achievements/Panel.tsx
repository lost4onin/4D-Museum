'use client';

import { useEffect, useMemo, useRef } from 'react';
import { ACHIEVEMENTS, TIER_LABEL } from '@/lib/achievements/definitions';
import { progressOf, unlockedCount } from '@/lib/achievements/reducer';
import type { AchievementDef, AchievementState } from '@/lib/achievements/types';
import { useFocusTrap } from '../useFocusTrap';
import { Icon } from '../icons';
import { achievementsStore, closeAchievements, panelStore } from './achievementsStore';
import { TierIcon } from './TierIcon';
import { useStoreValue } from './useStoreValue';

function formatDate(at: number): string {
  return new Date(at).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
}

function Row({ def, state }: Readonly<{ def: AchievementDef; state: AchievementState }>) {
  const platinum = def.tier === 'platinum';
  const at = state.unlocked[def.id];
  const earned = at !== undefined;
  const progress = progressOf(def, state);
  const secret = def.hidden && !earned;
  return (
    <li className={earned ? 'ach-row ach-row--earned' : 'ach-row'} data-tier={def.tier}>
      <TierIcon tier={def.tier} locked={!earned} />
      <div className="ach-row__body">
        <p className="ach-row__name">{secret ? '???' : def.name}</p>
        <p className="ach-row__desc">{earned ? def.description : def.hint}</p>
        <p className="ach-row__meta">
          <span>{TIER_LABEL[def.tier]}</span>
          <span aria-hidden="true">·</span>
          <span>{earned ? `Obtenu le ${formatDate(at)}` : 'À débloquer'}</span>
        </p>
        {progress && !earned && (
          <div
            className="ach-bar"
            role="progressbar"
            aria-label={`Progression : ${def.name}`}
            aria-valuemin={0}
            aria-valuemax={progress.target}
            aria-valuenow={progress.value}
            aria-valuetext={`${progress.value} sur ${progress.target}${platinum ? ' autres succès' : ''}`}
          >
            <div className="ach-bar__fill" style={{ width: `${(progress.value / progress.target) * 100}%` }} />
            <span className="ach-bar__text">
              {progress.value} / {progress.target}
              {platinum ? ' autres succès' : ''}
            </span>
          </div>
        )}
      </div>
    </li>
  );
}

function PanelDialog({ state }: Readonly<{ state: AchievementState }>) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, closeAchievements);

  // The page under the dialog doesn't scroll; restore whatever was there.
  useEffect(() => {
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = before;
    };
  }, []);

  const secretsLeft = ACHIEVEMENTS.filter((a) => a.hidden && !(a.id in state.unlocked)).length;
  const { platinum, earned, locked } = useMemo(() => {
    const platinum = ACHIEVEMENTS.find((a) => a.tier === 'platinum');
    const rest = ACHIEVEMENTS.filter((a) => a !== platinum);
    const isEarned = (a: AchievementDef) => a.id in state.unlocked;
    return {
      platinum,
      earned: rest.filter(isEarned).sort((a, b) => state.unlocked[b.id] - state.unlocked[a.id]),
      locked: rest.filter((a) => !isEarned(a)),
    };
  }, [state]);

  return (
    <div className="ach-overlay">
      <button type="button" className="ach-overlay__backdrop" tabIndex={-1} aria-label="Fermer les succès" onClick={closeAchievements} />
      <div ref={ref} className="ach-panel" role="dialog" aria-modal="true" aria-labelledby="ach-title">
        <header className="ach-panel__header">
          <div>
            <h2 id="ach-title" className="ach-panel__title">
              Succès
            </h2>
            <p className="ach-panel__count" aria-label={`${unlockedCount(state)} succès obtenus sur ${ACHIEVEMENTS.length}`}>
              {unlockedCount(state)}&nbsp;/&nbsp;{ACHIEVEMENTS.length}
            </p>
            {secretsLeft > 0 && (
              <p className="ach-panel__secrets">
                {secretsLeft === 1 ? 'Un secret reste caché' : `${secretsLeft} secrets restent cachés`}, quelque part entre la route, le Gardien et la nuit.
              </p>
            )}
          </div>
          <button type="button" className="ach-panel__close" aria-label="Fermer" onClick={closeAchievements}>
            <Icon name="close" size={20} />
          </button>
        </header>
        <div className="ach-panel__scroll">
          {platinum && (
            <ul className="ach-list ach-list--platinum">
              <Row def={platinum} state={state} />
            </ul>
          )}
          {earned.length > 0 && (
            <section aria-labelledby="ach-earned">
              <h3 id="ach-earned" className="ach-panel__section">
                Obtenus ({earned.length})
              </h3>
              <ul className="ach-list">
                {earned.map((def) => (
                  <Row key={def.id} def={def} state={state} />
                ))}
              </ul>
            </section>
          )}
          {locked.length > 0 && (
            <section aria-labelledby="ach-locked">
              <h3 id="ach-locked" className="ach-panel__section">
                {locked.length - secretsLeft} à débloquer{secretsNote(secretsLeft)}
              </h3>
              <ul className="ach-list">
                {locked.map((def) => (
                  <Row key={def.id} def={def} state={state} />
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/** The list of every achievement: earned first with their date, then the ones still to find, with hints and progress. */
/** « · 1 secret » or « · 3 secrets », nothing when none is left. */
const secretsNote = (n: number) => {
  if (n <= 0) return '';
  return ` · ${n} ${n > 1 ? 'secrets' : 'secret'}`;
};

export function AchievementsPanel() {
  const open = useStoreValue(panelStore);
  const state = useStoreValue(achievementsStore);
  return open ? <PanelDialog state={state} /> : null;
}
