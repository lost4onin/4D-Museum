'use client';

import { useEffect, useState } from 'react';
import { loadPass } from '../guard/passStore';
import { GuestbookDialog } from './GuestbookDialog';

type Props = Readonly<{ className?: string; label?: string }>;

/** A button that opens the signing dialog on any page (the dialog needs nothing from the museum). */
export function SignGuestbookButton({ className = 'btn-primary', label = 'Signer le livre d’or' }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(loadPass, []);
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && <GuestbookDialog onClose={() => setOpen(false)} />}
    </>
  );
}
