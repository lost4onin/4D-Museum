'use client';

import { useMemo } from 'react';
import { EXHIBITS } from '@/content/exhibits';
import { layoutExhibits } from '@/lib/layout/exhibits';
import { ExhibitStand } from './ExhibitStand';

/** Every exhibit of the collection, placed along the road by year. */
export function Exhibits() {
  const placed = useMemo(() => layoutExhibits(EXHIBITS), []);
  return (
    <>
      {placed.map((p) => (
        <ExhibitStand key={p.exhibit.id} placed={p} />
      ))}
    </>
  );
}
