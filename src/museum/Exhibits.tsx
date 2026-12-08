'use client';

import { useMemo } from 'react';
import { EXHIBITS } from '@/content/exhibits';
import { layoutExhibits } from '@/lib/layout/exhibits';
import { Colonnade } from './Column';
import { ExhibitStand } from './ExhibitStand';
import { LabelLayer } from './labels/LabelLayer';

/**
 * Every exhibit of the collection, placed along the road by year. The colonnade and the label layer come after the
 * stands, so each frame they read the poses the stands have just written.
 */
export function Exhibits() {
  const placed = useMemo(() => layoutExhibits(EXHIBITS), []);
  return (
    <>
      {placed.map((p, i) => (
        <ExhibitStand key={p.exhibit.id} placed={p} index={i} />
      ))}
      <Colonnade />
      <LabelLayer />
    </>
  );
}
