import { describeEntry, formatSignedOn, GUESTBOOK_ORIGIN_LABEL, GUESTBOOK_VERDICT_LABEL, type GuestbookEntry } from '@/modules/guestbook/entry';
import { Icon } from '../icons';
import { VerdictLozenge } from '../guard/VisitorPass';

/** The signatures, newest first. Names and messages are plain text nodes: React escapes them, nothing is ever HTML. */
export function GuestbookList({ entries }: Readonly<{ entries: readonly GuestbookEntry[] }>) {
  if (entries.length === 0) {
    return <p className="guestbook-page__empty">Le livre d’or attend sa première signature. Terminez la visite, ou passez par le Gardien, pour l’étrenner.</p>;
  }
  return (
    <ol className="guestbook-list" aria-label="Signatures du livre d’or">
      {entries.map((entry) => (
        <li key={entry.id} className="guestbook-entry">
          <VerdictLozenge kind={entry.verdict} size={34} />
          <div className="guestbook-entry__body">
            <p className="guestbook-entry__message">{entry.message}</p>
            <p className="guestbook-entry__meta">
              <span className="sr-only">{describeEntry(entry)}</span>
              <span aria-hidden="true" className="guestbook-entry__meta-line">
                <strong>{entry.name}</strong>
                <span>{GUESTBOOK_VERDICT_LABEL[entry.verdict]}</span>
                <time dateTime={new Date(entry.createdAt).toISOString()}>{formatSignedOn(entry.createdAt)}</time>
                <span className="guestbook-entry__origin">
                  <Icon name={entry.origin === 'mcp' ? 'bot' : 'human'} size={14} />
                  {GUESTBOOK_ORIGIN_LABEL[entry.origin]}
                </span>
              </span>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
