'use client';

import { useCallback, useState } from 'react';
import { isSunPraise, sunReply } from '@/lib/easter/praise';
import { EGG } from '@/lib/easter';
import { emit } from '@/lib/events';

/** Watches what the visitor sends the guard: a praise of the sun gets a small in-character line. The answer is sent anyway. */
export function useSunPraise() {
  const [count, setCount] = useState(0);
  const check = useCallback((text: string) => {
    if (!isSunPraise(text)) return;
    setCount((n) => n + 1);
    emit({ type: 'easter.found', id: EGG.sun });
  }, []);
  return { check, reply: count > 0 ? sunReply(count - 1) : null, count };
}

/** The guard's aside, with a sun glyph that glows briefly. */
export function SunAside({ line, count }: Readonly<{ line: string; count: number }>) {
  return (
    <div className="guard__bubble guard__bubble--guard sun-aside" key={count}>
      <span className="sun-aside__glyph" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="16" cy="16" r="5.5" />
          <path d="M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M25.2 6.8l-2.8 2.8M9.6 22.4l-2.8 2.8" />
        </svg>
      </span>
      {line}
    </div>
  );
}
