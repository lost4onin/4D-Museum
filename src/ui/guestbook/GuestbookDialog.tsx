'use client';

import Link from 'next/link';
import { useId, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { emit } from '@/lib/events';
import { fr } from '@/lib/fr';
import { GUESTBOOK_VERDICT_LABEL, MESSAGE_MAX, NAME_MAX, checkEntry, type GuestbookVerdict } from '@/modules/guestbook/entry';
import { loadPassToken, passStore } from '../guard/passStore';
import { VerdictLozenge } from '../guard/VisitorPass';
import { Icon } from '../icons';
import { useFocusTrap } from '../useFocusTrap';
import { submitSignature } from './submit';

type Props = Readonly<{ onClose: () => void }>;

/** « Signer le livre d’or »: a name, a message, and the verdict from the visitor's pass, stamped on the signature. */
export function GuestbookDialog({ onClose }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const nameId = useId();
  const messageId = useId();
  const hintId = useId();
  const pass = useSyncExternalStore(passStore.subscribe, passStore.get, () => null);
  const [passToken] = useState(loadPassToken);
  // The server stamps the verdict from the signed token; an old or missing token means « non contrôlé ».
  const verdict: GuestbookVerdict = passToken ? (pass?.kind ?? 'none') : 'none';
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [thanks, setThanks] = useState('');
  useFocusTrap(dialog, onClose);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const checked = checkEntry({ name, message });
    if (!checked.ok) return setError(checked.text);
    setError('');
    setBusy(true);
    const result = await submitSignature({ ...checked.value, verdict, passToken });
    setBusy(false);
    if (!result.ok) return setError(result.text);
    setThanks(result.message);
    emit({ type: 'guestbook.signed' });
  };

  return (
    <div className="map-overlay guestbook-overlay">
      <button type="button" className="map-overlay__backdrop" tabIndex={-1} aria-label="Fermer" onClick={onClose} />
      <div ref={dialog} className="guestbook glass" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <button type="button" className="ending__close" aria-label="Fermer" onClick={onClose}>
          <Icon name="close" size={20} />
        </button>
        <p className="ending__kicker">Livre d’or</p>
        <h2 id={titleId} className="guestbook__title">
          Laissez un mot
        </h2>
        {thanks ? (
          <div className="guestbook__done">
            <p role="status">{fr(thanks)}</p>
            <div className="guestbook__actions">
              <Link href="/livre-dor" className="btn-secondary">
                Lire le livre d’or
              </Link>
              <button type="button" className="btn-primary" onClick={onClose}>
                Terminer
              </button>
            </div>
          </div>
        ) : (
          <form className="guestbook__form" onSubmit={submit} noValidate>
            <div className="guestbook__field">
              <label htmlFor={nameId}>Votre nom ou pseudonyme</label>
              <input id={nameId} value={name} maxLength={NAME_MAX} autoComplete="nickname" required onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="guestbook__field">
              <label htmlFor={messageId}>Votre message</label>
              <textarea
                id={messageId}
                value={message}
                maxLength={MESSAGE_MAX}
                rows={4}
                required
                aria-describedby={hintId}
                onChange={(e) => setMessage(e.target.value)}
              />
              <span id={hintId} className="guestbook__hint">
                {message.length}&nbsp;/&nbsp;{MESSAGE_MAX} caractères. Texte simple : pas de lien ni de balise.
              </span>
            </div>
            <p className="guestbook__stamp">
              <VerdictLozenge kind={verdict} size={34} />
              <span>
                Votre signature portera le verdict de votre pass : <strong>{GUESTBOOK_VERDICT_LABEL[verdict]}</strong>.
              </span>
            </p>
            <p className="guestbook__hint">Elle sera relue avant d’être publiée. Vous pouvez signer même si vous avez refusé la conservation de vos données.</p>
            <p className="guestbook__error" role="alert">
              {error}
            </p>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Envoi…' : 'Signer'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
