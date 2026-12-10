'use client';

import Link from 'next/link';
import type { MouseEvent } from 'react';

/** « ← Retour »: to the page the visitor came from, else to the fallback. */
export function BackLink({ fallback = '/visite', className }: Readonly<{ fallback?: string; className?: string }>) {
  const onClick = (e: MouseEvent) => {
    const sameSite = document.referrer.startsWith(globalThis.location.origin);
    if (sameSite && globalThis.history.length > 1) {
      e.preventDefault();
      globalThis.history.back();
    }
  };
  return (
    <Link href={fallback} className={className} onClick={onClick}>
      <span aria-hidden="true">←</span>&nbsp;Retour
    </Link>
  );
}
