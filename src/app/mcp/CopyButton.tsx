'use client';

import { useState } from 'react';

/** Copies `text` and says so for screen readers (a polite live region), without moving focus. */
export function CopyButton({ text, label = 'Copier', className = 'btn-secondary mcp__copy' }: Readonly<{ text: string; label?: string; className?: string }>) {
  const [done, setDone] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      setDone(false);
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={copy} aria-label={`${label} : ${text}`}>
        {done ? 'Copié' : label}
      </button>
      <span role="status" className="sr-only">
        {done ? 'Copié dans le presse-papiers' : ''}
      </span>
    </>
  );
}
