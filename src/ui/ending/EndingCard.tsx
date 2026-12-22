'use client';

import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { fr } from '@/lib/fr';
import { ACHIEVEMENTS } from '@/lib/achievements/definitions';
import { EMPTY_STATE, unlockedCount } from '@/lib/achievements/reducer';
import { openDialog } from '../flow/dialogs';
import { achievementsStore, openAchievements } from '../achievements/achievementsStore';
import { useStoreValue } from '../achievements/useStoreValue';
import { DiamondDivider, Icon } from '../icons';
import { useFocusTrap } from '../useFocusTrap';
import { formatDuration, MUSEUM_LINE, shareText, shareVisit, type ShareResult } from './ending';

type Props = Readonly<{
  /** Time spent in the museum, in ms. */
  ms: number;
  seen: number;
  total: number;
  onClose: () => void;
  onReplayGuard: () => void;
  onRestart: () => void;
}>;

const SHARE_NOTE: Record<ShareResult, string> = {
  shared: 'Merci d’avoir partagé la visite.',
  copied: 'Lien copié dans le presse-papiers.',
  failed: 'Le partage n’a pas fonctionné : copiez l’adresse de la page.',
  cancelled: '',
};

/** The closing card: what the visit amounted to, a line from the museum, and three ways to go on. */
export function EndingCard({ ms, seen, total, onClose, onReplayGuard, onRestart }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [note, setNote] = useState('');
  const trophies = unlockedCount(useStoreValue(achievementsStore, EMPTY_STATE));
  useFocusTrap(dialog, onClose);

  const share = async () => {
    const result = await shareVisit(shareText(seen, total), {
      nav: typeof navigator === 'undefined' ? undefined : navigator,
      url: window.location.origin,
    });
    setNote(SHARE_NOTE[result]);
  };

  const showAchievements = () => {
    onClose();
    openAchievements();
  };

  return (
    <div className="map-overlay ending-overlay">
      <button type="button" className="map-overlay__backdrop" tabIndex={-1} aria-label="Fermer" onClick={onClose} />
      <div ref={dialog} className="ending glass" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <button type="button" className="ending__close" aria-label="Fermer" onClick={onClose}>
          <Icon name="close" size={20} />
        </button>
        <p className="ending__kicker">Fin de la visite</p>
        <h2 id={titleId} className="ending__title">
          Vous êtes arrivé en 2046
        </h2>
        <DiamondDivider />
        <dl className="ending__stats">
          <div>
            <dt>Temps passé</dt>
            <dd>{formatDuration(ms)}</dd>
          </div>
          <div>
            <dt>Œuvres vues</dt>
            <dd>
              {seen}&nbsp;/&nbsp;{total}
            </dd>
          </div>
        </dl>
        <p className="ending__line">{fr(MUSEUM_LINE)}</p>
        <div className="ending__actions">
          <Link href="/detecteur" className="btn-primary btn-primary--truth">
            <Icon name="shield" size={20} />
            Essayer le détecteur
          </Link>
          <div className="ending__more">
            <button type="button" className="btn-secondary" onClick={showAchievements}>
              Succès ({trophies}&nbsp;/&nbsp;{ACHIEVEMENTS.length})
            </button>
            <button type="button" className="btn-secondary" onClick={() => openDialog('guestbook', 'now')}>
              Signer le livre d’or
            </button>
            <button type="button" className="btn-secondary" onClick={onReplayGuard}>
              Revoir le Gardien
            </button>
            <button type="button" className="btn-secondary" onClick={onRestart}>
              <Icon name="refresh" size={18} />
              Recommencer
            </button>
            <button type="button" className="btn-secondary" onClick={share}>
              <Icon name="send" size={18} />
              Partager
            </button>
          </div>
        </div>
        <p className="ending__note" role="status">
          {note}
        </p>
      </div>
    </div>
  );
}
