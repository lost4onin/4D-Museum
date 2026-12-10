'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getOptOut, hasGlobalPrivacyControl, PRIVACY_EVENT, setOptOut } from '@/lib/telemetry/privacy';

/** « Ce que nous gardons », at the point of input, with the opt-out (remembered in this browser) and GPC honoured. */
export function PrivacyNotice() {
  const [state, setState] = useState<{ optedOut: boolean; gpc: boolean } | null>(null);

  useEffect(() => {
    const read = () => setState({ optedOut: getOptOut(), gpc: hasGlobalPrivacyControl() });
    read();
    window.addEventListener(PRIVACY_EVENT, read);
    return () => window.removeEventListener(PRIVACY_EVENT, read);
  }, []);

  const refused = Boolean(state && (state.optedOut || state.gpc));
  return (
    <div className="det-privacy">
      <p className="det-privacy__text">
        <strong>Ce que nous gardons{' '}:</strong>{' '}
        {refused
          ? 'rien de votre texte. Seuls le score et une empreinte anonyme sont enregistrés. Le texte est envoyé à Groq (États-Unis) pour l’analyse.'
          : 'votre texte (adresses, téléphones et IBAN masqués) et le résultat, 90 jours, pour améliorer le détecteur. Le texte est envoyé à Groq (États-Unis) pour l’analyse.'}{' '}
        <Link href="/confidentialite">En savoir plus</Link>
      </p>
      {state?.gpc ? (
        <p className="det-privacy__state">Votre navigateur demande de ne rien conserver (GPC){' '}: c’est respecté.</p>
      ) : (
        <button type="button" className="det-privacy__toggle" aria-pressed={refused} onClick={() => setOptOut(!refused)}>
          <span className="det-privacy__switch" aria-hidden="true" />
          Ne pas conserver mes textes
        </button>
      )}
    </div>
  );
}
