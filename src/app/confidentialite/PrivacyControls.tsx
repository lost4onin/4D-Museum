'use client';

import { useEffect, useState } from 'react';
import { getOptOut, getVisitorId, hasGlobalPrivacyControl, PRIVACY_EVENT, setOptOut } from '@/lib/telemetry/privacy';

type Erase = { state: 'idle' } | { state: 'busy' } | { state: 'done'; deleted: number } | { state: 'error'; message: string };

interface Snapshot {
  optedOut: boolean;
  gpc: boolean;
  visitorId: string | null;
}

function read(): Snapshot {
  return { optedOut: getOptOut(), gpc: hasGlobalPrivacyControl(), visitorId: getVisitorId() };
}

/** The visitor's choices: opt-out toggle (remembered in this browser), GPC status, and erasure. */
export function PrivacyControls() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [erase, setErase] = useState<Erase>({ state: 'idle' });

  useEffect(() => {
    const update = () => setSnap(read());
    update();
    window.addEventListener(PRIVACY_EVENT, update);
    return () => window.removeEventListener(PRIVACY_EVENT, update);
  }, []);

  if (!snap) {
    return <p className="privacy__note">Chargement de vos réglages…</p>;
  }

  const refused = snap.optedOut || snap.gpc;
  let eraseMessage = '';
  if (erase.state === 'busy') eraseMessage = 'Suppression en cours…';
  else if (erase.state === 'error') eraseMessage = erase.message;
  else if (erase.state === 'done' && erase.deleted === 0) eraseMessage = 'C’est fait : rien n’était conservé pour ce navigateur.';
  else if (erase.state === 'done') {
    const s = erase.deleted > 1 ? 's' : '';
    eraseMessage = `C’est fait : ${erase.deleted} enregistrement${s} effacé${s}.`;
  }

  const forget = async () => {
    if (!snap.visitorId) return;
    setErase({ state: 'busy' });
    try {
      const response = await fetch('/api/events/forget', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ visitorId: snap.visitorId }),
      });
      const body = (await response.json().catch(() => ({}))) as { deleted?: number; error?: string };
      if (!response.ok) throw new Error(body.error ?? 'La suppression a échoué.');
      setErase({ state: 'done', deleted: body.deleted ?? 0 });
    } catch (error) {
      setErase({ state: 'error', message: error instanceof Error ? error.message : 'La suppression a échoué.' });
    }
  };

  return (
    <div className="privacy__controls">
      <div className="privacy__row">
        <button
          type="button"
          className="privacy__toggle"
          aria-pressed={snap.optedOut}
          onClick={() => setOptOut(!snap.optedOut)}
        >
          <span className="privacy__switch" aria-hidden="true" />
          Ne pas conserver mes données
        </button>
        <p className="privacy__state" role="status">
          <span aria-hidden="true">{refused ? '✕ ' : '✓ '}</span>
          {refused
            ? 'Refusé : vos textes ne sont pas conservés et aucun événement de visite n’est envoyé.'
            : 'Accepté : vos textes et votre parcours sont conservés selon les règles ci-dessus.'}
        </p>
      </div>
      {snap.gpc && (
        <p className="privacy__note">
          Votre navigateur envoie le signal Global Privacy Control : nous le traitons comme un refus, quel que soit le
          réglage ci-dessus.
        </p>
      )}

      <div className="privacy__row">
        <button
          type="button"
          className="privacy__danger"
          onClick={forget}
          disabled={!snap.visitorId || erase.state === 'busy'}
        >
          Supprimer mes données
        </button>
        <p className="privacy__state" role="status" aria-live="polite">
          {eraseMessage}
        </p>
      </div>
      {snap.visitorId && (
        <p className="privacy__note">
          Identifiant anonyme de ce navigateur : <code className="privacy__id">{snap.visitorId}</code>
        </p>
      )}
    </div>
  );
}
