'use client';

import { usePathname } from 'next/navigation';
import { Soapstones } from './Soapstones';
import { UnmaskedCaption } from './UnmaskedCaption';

/** Mount once in the root layout. Easter eggs never block anything: they listen, overlay and fade. */
export function EasterRoot() {
  const home = usePathname() === '/';
  return (
    <>
      <UnmaskedCaption />
      {home && <Soapstones />}
    </>
  );
}
